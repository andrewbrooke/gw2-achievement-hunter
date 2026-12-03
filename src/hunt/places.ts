// Where to go for an achievement, from the snapshots in src/data/ (made by scripts/places.ts). The achievement
// definitions have no location, so everything here is matched by name:
//
//   spot   a jumping puzzle by its name, at the waypoint nearest its sector (the wiki places it)
//   event  the achievement's category is a meta map (Shipwreck Strand) or an event (Dragonstorm, Triple Trouble),
//          or its own name or text names a world boss (Karka Queen Killer)
//   maps   the map its category is, and maps its requirement names, for their waypoints (and vistas, for vistas)
//
// A meta found through a map category is only "same map": Bar Bouncer is in Shipwreck Strand but has nothing to do
// with Hammerhart Rumble, so it is labelled the map's meta (`ofMap`), never the achievement's. A spot is exact, so
// it stands alone. Boss names are matched only against world-boss tracks: map metas name things like "Effigy" and
// "Preparations" that turn up in unrelated story text.
import data from "../data/places.json" with { type: "json" };
import { TRACKS, type Track } from "./timers.ts";

export type Code = { name: string; chat: string };
export type MapCodes = { name: string; waypoints: Code[]; vistas: Code[] };
export type Spot = { name: string; map: string; sector: string; waypoint: Code };
export type Event = { track: Track; segments: string[]; ofMap: boolean };
export type Place = { spot: Spot | null; event: Event | null; maps: MapCodes[]; vistas: boolean };

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^the /, "");
const FILLER = /^(reset|prep|\(continued\))$/i;
const MAX_MAPS = 4;

const MAPS: MapCodes[] = data.maps.map(m => ({
  name: m.name,
  waypoints: m.waypoints.map(([name, chat]) => ({ name, chat })),
  vistas: m.vistas.map(([chat, near]) => ({ name: `Vista near ${near}`, chat })),
}));
const mapByName = new Map(MAPS.map(m => [norm(m.name), m]));
/** Longest first, so "Lion's Arch Aerodrome" claims its words before "Lion's Arch" can. */
const mentionable = [...MAPS]
  .sort((a, b) => b.name.length - a.name.length)
  .map(m => ({
    map: m,
    re: new RegExp(`(^|[^a-z])${m.name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z])`),
  }));

const spots = new Map(
  data.spots.map(s => [
    norm(s.name),
    { name: s.name, map: s.map, sector: s.sector, waypoint: { name: s.waypoint, chat: s.chat } },
  ]),
);

const trackByName = new Map(TRACKS.filter(t => !t.boss).map(t => [norm(t.name), t]));
const segmentByName = new Map(
  TRACKS.flatMap(t =>
    Object.entries(t.segments)
      .filter(([, s]) => !FILLER.test(s.name))
      .map(([id, s]) => [norm(s.name), { track: t, id }] as const),
  ),
);
/**
 * World bosses by full name, and by the name before an epithet: most Tequatl achievements just say "Tequatl".
 * Shorter forms cost more than they find ("golem" turns up in 19 achievements, "behemoth" in the Jade Behemoth's).
 */
const bosses = TRACKS.filter(t => t.boss)
  .flatMap(t =>
    Object.entries(t.segments).flatMap(([id, s]) =>
      [...new Set([norm(s.name), norm(s.name).split(" the ")[0]])].map(alias => ({ alias, track: t, id })),
    ),
  )
  .sort((a, b) => b.alias.length - a.alias.length);

/**
 * Raids share names with timed convergences (Mount Balrior) but run whenever you like, so they get no event. Story
 * steps name world bosses they meet in a story instance (Claw of Jormag), so boss names aren't read there; story
 * categories that are a timed public instance (Tower of Nightmares) still match by category.
 */
function eventFor(name: string, category: string, group: string, requirement: string): Event | null {
  if (group === "Raids") return null;
  const cat = norm(category);
  const meta = trackByName.get(cat);
  if (meta)
    return {
      track: meta,
      segments: Object.keys(meta.segments).filter(id => !FILLER.test(meta.segments[id].name)),
      ofMap: true,
    };
  const event = segmentByName.get(cat);
  if (event) return { track: event.track, segments: [event.id], ofMap: false };
  if (group === "Story Journal") return null;
  const text = ` ${norm(name)} ${norm(requirement)} `;
  const boss = bosses.find(b => text.includes(` ${b.alias} `));
  return boss ? { track: boss.track, segments: [boss.id], ofMap: false } : null;
}

/** The category's map, then maps the requirement names, in the order it names them. */
function mapsFor(category: string, requirement: string): MapCodes[] {
  const own = mapByName.get(norm(category));
  const named: { map: MapCodes; at: number }[] = [];
  let text = requirement.toLowerCase();
  for (const { map, re } of mentionable) {
    const hit = re.exec(text);
    if (!hit) continue;
    // Blank the name out so a shorter one inside it ("Lion's Arch" in "Lion's Arch Aerodrome") can't match too.
    text = text.slice(0, hit.index) + " ".repeat(hit[0].length) + text.slice(hit.index + hit[0].length);
    if (map !== own) named.push({ map, at: hit.index });
  }
  named.sort((a, b) => a.at - b.at);
  return [...(own ? [own] : []), ...named.map(n => n.map)].slice(0, MAX_MAPS);
}

export function locate(a: { name: string; category: string; group: string; requirement: string }): Place | null {
  const spot = spots.get(norm(a.name)) ?? spots.get(norm(a.name.replace(/ jumping puzzle$/i, ""))) ?? null;
  if (spot) return { spot, event: null, maps: [], vistas: false };
  const event = eventFor(a.name, a.category, a.group, a.requirement);
  const maps = mapsFor(a.category, a.requirement);
  if (!event && !maps.length) return null;
  return { spot: null, event, maps, vistas: /\bvistas?\b/i.test(`${a.name} ${a.requirement}`) };
}
