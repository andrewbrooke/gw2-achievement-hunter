// Where an account's AP total comes from, for when it disagrees with the game's Hero panel. The API has no
// permanent AP figure (only daily_ap and monthly_ap), so it is summed here, as on the page, from each
// achievement's progress and tiers; this splits that sum and lists, achievement by achievement, the classes
// most likely to be counted differently from the game. Prints the account name and achievement names, never the key.
//
// Known gap: with Beetlemania left out (NOT_IN_GAME_TOTAL in points.ts), an older account sums 1 over the panel,
// as GW2 Efficiency does, so that point is in the API's data rather than in either tool's rules. ArenaNet's own API
// forum has reported the like (an unexplained 1, a 2013 account 20 over). Runs with --game watch for it moving.
//
//   read -rs GW2_KEY && GW2_KEY=$GW2_KEY npm run ap -- --game 9471    (the panel's permanent; --all for long lists)
import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadSnapshot } from "../src/gw2/snapshot.ts";
import type { Achievement, Progress } from "../src/gw2/types.ts";
import { earned, isRepeatable, NOT_IN_GAME_TOTAL, resets, totalPoints } from "../src/hunt/points.ts";

const key = process.env.GW2_KEY?.trim();
if (!key) {
  console.error("Set GW2_KEY to a key with the account and progression permissions.");
  process.exit(1);
}
const s = await loadSnapshot(key);
const t = totalPoints(s.account, s.defs, s.progress);
const fmt = (n: number) => n.toLocaleString("en-US");

console.log(`account ${s.account?.name}`);
console.log(`  daily_ap ${fmt(s.account?.daily_ap ?? 0)}, monthly_ap ${fmt(s.account?.monthly_ap ?? 0)}`);
console.log(`  permanent ${fmt(t.permanent)} + daily ${fmt(t.daily)} = ${fmt(t.total)}; ${t.uncounted} uncounted`);

// `-- --game 9471` is the panel's permanent figure (hover the AP total). The panel shows no per-category points,
// so the way to find a miscounted achievement is over time: when the gap moves, it is among those that changed.
const at = process.argv.indexOf("--game");
const game = at > 0 ? Number(process.argv[at + 1]?.replace(/,/g, "")) : NaN;
const gap = Number.isFinite(game) ? t.permanent - game : null;
if (gap !== null) console.log(`  the game says ${fmt(game)}, so this sum is ${gap >= 0 ? "+" : ""}${gap}`);

const groupOf = new Map<number, string>();
const groupName = new Map(s.groups.flatMap(g => g.categories.map(c => [c, g.name] as const)));
for (const c of s.categories) for (const a of c.achievements) groupOf.set(a.id, groupName.get(c.id) ?? "(no group)");

type Row = { a: Achievement; p: Progress; pts: number; last: number };
const rows: Row[] = [];
let excluded = 0;
for (const p of s.progress) {
  const a = s.defs.get(p.id);
  if (!a) continue;
  const pts = earned(a, p);
  if (resets(a)) excluded += pts;
  else if (pts > 0) rows.push({ a, p, pts, last: a.tiers.at(-1)?.count ?? 0 });
}
const ids = s.progress.map(p => p.id);
console.log(`  ${fmt(excluded)} AP from Daily/Weekly/Monthly achievements left out of permanent`);
if (new Set(ids).size !== ids.length) console.log(`  ${ids.length - new Set(ids).size} achievements listed twice`);

// Each run keeps the account's progress in tmpdir and names what changed since the last one. The total has moved
// between runs with no progress changed: the definitions it is summed against, fetched fresh each run, differed.
const entries = new Map(s.progress.map(p => [p.id, JSON.stringify(p)]));
const nameOf = (id: number) =>
  `${s.defs.get(id)?.name ?? "?"} (${id})${s.defs.get(id) && resets(s.defs.get(id)!) ? " [resets]" : ""}`;
