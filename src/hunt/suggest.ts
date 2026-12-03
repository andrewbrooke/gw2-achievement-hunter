// Which achievements to chase next. A candidate is anything the in-game panel shows that still pays AP and that
// the account can progress now. Each is ranked by the expected AP of its next step:
//
//   score = AP of the next paying tier × ease      ease = 1 − (1 − progress) × (1 − popularity)
//
// progress is how far the account is toward that tier; popularity is the share of GW2 Efficiency's tracked
// accounts that have finished the achievement. Ease is high when either is: nearly done, or nearly everyone has
// it. Popularity alone is what TrendyAchievementSuggestions ranks by; folding in your own progress is what makes
// "close" mean close for you. Nothing measures how long a step takes, so a popular passive grind (Lifetime
// Survivor) ranks well. That is the first thing to revisit once real accounts have been through it.
//
// Left out: the Daily group (it resets) and Historical (retired content, and festivals while out of season; their
// categories move back when they return), achievements in no category (the panel never shows them), anything
// behind an unfinished prerequisite or a missing unlock, and anything with no AP left to pay.
import type { Kind } from "../gw2/names.ts";
import type { Place } from "./places.ts";
import type { Achievement, Category, Group, Progress, Tier, Unlocks } from "../gw2/types.ts";
import { ceiling, earned, isRepeatable, resets } from "./points.ts";

export const SKIP_GROUPS = new Set([
  "18DB115A-8637-4290-A636-821362A3C4A8", // Daily
  "A9F7378E-9C8A-48CC-9505-3094E661D5F6", // Historical
]);

export type Suggestion = {
  id: number;
  name: string;
  requirement: string;
  icon: string;
  category: string;
  group: string;
  repeatable: boolean;
  /** Progress toward the next tier that pays, and that tier's count. */
  current: number;
  goal: number;
  /** Every tier, and the index of that next one: progress is measured against the tier, not the whole thing. */
  tiers: Tier[];
  tier: number;
  /** AP that tier pays, and AP left across every tier (to the cap, for a Repeatable). */
  stepPoints: number;
  leftPoints: number;
  /** Share of tracked accounts that have finished it; null without GW2 Efficiency's data. */
  popularity: number | null;
  score: number;
  /** Its checklist, in the game's order; empty for achievements that only count something. */
  objectives: Objective[];
  /** Where to go and when, if anything says (src/hunt/places.ts). */
  place: Place | null;
};

/** Finds a place for an achievement; `suggest` takes one so its own tests don't load the map data. */
export type Locate = (a: { name: string; category: string; group: string; requirement: string }) => Place | null;

/** One checklist entry: a line of text, or an item, skin or mini named by id (its `text` is then a hint). */
export type Objective = { kind: "text" | Kind; id?: number; text: string; done: boolean };

export type Sort = "best" | "closest" | "common";

export type Catalog = { defs: Map<number, Achievement>; groups: Group[]; categories: Category[] };

export const ease = (progress: number, popularity: number | null) => 1 - (1 - progress) * (1 - (popularity ?? 0));

export const progressOf = (s: Suggestion) => s.current / s.goal;

