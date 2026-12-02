// How numbers and failures read on the page.
import { isKeyError } from "../gw2/api.ts";

export const num = (n: number) => n.toLocaleString("en-US");

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/** A count kept narrow for a fixed column: 99,999 in full, 200K and 1.3M past it. */
export const short = (n: number) => (n >= 100_000 ? compact.format(n) : num(n));

/** A share of players, as a percentage that doesn't claim more precision than it has. */
export function share(p: number): string {
  const pc = p * 100;
  if (pc >= 10) return `${Math.round(pc)}%`;
  if (pc >= 1) return `${pc.toFixed(1)}%`;
  return pc > 0 ? "under 1%" : "none";
}

/** The wiki's search, which goes straight to the page when the name matches one. */
export const wikiUrl = (name: string) =>
  `https://wiki.guildwars2.com/index.php?search=${encodeURIComponent(name)}&go=Go`;

/** The wiki's semantic search for an item by its game id, for the items the API doesn't list. */
export const wikiItemUrl = (id: number) =>
  `https://wiki.guildwars2.com/wiki/Special:Ask?q=${encodeURIComponent(`[[Has game id::${id}]][[Has context::Item]]`)}`;

export const dateText = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export function problem(e: unknown): string {
  if (isKeyError(e) && /invalid/i.test((e as Error).message))
    return "That key didn't work. Make sure you copied all of it and that it hasn't been deleted.";
  return e instanceof Error ? e.message : "Something went wrong.";
}
