// Borrowed from homelab's kit (packages/kit/src/web/ui.tsx); keep it close so fixes can travel both ways.
// The handful of building blocks every page uses. Styling lives here so pages read as layout. Colours are
// the token names each app's index.css defines (bg-surface, text-muted, border-line…), never raw colours.
import {
  Fragment,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { LoaderCircle, X } from "lucide-react";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export const inputCls =
  "w-full rounded-md border border-line bg-surface px-3 py-2 text-base text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none";
export const labelCls = "grid gap-1.5 text-sm font-medium";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
  busy?: boolean;
  icon?: ReactNode;
};

export function Button({
  variant = "secondary",
  size = "md",
  busy,
  icon,
  className,
  children,
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled || busy}
      className={cx(
        "inline-flex items-center justify-center gap-1.5 rounded-md font-semibold whitespace-nowrap transition-[background-color,border-color,filter] disabled:cursor-not-allowed disabled:opacity-55",
        size === "sm" ? "h-8 px-3 text-sm" : "h-10 px-4 text-sm",
        variant === "primary" && "bg-accent text-accent-ink hover:bg-accent/90",
        variant === "secondary" && "border border-line bg-surface hover:border-accent",
        variant === "ghost" && "text-muted hover:bg-sunken hover:text-ink",
        variant === "danger" && "border border-warn/40 bg-surface text-warn hover:bg-warn-soft",
        className,
      )}
      {...rest}
    >
      {busy ? <LoaderCircle className="size-4 animate-spin" /> : icon}
      {children}
    </button>
  );
}

/** A small on/off action for a card: pressed is shown, not just announced. */
export function Act({
  pressed,
  tone,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { pressed?: boolean; tone?: "warn" }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cx(
        "inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-sm font-medium transition-colors disabled:opacity-50",
        pressed && tone === "warn"
          ? "border-warn text-warn"
          : pressed
            ? "border-accent bg-accent-soft text-ink"
            : "border-line hover:border-accent",
        className,
      )}
      {...rest}
    />
  );
}

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-md border border-line bg-surface p-0.5">
      {options.map(o => (
        <button
          key={String(o.value)}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx(
            "h-8 min-w-9 rounded-sm px-3 text-sm font-semibold tabular transition-colors",
            o.value === value ? "bg-accent text-accent-ink" : "text-muted hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Chips are for state; plain facts go in Facts. `sticker` is the one loud highlight a page may have. */
export function Chip({
  tone,
  children,
  title,
}: {
  tone?: "accent" | "soft" | "warn" | "sticker";
  children: ReactNode;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cx(
        "inline-flex items-center gap-1 rounded-sm px-2.5 py-0.5 text-xs leading-5 whitespace-nowrap",
        !tone && "border border-line text-muted",
        tone === "accent" && "border border-accent/60 text-accent",
        tone === "soft" && "bg-accent-soft text-ink",
        tone === "warn" && "bg-warn-soft text-warn",
        tone === "sticker" && "bg-sticker font-semibold text-sticker-ink",
      )}
    >
      {children}
    </span>
  );
}

export const Card = ({ className, children }: { className?: string; children: ReactNode }) => (
  <div className={cx("rounded-md border border-line bg-surface", className)}>{children}</div>
);

/** A titled card, as settings pages stack them. */
export function Section({ title, hint, children }: { title: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <Card className="p-4 sm:p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
      <div className="mt-4">{children}</div>
    </Card>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => (
  <div className="rounded-md border border-dashed border-line px-6 py-10 text-center text-muted">{children}</div>
);

export const Spinner = ({ className }: { className?: string }) => (
  <LoaderCircle className={cx("size-5 animate-spin text-muted", className)} />
);

/** A whole-page spinner, while the first data loads. */
export const Loading = () => (
  <div className="grid min-h-dvh place-items-center">
    <Spinner className="size-7" />
  </div>
);

/** Plain facts as one dotted line of text: what a row of chips was doing, without the chips. */
export function Facts({ items, className }: { items: ReactNode[]; className?: string }) {
  return (
    <p className={cx("text-sm text-muted", className)}>
      {items.filter(Boolean).map((x, i) => (
        <Fragment key={i}>
          {i > 0 && " · "}
          {x}
        </Fragment>
      ))}
    </p>
  );
}

export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={e => {
        if (e.target === ref.current) onClose();
      }}
      className={cx(
        "m-auto max-h-[min(88dvh,900px)] w-[calc(100%-24px)] overflow-hidden rounded-md border border-line bg-surface p-0 text-ink shadow-2xl",
        wide ? "max-w-3xl" : "max-w-lg",
      )}
    >
      {open && (
        <div className="flex max-h-[min(88dvh,900px)] flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
            <h2 className="text-lg font-semibold">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-md p-1.5 text-muted hover:bg-sunken hover:text-ink"
            >
              <X className="size-5" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer && (
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>
          )}
        </div>
      )}
    </dialog>
  );
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// ---- Toasts ----
/** A button on a toast, such as "Undo". Pressing it closes the toast. A toast with one stays up longer, to be reached. */
export type ToastAction = { label: string; run: () => void };
type Toast = { id: number; text: string; tone: "info" | "error"; action?: ToastAction };
const ToastCtx = createContext<(text: string, tone?: Toast["tone"], action?: ToastAction) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const close = useCallback((id: number) => setToasts(t => t.filter(x => x.id !== id)), []);
  const show = useCallback(
    (text: string, tone: Toast["tone"] = "info", action?: ToastAction) => {
      const id = Math.random();
      setToasts(t => [...t.slice(-2), { id, text, tone, action }]);
      setTimeout(() => close(id), tone === "error" || action ? 6000 : 2600);
    },
    [close],
  );
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+84px)] z-50 flex flex-col items-center gap-2 px-4 md:bottom-6"
      >
        {toasts.map(t => (
          <div
            key={t.id}
            role="status"
            className={cx(
              "flex max-w-md items-center gap-3 rounded-md px-4 py-2 text-sm font-medium shadow-lg",
              t.tone === "error" ? "bg-warn text-bg" : "bg-ink text-bg",
              t.action && "pointer-events-auto",
            )}
          >
            <span className="min-w-0">{t.text}</span>
            {t.action && (
              <button
                type="button"
                onClick={() => {
                  close(t.id);
                  t.action!.run();
                }}
                className="-my-1 -mr-2 shrink-0 rounded-sm px-2 py-1 font-semibold underline underline-offset-2 hover:opacity-80"
              >
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/** Wraps an async action with a busy flag and an error toast. */
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const run = useCallback(
    async <T,>(key: string, fn: () => Promise<T>, ok?: string): Promise<T | undefined> => {
      setBusy(key);
      try {
        const out = await fn();
        if (ok) toast(ok);
        return out;
      } catch (e) {
        toast(e instanceof Error ? e.message : "Something went wrong.", "error");
        return undefined;
      } finally {
        setBusy(null);
      }
    },
    [toast],
  );
  return { busy, run };
}
