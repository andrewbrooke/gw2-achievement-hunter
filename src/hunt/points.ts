// Achievement points, as the game totals them: permanent AP from every achievement's tiers, plus daily and
// monthly AP, which the account endpoint reports itself and which stop counting at 15,000 combined.
//
// A Repeatable earns the tiers reached on its current run plus every finished run, up to its point_cap. Its
// `done` stays true across runs, so it is ignored there; counting it as well would pay the first run twice.
// gw2treasures sums repeatables the same way. Daily, Weekly and Monthly achievements are left out of the
// permanent sum because what they pay is already inside daily_ap and monthly_ap.
import type { Account, Achievement, Progress, Tier } from "../gw2/types.ts";

/** Daily and monthly AP together stop counting here; the Wizard's Vault daily pays until it. */
export const DAILY_CAP = 15_000;
/** What the Wizard's Vault daily completion pays, under the cap. */
export const DAILY_VAULT_AP = 10;

const RESETS = ["Daily", "Weekly", "Monthly"];

/**
 * Achievements the API credits but the game's total leaves out. Beetlemania (4202) is in no category, isn't in the
 * in-game panel, and was once dropped from the API; GW2 Efficiency, which sums only its category tree, leaves it out
 * too. Without it one account went from 11 over the Hero panel to 1 over, where GW2 Efficiency also lands. Other
 * uncategorized achievements do count (PvP League Completionist does), so this is a list, not a rule.
 */
export const NOT_IN_GAME_TOTAL = new Set([4202]);

export const resets = (a: Achievement) => a.flags.some(f => RESETS.includes(f));
export const isRepeatable = (a: Achievement) => a.flags.includes("Repeatable");
export const tierSum = (a: Achievement) => a.tiers.reduce((s, t) => s + t.points, 0);

const reached = (tiers: Tier[], current: number) => tiers.reduce((s, t) => (current >= t.count ? s + t.points : s), 0);
const cap = (a: Achievement) => (a.point_cap !== undefined && a.point_cap >= 0 ? a.point_cap : Infinity);

/** The most AP an achievement can ever pay. */
export const ceiling = (a: Achievement) => (isRepeatable(a) && tierSum(a) > 0 ? cap(a) : tierSum(a));

/** AP the account has earned from one achievement. */
export function earned(a: Achievement, p: Progress | undefined): number {
  if (!p) return 0;
  const current = p.current ?? 0;
  if (!isRepeatable(a)) return p.done ? tierSum(a) : reached(a.tiers, current);
  return Math.min(cap(a), reached(a.tiers, current) + (p.repeated ?? 0) * tierSum(a));
}

export type Total = {
  permanent: number;
  /** Daily plus monthly AP, capped. */
  daily: number;
  total: number;
  /** Achievements with progress that the API no longer describes, whose AP can't be counted. */
  uncounted: number;
};

export function totalPoints(
  account: Pick<Account, "daily_ap" | "monthly_ap"> | null,
  defs: Map<number, Achievement>,
  progress: Progress[],
): Total {
  let permanent = 0;
  let uncounted = 0;
  for (const p of progress) {
    const a = defs.get(p.id);
    if (!a) uncounted++;
    else if (!resets(a) && !NOT_IN_GAME_TOTAL.has(a.id)) permanent += earned(a, p);
  }
  const daily = Math.min(DAILY_CAP, (account?.daily_ap ?? 0) + (account?.monthly_ap ?? 0));
  return { permanent, daily, total: permanent + daily, uncounted };
}