const lastFile = join(tmpdir(), "gw2-achievement-hunter-ap.json");
const now = { at: new Date().toISOString(), permanent: t.permanent, gap, entries: Object.fromEntries(entries) };
try {
  const last = JSON.parse(readFileSync(lastFile, "utf8")) as typeof now;
  const before = new Map(Object.entries(last.entries).map(([id, e]) => [Number(id), e]));
  const changed = [...new Set([...before.keys(), ...entries.keys()])].filter(id => before.get(id) !== entries.get(id));
  console.log(`\nSince the last run (${last.at}): permanent ${fmt(last.permanent)} → ${fmt(t.permanent)}`);
  for (const id of changed)
    console.log(`  ${nameOf(id)}\n    was ${before.get(id) ?? "absent"}\n    now ${entries.get(id) ?? "absent"}`);
  if (!changed.length && last.permanent !== t.permanent)
    console.log(
      "  No progress changed, so the achievement definitions the API sent this time differ from last time's.",
    );
  const lastGap = last.gap ?? null;
  if (changed.length && lastGap !== null && gap !== null)
    console.log(
      lastGap === gap
        ? `  The gap held at ${gap}, so everything above is counted as the game counts it.`
        : `  The gap moved ${lastGap} → ${gap}: one of the achievements above is counted differently from the game.`,
    );
} catch {
  console.log("\nNo earlier run to compare with; the next run will be.");
}
writeFileSync(lastFile, JSON.stringify(now));

const line = ({ a, p, pts, last }: Row) =>
  `    +${pts}  ${a.name} (${a.id}) [${groupOf.get(a.id) ?? "no category"}]  ` +
  `done ${p.done}, current ${p.current ?? "-"}/${p.max ?? "-"}, last tier ${last}, tiers ${a.tiers.map(t => t.points).join("+")}` +
  (isRepeatable(a) ? `, repeated ${p.repeated ?? 0}, cap ${a.point_cap ?? "-"}` : "") +
  (p.unlocked === false ? ", NOT unlocked" : "") +
  (NOT_IN_GAME_TOTAL.has(a.id) ? ", LEFT OUT of the total" : "") +
  `  flags ${a.flags.join(",") || "-"}`;

function show(title: string, members: Row[], limit = 60) {
  const sum = members.reduce((n, r) => n + r.pts, 0);
  console.log(`\n${title}: ${members.length} achievements, ${fmt(sum)} AP`);
  for (const r of [...members].sort((x, y) => y.pts - x.pts).slice(0, limit)) console.log(line(r));
  if (members.length > limit) console.log(`    … and ${members.length - limit} more`);
}

// Where the game's arithmetic may not be ours: tiers sharing a count (a patch moved one onto another, as with
// Merchandise Collector's 15 → 12), a tier at count 0, or a Repeatable credited for tiers part-way through a run.
const unusual = rows.filter(
  ({ a, p }) =>
    a.tiers.some((t, i) => t.count <= 0 || (i > 0 && t.count <= a.tiers[i - 1].count)) ||
    (isRepeatable(a) && !p.done && a.tiers.some(t => t.points > 0 && (p.current ?? 0) >= t.count)),
);
console.log(`\nUnusual tiers: ${unusual.length} achievements, ${fmt(unusual.reduce((n, r) => n + r.pts, 0))} AP`);
for (const r of unusual)
  console.log(`${line(r)}\n      tiers by count ${r.a.tiers.map(t => `${t.count}:${t.points}`).join(" ")}`);

show(
  "Done, but current is short of the last tier",
  rows.filter(r => !isRepeatable(r.a) && r.p.done && r.p.current !== undefined && r.p.current < r.last),
);
show(
  "API max differs from the last tier's count",
  rows.filter(r => r.p.max !== undefined && r.p.max !== r.last),
);
show(
  "In no category the panel shows",
  rows.filter(r => !groupOf.has(r.a.id)),
);
show(
  "Not unlocked",
  rows.filter(r => r.p.unlocked === false),
);

// The long lists run to hundreds of lines and bury everything above, so they wait for --all.
if (!process.argv.includes("--all")) {
  console.log(
    "\nnpm run ap -- --all also lists every repeatable, the Historical group and every part-done achievement.",
  );
  process.exit(0);
}
show(
  "Repeatable",
  rows.filter(r => isRepeatable(r.a)),
);
show(
  "Historical group",
  rows.filter(r => groupOf.get(r.a.id) === "Historical"),
);
show(
  "Tiers reached, not done",
  rows.filter(r => !isRepeatable(r.a) && !r.p.done),
  120,
);

const byFlag = new Map<string, { n: number; pts: number }>();
for (const r of rows)
  for (const f of r.a.flags.length ? r.a.flags : ["(none)"]) {
    const b = byFlag.get(f) ?? { n: 0, pts: 0 };
    byFlag.set(f, { n: b.n + 1, pts: b.pts + r.pts });
  }
console.log("\nPermanent AP by flag (an achievement counts under each of its flags):");
for (const [f, b] of [...byFlag].sort((x, y) => y[1].pts - x[1].pts))
  console.log(`  ${f.padEnd(22)} ${String(b.n).padStart(5)} achievements  ${fmt(b.pts).padStart(7)} AP`);