/** GW2's markup (<c=@flavor>…</c>, <br>) as plain text. */
export const plain = (s: string) =>
  s
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * The API leaves out the numbers the game writes into about a quarter of requirements: "Complete: /", "Collect
 * all  items", " of  Reward Skins Unlocked". Put them back against the next tier: a bare slash is progress over
 * that tier's count, a leading gap is progress, and a gap between words is the count, except after "all", where
 * it is the whole set (the last tier's count: "Collect all 6 items" on a 1, 3, 6 collection). Run before `plain`,
 * which would close the gaps.
 */
export function fillCounts(text: string, current: number, goal: number, total: number): string {
  const [now, of, all] = [current, goal, total].map(n => n.toLocaleString("en-US"));
  return text
    .replace(/(^|\s)\/(?=\s|$)/g, `$1${now}/${of}`)
    .replace(/^ (?=\S)/, `${now} `)
    .replace(/\b(all) {2}(?=\S)/gi, `$1 ${all} `)
    .replace(/(\S) {2}(?=\S)/g, `$1 ${of} `);
}

/** Not yet progressable. As gw2treasures has it, any progress at all means the unlock is held. */
export function locked(a: Achievement, p: Progress | undefined, progress: Map<number, Progress>): boolean {
  if (a.prerequisites?.some(id => !progress.get(id)?.done)) return true;
  return a.flags.includes("RequiresUnlock") && !(p?.unlocked || p?.done || p?.current);
}

const KINDS: Record<string, Kind> = { Item: "item", Skin: "skin", Minipet: "mini" };

/** The achievement's objectives, each marked done from the account's progress bits. */
export function objectives(a: Achievement, p: Progress | undefined): Objective[] {
  const done = new Set(p?.bits ?? []);
  return (a.bits ?? []).map((b, i) => ({
    kind: b.type && KINDS[b.type] && b.id !== undefined ? KINDS[b.type] : "text",
    id: b.id,
    text: plain(b.text ?? ""),
    done: done.has(i),
  }));
}

/** The first tier past the account's progress that pays AP, or null when nothing more will. */
export function nextStep(a: Achievement, p: Progress | undefined) {
  if (!isRepeatable(a) && p?.done) return null;
  const left = ceiling(a) - earned(a, p);
  if (left <= 0) return null;
  const current = p?.current ?? 0;
  const index = a.tiers.findIndex(t => t.count > current && t.points > 0);
  if (index < 0) return null;
  const tier = a.tiers[index];
  const points = Math.min(tier.points, left);
  return { current, goal: tier.count, tier: index, points, left: Number.isFinite(left) ? left : points };
}

export function suggest(
  catalog: Catalog,
  progress: Progress[],
  unlocks: Unlocks | null,
  locate: Locate = () => null,
): Suggestion[] {
  const byId = new Map(progress.map(p => [p.id, p]));
  const categories = new Map(catalog.categories.map(c => [c.id, c]));
  const seen = new Set<number>();
  const out: Suggestion[] = [];
  for (const group of [...catalog.groups].sort((x, y) => x.order - y.order)) {
    if (SKIP_GROUPS.has(group.id)) continue;
    for (const category of group.categories.flatMap(id => categories.get(id) ?? [])) {
      for (const { id } of category.achievements) {
        if (seen.has(id)) continue;
        seen.add(id);
        const a = catalog.defs.get(id);
        const p = byId.get(id);
        if (!a || resets(a) || locked(a, p, byId)) continue;
        const step = nextStep(a, p);
        if (!step) continue;
        const popularity = unlocks ? Math.min(1, (unlocks.data[id] ?? 0) / unlocks.total) : null;
        const requirement = plain(
          fillCounts(a.requirement || a.description, step.current, step.goal, a.tiers.at(-1)!.count),
        );
        out.push({
          id,
          name: a.name,
          requirement,
          icon: a.icon ?? category.icon,
          category: category.name,
          group: group.name,
          repeatable: isRepeatable(a),
          current: step.current,
          goal: step.goal,
          tiers: a.tiers,
          tier: step.tier,
          stepPoints: step.points,
          leftPoints: step.left,
          popularity,
          score: step.points * ease(step.current / step.goal, popularity),
          objectives: objectives(a, p),
          place: locate({ name: a.name, category: category.name, group: group.name, requirement }),
        });
      }
    }
  }
  return rank(out, "best");
}

const ORDER: Record<Sort, (a: Suggestion, b: Suggestion) => number> = {
  best: (a, b) => b.score - a.score || progressOf(b) - progressOf(a),
  // Equal fractions (most often 0) go fewest-left first, then most often finished: one common step beats a rare one.
  closest: (a, b) =>
    progressOf(b) - progressOf(a) ||
    a.goal - a.current - (b.goal - b.current) ||
    (b.popularity ?? 0) - (a.popularity ?? 0),
  common: (a, b) => (b.popularity ?? 0) - (a.popularity ?? 0) || b.score - a.score,
};

export const rank = (list: Suggestion[], by: Sort) => [...list].sort(ORDER[by]);

/** Best bets in order until their next steps cover the gap, one step from each. */
export function pathTo(best: Suggestion[], gap: number): { ids: Set<number>; points: number } {
  const ids = new Set<number>();
  let points = 0;
  for (const s of best) {
    if (points >= gap) break;
    ids.add(s.id);
    points += s.stepPoints;
  }
  return { ids, points };
}
