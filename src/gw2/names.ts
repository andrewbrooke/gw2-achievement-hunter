// Names and icons for the items, skins and minis that objectives point at. Fetched when someone opens an
// achievement's objectives, not with the rest: about a third of suggestions have them, up to 187 apiece, and
// most are never opened. Kept for the rest of the visit, misses included, so reopening costs nothing.
import { items, minis, skins } from "./api.ts";
import type { Named } from "./types.ts";

export type Kind = "item" | "skin" | "mini";

const SOURCES: Record<Kind, (ids: number[]) => Promise<Named[]>> = { item: items, skin: skins, mini: minis };

/** `kind:id` → what the API knows of it, or null when it doesn't know the id. */
const known = new Map<string, Named | null>();

export const nameKey = (kind: Kind, id: number) => `${kind}:${id}`;

export async function lookUp(wanted: { kind: Kind; id: number }[]): Promise<Map<string, Named | null>> {
  const missing = new Map<Kind, number[]>();
  for (const { kind, id } of wanted) {
    if (!known.has(nameKey(kind, id))) missing.set(kind, [...(missing.get(kind) ?? []), id]);
  }
  await Promise.all(
    [...missing].map(async ([kind, ids]) => {
      const found = new Map((await SOURCES[kind](ids)).map(n => [n.id, n]));
      for (const id of ids) known.set(nameKey(kind, id), found.get(id) ?? null);
    }),
  );
  return new Map(wanted.map(({ kind, id }) => [nameKey(kind, id), known.get(nameKey(kind, id)) ?? null]));
}
