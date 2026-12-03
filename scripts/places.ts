// Refreshes src/data/, the snapshots behind each suggestion's waypoint codes and meta countdowns. The page reads
// neither source at runtime, so it talks to no extra host and the wiki carries no extra traffic.
//
//   timers.json  the wiki's event timer schedule (Widget:Event timer/data.json), trimmed to names, waypoint codes
//                and sequences. Day and night, PvP tournaments, ley-line anomalies, incursions and invasions are
//                left out (no achievement is about them), and so are festivals, which are off-season most of the
//                year and name segments "Fishing" and "Treasure Hunt".
//   places.json  every explorable Tyrian map's waypoints and vistas (vistas named by their nearest waypoint), and
//                the wiki's jumping puzzles, each placed at the waypoint nearest the sector it is in.
//
// Run after a release adds maps or metas (`npm run places`); it says when the wiki's timer version has moved.
// The wiki's content is CC BY-NC-SA, credited in the page footer and the README.
import { readFileSync, writeFileSync } from "node:fs";

const WIKI = "https://wiki.guildwars2.com";
const API = "https://api.guildwars2.com";
const OUT = new URL("../src/data/", import.meta.url);
const HEADERS = { "User-Agent": "gw2-achievement-hunter data refresh" };
const SKIP_TRACKS = /day and night|pvp tournaments|ley-line|incursions|invasions/i;

type Coord = [number, number];
type Poi = { type: string; name?: string; chat_link?: string; coord: Coord };
type Sector = { id: number; name: string; coord: Coord };
type MapInfo = { id: number; name: string; type: string; continent_id: number; floors?: number[] };
type MapDetail = { id: number; name: string; points_of_interest: Record<string, Poi>; sectors: Record<string, Sector> };
type Floor = { regions: Record<string, { maps: Record<string, MapDetail> }> };
type Waypoint = { name: string; chat: string; coord: Coord };

async function get<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json() as Promise<T>;
}

async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

const nearest = (wps: Waypoint[], at: Coord) =>
  wps.reduce<Waypoint | undefined>(
    (best, w) =>
      !best ||
      Math.hypot(w.coord[0] - at[0], w.coord[1] - at[1]) < Math.hypot(best.coord[0] - at[0], best.coord[1] - at[1])
        ? w
        : best,
    undefined,
  );

// ---- Timers ----
type RawTrack = {
  name: string;
  category: string;
  segments: Record<string, { name: string; chatlink?: string }>;
  sequences: { partial: { r: number; d: number }[]; pattern: { r: number; d: number }[] };
};
const raw = await get<{ config: { version: string }; events: Record<string, RawTrack> }>(
  `${WIKI}/index.php?title=Widget:Event_timer/data.json&action=raw`,
);
const tracks = Object.entries(raw.events)
  .filter(([, e]) => e.name && !SKIP_TRACKS.test(e.name) && e.category !== "Special Events")
  .map(([key, e]) => ({
    key,
    name: e.name,
    category: e.category,
    boss: /world bosses/i.test(e.name),
    segments: Object.fromEntries(
      Object.entries(e.segments)
        .filter(([, s]) => s.name)
        .map(([id, s]) => [id, s.chatlink ? { name: s.name, chat: s.chatlink } : { name: s.name }]),
    ),
    partial: e.sequences.partial.map(x => [x.r, x.d]),
    pattern: e.sequences.pattern.map(x => [x.r, x.d]),
  }));
let before = "none";
try {
  before = JSON.parse(readFileSync(new URL("timers.json", OUT), "utf8")).version;
} catch {
  // First run.
}
writeFileSync(
  new URL("timers.json", OUT),
  JSON.stringify({ version: raw.config.version, source: `${WIKI}/wiki/Widget:Event_timer/data.json`, tracks }),
);
console.log(`timers: ${tracks.length} tracks, wiki version ${raw.config.version} (was ${before})`);

// ---- Maps ----
const ids = await get<number[]>(`${API}/v2/maps`);
const infos = (
  await pool(
    Array.from({ length: Math.ceil(ids.length / 200) }, (_, i) => ids.slice(i * 200, i * 200 + 200)),
    4,
    batch => get<MapInfo[]>(`${API}/v2/maps?ids=${batch.join(",")}`),
  )
)
  .flat()
  .filter(m => m.type === "Public" && m.continent_id === 1);

