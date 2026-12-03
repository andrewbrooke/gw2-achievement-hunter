// Where and when, under an achievement: a jumping puzzle's waypoint, the next run of its event (or its map's meta),
// and a fold of waypoints for the maps it is in or names. Each chat code copies with one click, to paste in game.
import { ChevronRight, Clock, Copy, MapPin } from "lucide-react";
import type { Event, MapCodes, Place, Spot } from "../../hunt/places.ts";
import { nextRun } from "../../hunt/timers.ts";
import { untilText } from "../format.ts";
import { copyText, useToast } from "../kit/ui.tsx";
import { useNow } from "../now.tsx";

export function CopyCode({ code, label }: { code: string; label: string }) {
  const toast = useToast();
  const copy = async () =>
    toast(
      (await copyText(code)) ? `Copied ${label}. Paste it in game chat.` : "Couldn't copy. Select the code instead.",
      "info",
    );
  return (
    <button
      type="button"
      onClick={copy}
      title={`Copy ${label} to paste in game chat`}
      className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-line px-1.5 py-0.5 font-mono text-xs text-muted transition-colors hover:border-accent hover:text-ink"
    >
      <Copy className="size-3.5" />
      {code}
    </button>
  );
}

const lineCls = "mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm";

function SpotLine({ spot }: { spot: Spot }) {
  return (
    <p className={lineCls}>
      <MapPin className="size-4 shrink-0 text-accent" />
      <span>
        In <b className="font-semibold">{spot.sector}</b>, {spot.map}
      </span>
      <CopyCode code={spot.waypoint.chat} label={spot.waypoint.name} />
    </p>
  );
}

function EventLine({ event }: { event: Event }) {
  const now = useNow();
  const run = nextRun(event.track, event.segments, now);
  if (!run) return null;
  const chat = run.chat ?? Object.values(event.track.segments).find(s => s.chat)?.chat;
  const on = run.start <= now;
  return (
    <p className={lineCls}>
      <Clock className="size-4 shrink-0 text-accent" />
      <span>
        {event.ofMap && <span className="text-muted">This map's meta · </span>}
        <b className="font-semibold">{run.name}</b>{" "}
        {on ? (
          <span className="text-accent">on now, {untilText(run.end - now)} left</span>
        ) : (
          <span className="text-muted">in {untilText(run.start - now)}</span>
        )}
      </span>
      {chat && <CopyCode code={chat} label={`the waypoint for ${run.name}`} />}
    </p>
  );
}

function Waypoints({ maps, vistas }: { maps: MapCodes[]; vistas: boolean }) {
  const names =
    maps.length > 2
      ? `${maps[0].name}, ${maps[1].name} and ${maps.length - 2} more`
      : maps.map(m => m.name).join(" and ");
  return (
    <details className="group mt-2">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-sm text-muted hover:text-ink [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-4 transition-transform group-open:rotate-90" />
        <MapPin className="size-4" />
        {vistas ? "Vistas and waypoints" : "Waypoints"} in {names}
      </summary>
      <div className="mt-2 grid gap-3 pl-5">
        {maps.map(m => (
          <div key={m.name}>
            {maps.length > 1 && <p className="text-xs font-semibold text-muted">{m.name}</p>}
            <ul className="mt-1 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
              {[...(vistas ? m.vistas : []), ...m.waypoints].map(c => (
                <li key={c.chat} className="flex min-w-0 items-center justify-between gap-2">
                  <span className="truncate">{c.name}</span>
                  <CopyCode code={c.chat} label={c.name} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </details>
  );
}

/** The spot or event line, which sits under the requirement. */
export function WhereWhen({ place }: { place: Place }) {
  if (place.spot) return <SpotLine spot={place.spot} />;
  return place.event ? <EventLine event={place.event} /> : null;
}

/** The waypoint fold, which sits at the foot of the row. */
export function MapFold({ place }: { place: Place }) {
  return place.maps.length ? <Waypoints maps={place.maps} vistas={place.vistas} /> : null;
}
