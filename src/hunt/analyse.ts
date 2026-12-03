// What the page shows, worked out from a snapshot. Kept apart from the page so the smoke script runs the same thing.
import type { Snapshot } from "../gw2/snapshot.ts";
import { locate } from "./places.ts";
import { DAILY_CAP, totalPoints, type Total } from "./points.ts";
import { suggest, type Suggestion } from "./suggest.ts";

export type Hunt = {
  account: string | null;
  total: Total;
  /** Daily AP still to be had before the cap; 0 without an account. */
  dailyRoom: number;
  /** Ranked best first. */
  suggestions: Suggestion[];
  popularity: { accounts: number; updatedAt: string } | null;
  loadedAt: Date;
};

export function analyse(s: Snapshot): Hunt {
  const total = totalPoints(s.account, s.defs, s.progress);
  return {
    account: s.account?.name ?? null,
    total,
    dailyRoom: s.account ? DAILY_CAP - total.daily : 0,
    suggestions: suggest(s, s.progress, s.unlocks, locate),
    popularity: s.unlocks && { accounts: s.unlocks.total, updatedAt: s.unlocks.updatedAt },
    loadedAt: s.loadedAt,
  };
}
