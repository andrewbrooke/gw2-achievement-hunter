import { cx } from "../kit/ui.tsx";

/** A thin progress bar. The fill is sized through the style property, which the page's CSP allows from script. */
export function Meter({
  value,
  max,
  label,
  className,
}: {
  value: number;
  max: number;
  label: string;
  className?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={cx("h-1.5 overflow-hidden rounded-sm bg-sunken", className)}
    >
      <div className="h-full rounded-sm bg-accent" style={{ width: `${pct}%` }} />
    </div>
  );
}
