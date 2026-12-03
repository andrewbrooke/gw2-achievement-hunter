// Everything the app reads, in one call: the account's side with the key, the game's side without one. With no
// key it reads only the public side, which is what the smoke script runs against.
//
// The achievement definitions are 42 requests and about 6 MB (1 MB gzipped), and change only with game patches, so a caller can
// hand in a place to keep them (the page uses IndexedDB). Kept definitions are used for a day. Any achievement the
// account has progress on but the kept set lacks, new in a patch, is fetched on its own, so the AP total stays
// right; new achievements nobody has started show up once the day is out.
import {
  account,
  accountAchievements,
  achievementIds,
  achievements,
  categories,
  Gw2Error,
  groups,
  missingMessage,
  missingPermissions,
  tokenInfo,
} from "./api.ts";
import { unlocks } from "./efficiency.ts";
import type { Account, Achievement, Category, Group, Progress, Unlocks } from "./types.ts";

export type Stage = { label: string; done?: number; total?: number };

export type Snapshot = {
  account: Account | null;
  progress: Progress[];
  defs: Map<number, Achievement>;
  groups: Group[];
  categories: Category[];
  unlocks: Unlocks | null;
  loadedAt: Date;
};

/** Somewhere to keep definitions between loads. Either call may fail; failing just means fetching. */
export type DefinitionStore = {
  load(): Promise<{ savedAt: number; defs: Achievement[] } | null>;
  save(defs: Achievement[]): Promise<void>;
};

/** How long kept definitions are trusted. */
export const KEEP_DEFINITIONS_MS = 24 * 60 * 60 * 1000;

type Options = { onStage?: (s: Stage) => void; store?: DefinitionStore; now?: () => number };

async function definitions({ onStage = () => {}, store, now = Date.now }: Options) {
  const kept = await store?.load().catch(() => null);
  if (kept && now() - kept.savedAt < KEEP_DEFINITIONS_MS) return { list: kept.defs, fresh: false };
  const ids = await achievementIds();
  const list = await achievements(ids, (done, total) => onStage({ label: "Reading achievements", done, total }));
  await store?.save(list).catch(() => {});
  return { list, fresh: true };
}

export async function loadSnapshot(key: string | null, options: Options = {}): Promise<Snapshot> {
  const onStage = options.onStage ?? (() => {});
  if (key) {
    onStage({ label: "Checking your key" });
    const missing = missingPermissions(await tokenInfo(key));
    if (missing.length) throw new Gw2Error(403, missingMessage(missing));
  }
  onStage({ label: "Reading your account" });
  const [acct, progress, grps, cats, unl, kept] = await Promise.all([
    key ? account(key) : null,
    key ? accountAchievements(key) : [],
    groups(),
    categories(),
    unlocks(),
    definitions(options),
  ]);
  const defs = new Map(kept.list.map(a => [a.id, a]));
  // Some ids in progress are gone from the API for good; only a find is worth rewriting the kept set for.
  const unknown = kept.fresh ? [] : progress.map(p => p.id).filter(id => !defs.has(id));
  const found = unknown.length ? await achievements(unknown) : [];
  if (found.length) {
    for (const a of found) defs.set(a.id, a);
    await options.store?.save([...defs.values()]).catch(() => {});
  }
  return { account: acct, progress, defs, groups: grps, categories: cats, unlocks: unl, loadedAt: new Date() };
}
