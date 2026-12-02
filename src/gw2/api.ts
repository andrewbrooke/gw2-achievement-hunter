// The GW2 API v2, read straight from the browser: it answers CORS for any origin, so there is no server here.
// Keyed calls carry the key as `access_token` in the query, never an Authorization header. A header makes the
// browser send a preflight OPTIONS first, the API answers those 404, and every keyed call would fail.
import type { Account, Achievement, Category, Group, Named, Progress, TokenInfo } from "./types.ts";

const BASE = "https://api.guildwars2.com";
/** The first schema that gives category entries as `{ id, flags }` rather than bare ids. */
const CATEGORY_SCHEMA = "2022-03-23T19:00:00.000Z";
/** The API takes at most 200 ids a request. */
const BATCH = 200;
/** Requests in flight while reading definitions: ~42 batches, well inside the API's rate limit. */
const PARALLEL = 6;

/** What a key must be allowed to read. Every key has account; progression covers achievements and AP. */
export const REQUIRED_PERMISSIONS = ["account", "progression"];

export class Gw2Error extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** The key itself was refused: mistyped, deleted, or missing a permission. */
export const isKeyError = (e: unknown) =>
  e instanceof Gw2Error && (e.status === 401 || e.status === 403 || /access token/i.test(e.message));

async function get<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(path, BASE);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  let res: Response;
  try {
    res = await fetch(url);
  } catch {
    throw new Gw2Error(0, "Can't reach the Guild Wars 2 API. Check your connection.");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Gw2Error(res.status, body?.text ?? `The Guild Wars 2 API answered ${res.status}.`);
  return body as T;
}

export const tokenInfo = (key: string) => get<TokenInfo>("/v2/tokeninfo", { access_token: key });
export const account = (key: string) => get<Account>("/v2/account", { access_token: key });
export const accountAchievements = (key: string) => get<Progress[]>("/v2/account/achievements", { access_token: key });
export const groups = () => get<Group[]>("/v2/achievements/groups", { ids: "all" });
export const categories = () => get<Category[]>("/v2/achievements/categories", { ids: "all", v: CATEGORY_SCHEMA });
export const achievementIds = () => get<number[]>("/v2/achievements");

export const missingPermissions = (t: TokenInfo) => REQUIRED_PERMISSIONS.filter(p => !t.permissions.includes(p));

export const missingMessage = (missing: string[]) =>
  `This key doesn't have the ${missing.join(" and ")} permission. Create a new one with account and progression ticked.`;

/**
 * Every record for the ids given, read in id order and fixed batches. The same ids make the same URLs on every
 * load, so the browser's cache (the API allows an hour) answers a reload without the network. Ids the API doesn't
 * know are left out: it answers 206 for a batch with some, and 404 for a batch of nothing but.
 */
async function byIds<T>(path: string, ids: number[], onProgress?: (done: number, total: number) => void): Promise<T[]> {
  const sorted = [...new Set(ids)].sort((a, b) => a - b);
  const batches: number[][] = [];
  for (let i = 0; i < sorted.length; i += BATCH) batches.push(sorted.slice(i, i + BATCH));
  const out: T[][] = new Array(batches.length);
  let next = 0;
  let done = 0;
  onProgress?.(0, batches.length);
  const worker = async () => {
    while (next < batches.length) {
      const i = next++;
      out[i] = await get<T[]>(path, { ids: batches[i].join(",") }).catch(e => {
        if (e instanceof Gw2Error && e.status === 404) return [];
        throw e;
      });
      onProgress?.(++done, batches.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(PARALLEL, batches.length) }, worker));
  return out.flat();
}

export const achievements = (ids: number[], onProgress?: (done: number, total: number) => void) =>
  byIds<Achievement>("/v2/achievements", ids, onProgress);
export const items = (ids: number[]) => byIds<Named>("/v2/items", ids);
export const skins = (ids: number[]) => byIds<Named>("/v2/skins", ids);
export const minis = (ids: number[]) => byIds<Named>("/v2/minis", ids);
