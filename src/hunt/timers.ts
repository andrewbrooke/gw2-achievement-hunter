// When a meta or world boss next runs, from the wiki's schedule (src/data/timers.json, made by scripts/places.ts).
// Each track is a day of segments in minutes from 00:00 UTC: `partial` once, then `pattern` repeated to fill the
// day, cut at midnight. A segment's window is how long it's on; the countdown is to its start.
import data from "../data/timers.json" with { type: "json" };

export type Segment = { name: string; chat?: string };
export type Track = {
  key: string;
  name: string;
  category: string;
  boss: boolean;
  segments: Record<string, Segment>;
  partial: number[][];
  pattern: number[][];
};
export type Run = { segment: string; name: string; chat?: string; start: number; end: number };

export const TRACKS = data.tracks as unknown as Track[];

const DAY = 1440;
const MINUTE = 60_000;
const days = new Map<Track, [string, number, number][]>();

/** One day's windows of a track: [segment, start, end] in minutes from midnight UTC. */
export function windows(t: Track): [string, number, number][] {
  const known = days.get(t);
  if (known) return known;
  const out: [string, number, number][] = [];
  let at = 0;
  const add = ([r, d]: number[]) => {
    if (at < DAY) out.push([String(r), at, Math.min(at + d, DAY)]);
    at += d;
  };
  t.partial.forEach(add);
  const cycle = t.pattern.reduce((s, [, d]) => s + d, 0);
  while (cycle > 0 && at < DAY) t.pattern.forEach(add);
  days.set(t, out);
  return out;
}

/** The next window of any of these segments that hasn't ended, today or tomorrow: on now, or the next to start. */
export function nextRun(t: Track, segments: string[], now: number): Run | null {
  const d = new Date(now);
  const midnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  for (const day of [0, 1]) {
    for (const [segment, from, to] of windows(t)) {
      const end = midnight + (day * DAY + to) * MINUTE;
      if (!segments.includes(segment) || end <= now) continue;
      const { name, chat } = t.segments[segment];
      return { segment, name, chat, start: midnight + (day * DAY + from) * MINUTE, end };
    }
  }
  return null;
}
