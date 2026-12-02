// Progress through an achievement's tiers: one segment per tier, each filled by progress within it, so "1 / 2"
// reads as the first of three tiers rather than the whole achievement. Up to six tiers also get a label under
// each segment, what it needs and gives; past that (a few run to 42) the labels wouldn't fit.
//
// The count sits in a fixed column, with big numbers shortened, so every bar in the list is the same width
// whatever the numbers beside it.
import type { Suggestion } from "../../hunt/suggest.ts";
import { num, short } from "../format.ts";
import { cx } from "../kit/ui.tsx";

const LABELLED = 6;

/** How full tier i's segment is: progress past the tier before it, over the span between them. */
function fill(s: Suggestion, i: number): number {
  const from = i === 0 ? 0 : s.tiers[i - 1].count;
  const to = s.tiers[i].count;
  if (to <= from) return s.current >= to ? 1 : 0;
  return Math.min(1, Math.max(0, (s.current - from) / (to - from)));
}

export function TierBar({ s }: { s: Suggestion }) {
  const multi = s.tiers.length > 1;
  const labelled = multi && s.tiers.length <= LABELLED;
  return (
    <div className="mt-2">
      {multi && (
        <p className="mb-1 text-xs text-muted">
          Tier <b className="font-semibold text-ink tabular">{s.tier + 1}</b> of {s.tiers.length} · {num(s.leftPoints)}{" "}
          AP left
        </p>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-x-3">
        <div
          role="progressbar"
          aria-label={`${s.name}: ${multi ? `tier ${s.tier + 1} of ${s.tiers.length}, ` : ""}${num(s.current)} of ${num(s.goal)}`}
          aria-valuemin={0}
          aria-valuemax={s.goal}
          aria-valuenow={s.current}
          className={cx("flex", labelled ? "gap-1" : "gap-0.5")}
        >
          {s.tiers.map((_, i) => (
            <div
              key={i}
              className={cx(
                "h-1.5 min-w-0 flex-1 overflow-hidden rounded-sm",
                multi && i === s.tier ? "bg-accent-soft" : "bg-sunken",
              )}
            >
              <div className="h-full bg-accent" style={{ width: `${fill(s, i) * 100}%` }} />
            </div>
          ))}
        </div>
        <span className="text-right text-xs whitespace-nowrap text-muted tabular">
          {short(s.current)} / {short(s.goal)}
        </span>
        {labelled && (
          <div className="mt-1 flex gap-1">
            {s.tiers.map((t, i) => (
              <p
                key={i}
                className={cx(
                  "min-w-0 flex-1 truncate text-xs tabular",
                  i === s.tier ? "font-semibold text-ink" : "text-muted",
                )}
              >
                {short(t.count)} · +{t.points}
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
