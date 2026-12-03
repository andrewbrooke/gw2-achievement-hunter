// Switching areas (achievement groups) on and off: a button in the list's toolbar saying how many are on, and a
// panel of toggles under it, one per area with how many suggestions it holds.
import { Check, ChevronDown, ListFilter } from "lucide-react";
import { num } from "../format.ts";
import { Act, Button, cx } from "../kit/ui.tsx";

export type Area = { name: string; count: number };

const shownOf = (areas: Area[], hidden: Set<string>) => areas.filter(a => !hidden.has(a.name)).length;

export function AreaButton({
  areas,
  hidden,
  open,
  onToggle,
  className,
}: {
  areas: Area[];
  hidden: Set<string>;
  open: boolean;
  onToggle: () => void;
  className: string;
}) {
  const shown = shownOf(areas, hidden);
  const label = shown === areas.length ? "All areas" : shown === 0 ? "No areas" : `${shown} of ${areas.length} areas`;
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className={cx(className, "inline-flex items-center gap-1.5", shown < areas.length && "border-accent")}
    >
      <ListFilter className="size-4 text-muted" />
      {label}
      <ChevronDown className={cx("size-4 text-muted transition-transform", open && "rotate-180")} />
    </button>
  );
}

export function AreaPanel({
  areas,
  hidden,
  onChange,
}: {
  areas: Area[];
  hidden: Set<string>;
  onChange: (next: Set<string>) => void;
}) {
  const shown = shownOf(areas, hidden);
  const toggle = (name: string) => {
    const next = new Set(hidden);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    onChange(next);
  };
  return (
    <div className="mt-3 rounded-md border border-line bg-surface p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">Show achievements from</p>
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" disabled={shown === areas.length} onClick={() => onChange(new Set())}>
            All
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={shown === 0}
            onClick={() => onChange(new Set(areas.map(a => a.name)))}
          >
            None
          </Button>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {areas.map(a => {
          const on = !hidden.has(a.name);
          return (
            <Act key={a.name} pressed={on} onClick={() => toggle(a.name)} className={cx(!on && "text-muted")}>
              {on && <Check className="size-3.5 text-accent" />}
              {a.name}
              <span className="text-muted tabular">{num(a.count)}</span>
            </Act>
          );
        })}
      </div>
    </div>
  );
}