// Whole floors, not one map at a time: /v2/maps gives regions the per-map endpoint doesn't always file a map under,
// and Path of Fire's maps aren't on floor 1 at all. A map on several floors keeps the floor with most waypoints.
const wanted = new Set(infos.map(m => m.id));
const floorIds = [...new Set(infos.flatMap(m => m.floors ?? []))];
const found = new Map<number, MapDetail>();
const waypointCount = (m: MapDetail) => Object.values(m.points_of_interest).filter(p => p.type === "waypoint").length;
await pool(floorIds, 3, async f => {
  const floor = await get<Floor>(`${API}/v2/continents/1/floors/${f}`).catch(() => null);
  for (const region of Object.values(floor?.regions ?? {})) {
    for (const m of Object.values(region.maps)) {
      const kept = found.get(m.id);
      if (wanted.has(m.id) && (!kept || waypointCount(kept) < waypointCount(m))) found.set(m.id, m);
    }
  }
});

const byName = new Map<string, { name: string; waypoints: Waypoint[]; vistas: [string, string][] }>();
const sectors = new Map<number, { map: string; name: string; coord: Coord; waypoints: Waypoint[] }>();
infos.forEach(m => {
  const d = found.get(m.id);
  if (!d) return;
  const pois = Object.values(d.points_of_interest);
  const waypoints = pois
    .filter(p => p.type === "waypoint" && p.name && p.chat_link)
    .map(p => ({ name: p.name!, chat: p.chat_link!, coord: p.coord }));
  if (!waypoints.length) return;
  const vistas = pois
    .filter(p => p.type === "vista" && p.chat_link)
    .map(p => [p.chat_link!, nearest(waypoints, p.coord)!.name] as [string, string]);
  // Event copies of a map come as "Bloodtide Coast (Public)"; they file under the map's own name.
  const name = m.name.replace(/ \(Public\)$/, "");
  for (const s of Object.values(d.sectors)) sectors.set(s.id, { map: name, name: s.name, coord: s.coord, waypoints });
  // A name used by several maps (old and new versions of a city, event copies) keeps the one with most waypoints.
  const kept = byName.get(name);
  if (!kept || kept.waypoints.length < waypoints.length) byName.set(name, { name, waypoints, vistas });
});

// ---- Jumping puzzles ----
const query =
  "[[Has location type::Jumping puzzle]][[Is historical::false]]|?Located in.Has sector id=sector|limit=500";
const asked = await get<{ query: { results: Record<string, { printouts: { sector: number[] } }> } }>(
  `${WIKI}/api.php?action=ask&format=json&query=${encodeURIComponent(query)}`,
);
const spots = [];
const unplaced = [];
for (const [page, r] of Object.entries(asked.query.results)) {
  if (page.includes(":")) continue; // drafts in User: and other namespaces
  const name = page.replace(/ \(jumping puzzle\)$/, "");
  const sector = sectors.get(r.printouts.sector?.[0]);
  const wp = sector && nearest(sector.waypoints, sector.coord);
  if (!sector || !wp) unplaced.push(name);
  else spots.push({ name, map: sector.map, sector: sector.name, waypoint: wp.name, chat: wp.chat });
}

const maps = [...byName.values()]
  .sort((a, b) => a.name.localeCompare(b.name))
  .map(m => ({ name: m.name, waypoints: m.waypoints.map(w => [w.name, w.chat]), vistas: m.vistas }));
writeFileSync(new URL("places.json", OUT), JSON.stringify({ maps, spots }));
console.log(
  `places: ${maps.length} maps, ${maps.reduce((s, m) => s + m.waypoints.length, 0)} waypoints, ` +
    `${maps.reduce((s, m) => s + m.vistas.length, 0)} vistas; ${spots.length} jumping puzzles placed` +
    (unplaced.length ? `, ${unplaced.length} not (no sector on the wiki): ${unplaced.join(", ")}` : ""),
);
