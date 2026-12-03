// The whole pipeline against the live APIs, headless: what the page would show, printed. Without a key it reads
// only the public side and ranks as if for an account with no progress. With GW2_KEY set it reads that account,
// so the AP total can be checked against the number in the game's Hero panel. Exits non-zero if anything that
// should always hold doesn't.
//
//   npm run smoke
//   GW2_KEY=<key> npm run smoke
import { lookUp, nameKey, type Kind } from "../src/gw2/names.ts";
import { loadSnapshot } from "../src/gw2/snapshot.ts";
import { analyse } from "../src/hunt/analyse.ts";
import { rewardsAfter } from "../src/hunt/rewards.ts";
import { pathTo, rank } from "../src/hunt/suggest.ts";
import { nextRun } from "../src/hunt/timers.ts";

const key = process.env.GW2_KEY?.trim() || null;
const started = Date.now();
const snapshot = await loadSnapshot(key, { onStage: s => s.total === undefined && console.log(`… ${s.label}`) });
const hunt = analyse(snapshot);
const fmt = (n: number) => n.toLocaleString("en-US");
const pct = (p: number | null) => (p === null ? "  -  " : `${(p * 100).toFixed(1).padStart(5)}%`);

console.log(
  `\nread ${snapshot.defs.size} definitions, ${snapshot.categories.length} categories, ${snapshot.groups.length} groups in ${((Date.now() - started) / 1000).toFixed(1)}s`,
);
console.log(
  `popularity: ${hunt.popularity ? `${fmt(hunt.popularity.accounts)} accounts, as of ${hunt.popularity.updatedAt}` : "unavailable"}`,
);
if (key) {
  const { total } = hunt;
  console.log(
    `account ${hunt.account}: ${fmt(total.total)} AP (${fmt(total.permanent)} permanent, ${fmt(total.daily)} daily; ${total.uncounted} uncounted)`,
  );
  const next = rewardsAfter(total.total, 1)[0];
  if (next) {
    const path = pathTo(hunt.suggestions, next.ap - total.total);
    console.log(
      `next reward ${fmt(next.ap)}: ${fmt(next.ap - total.total)} to go, covered by the top ${path.ids.size} suggestions`,
    );
  }
}
console.log(`\n${hunt.suggestions.length} suggestions. Best bets:`);
for (const s of hunt.suggestions.slice(0, 12))
  console.log(
    `  ${s.score.toFixed(2).padStart(6)}  +${s.stepPoints}  ${pct(s.popularity)}  ${fmt(s.current)}/${fmt(s.goal)}  ${s.name} [${s.category} / ${s.group}]`,
  );
console.log("Closest:");
for (const s of rank(hunt.suggestions, "closest").slice(0, 6))
  console.log(`  +${s.stepPoints}  ${fmt(s.current)}/${fmt(s.goal)}  ${s.name} [${s.category}]`);

// Objectives: how many suggestions have a checklist, and names for each kind the page looks up when one is opened.
const withList = hunt.suggestions.filter(s => s.objectives.length > 0);
const named = withList.flatMap(s => s.objectives).flatMap(o => (o.kind !== "text" && o.id !== undefined ? [o] : []));
const sample = (["item", "skin", "mini"] as const).flatMap(kind => named.filter(o => o.kind === kind).slice(0, 5));
const names = await lookUp(sample.map(o => ({ kind: o.kind as Kind, id: o.id! })));
const resolved = sample.filter(o => names.get(nameKey(o.kind as Kind, o.id!)));
console.log(
  `\n${withList.length} suggestions have objectives (${fmt(named.length)} items, skins and minis among them); named ${resolved.length} of ${sample.length} sampled:`,
);
for (const o of resolved.slice(0, 6))
  console.log(`  ${o.kind.padEnd(4)} ${names.get(nameKey(o.kind as Kind, o.id!))!.name}`);

// Places: how many suggestions get a jumping puzzle spot, an event of their own, their map's meta, or map waypoints.
const placed = hunt.suggestions.filter(s => s.place);
const count = (f: (s: (typeof placed)[number]) => unknown) => placed.filter(f).length;
console.log(
  `\n${placed.length} suggestions have a place: ${count(s => s.place!.spot)} jumping puzzles, ` +
    `${count(s => s.place!.event && !s.place!.event.ofMap)} with their own event, ` +
    `${count(s => s.place!.event?.ofMap)} with their map's meta, ${count(s => s.place!.maps.length)} with map waypoints`,
);
for (const s of placed.filter(s => s.place!.event && !s.place!.event.ofMap).slice(0, 4)) {
  const run = nextRun(s.place!.event!.track, s.place!.event!.segments, Date.now())!;
  console.log(`  ${s.name}: ${run.name} at ${new Date(run.start).toISOString().slice(11, 16)} UTC ${run.chat ?? ""}`);
}

const problems = [
  placed.length === 0 && "no suggestion has a place",
  placed.some(s => s.place!.event && !nextRun(s.place!.event.track, s.place!.event.segments, Date.now())) &&
    "an event with no next run",
  withList.length === 0 && "no suggestion has objectives",
  sample.length > 0 && resolved.length < sample.length / 2 && "fewer than half the sampled objectives got a name",
  snapshot.defs.size < 5000 && "fewer than 5,000 definitions read",
  hunt.suggestions.length === 0 && "no suggestions",
  hunt.suggestions.some(s => s.stepPoints <= 0 || s.goal <= s.current || !(s.score >= 0)) &&
    "a suggestion with no step, or a bad score",
  hunt.suggestions.some(s => s.group === "Daily" || s.group === "Historical") && "a Daily or Historical suggestion",
  new Set(hunt.suggestions.map(s => s.id)).size !== hunt.suggestions.length && "a suggestion listed twice",
].filter(Boolean);
if (problems.length) {
  console.error(`\nFAIL: ${problems.join("; ")}`);
  process.exit(1);
}
console.log("\nok");
