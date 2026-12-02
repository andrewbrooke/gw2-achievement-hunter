// How many accounts GW2 Efficiency has seen finish each achievement, out of the accounts it tracks: the feed the
// TrendyAchievementSuggestions addon ranks by. Public, no key, open to any origin, cached half an hour at its
// edge. It is a third party's service, so failing here is not fatal: ranking falls back to your own progress.
import type { Unlocks } from "./types.ts";

const UNLOCKS = "https://edge.gw2efficiency.com/tracking/unlocks?v=2021-07-24T00:00:00Z&id=achievements";

export async function unlocks(): Promise<Unlocks | null> {
  try {
    const res = await fetch(UNLOCKS);
    if (!res.ok) return null;
    const body = await res.json();
    return typeof body?.total === "number" && body.total > 0 && body.data ? body : null;
  } catch {
    return null;
  }
}
