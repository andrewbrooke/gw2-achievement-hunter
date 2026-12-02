// An achievement's checklist, folded under its row. Opening it is what fetches the names and icons of any items,
// skins and minis on it (src/gw2/names.ts); until they arrive those lines say so.
import { useEffect, useState } from "react";
import { ChevronRight, Circle, CircleCheck } from "lucide-react";
import { lookUp, nameKey, type Kind } from "../../gw2/names.ts";
import type { Named } from "../../gw2/types.ts";
import type { Objective } from "../../hunt/suggest.ts";
import { num, wikiItemUrl, wikiUrl } from "../format.ts";
import { cx } from "../kit/ui.tsx";

const NOUN: Record<Kind, string> = { item: "item", skin: "skin", mini: "mini" };

type Names = Map<string, Named | null>;

/** Names for the list's items, skins and minis once it's open: null while loading, an empty map if that failed. */
function useNames(list: Objective[] | null): Names | null {
  const [names, setNames] = useState<Names | null>(null);
  useEffect(() => {
    const wanted = (list ?? []).flatMap(o =>
      o.kind !== "text" && o.id !== undefined ? [{ kind: o.kind, id: o.id }] : [],
    );
    if (!wanted.length) return;
    let current = true;
    lookUp(wanted)
      .then(found => current && setNames(found))
      .catch(() => current && setNames(new Map()));
    return () => {
      current = false;
    };
  }, [list]);
  return names;
}

const strong = "font-semibold text-ink tabular";

/**
 * `goal` is how many objectives the next tier needs, and `tier` its number when there's more than one: the list
 * is the whole achievement, so without them "1 of 5" reads against a bar that says "1 / 2".
 */
export function Objectives({ list, goal, tier }: { list: Objective[]; goal: number; tier: number | null }) {
  const [open, setOpen] = useState(false);
  const names = useNames(open ? list : null);
  const done = list.filter(o => o.done).length;
  return (
    <details className="group mt-2" onToggle={e => setOpen(e.currentTarget.open)}>
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-sm text-muted hover:text-ink [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-4 transition-transform group-open:rotate-90" />
        <span>
          <b className={strong}>{num(done)}</b> of <b className={strong}>{num(list.length)}</b> objectives done
          {tier !== null ? (
            <>
              . Tier {tier} needs <b className={strong}>{num(goal)}</b>.
            </>
          ) : (
            goal !== list.length && (
              <>
                . You need <b className={strong}>{num(goal)}</b>.
              </>
            )
          )}
        </span>
      </summary>
      <ul className="mt-2 grid gap-1.5 pl-5 text-sm">
        {list.map((o, i) => (
          <Line key={i} o={o} n={i + 1} names={names} />
        ))}
      </ul>
    </details>
  );
}

const linkCls = "underline decoration-line underline-offset-2 hover:text-accent hover:decoration-accent";

function Line({ o, n, names }: { o: Objective; n: number; names: Names | null }) {
  const named = o.kind === "text" || o.id === undefined ? undefined : (names?.get(nameKey(o.kind, o.id)) ?? null);
  return (
    <li className={cx("flex items-start gap-2", o.done && "text-muted")}>
      {o.done ? (
        <CircleCheck aria-label="Done" className="mt-0.5 size-4 shrink-0 text-accent" />
      ) : (
        <Circle aria-label="Not done" className="mt-0.5 size-4 shrink-0 text-muted" />
      )}
      {named?.icon && (
        <img src={named.icon} alt="" width={20} height={20} loading="lazy" className="size-5 shrink-0 rounded-sm" />
      )}
      <span className="min-w-0">
        {o.kind === "text" ? (
          o.text || `Objective ${n}`
        ) : names === null ? (
          <span className="text-muted">Loading…</span>
        ) : named ? (
          <a href={wikiUrl(named.name)} target="_blank" rel="noopener noreferrer" className={linkCls}>
            {named.name}
          </a>
        ) : o.kind === "item" && o.id !== undefined ? (
          // A quarter of collection items aren't in the API at all; the wiki still knows them by id.
          <a href={wikiItemUrl(o.id)} target="_blank" rel="noopener noreferrer" className={linkCls}>
            Find item {o.id} on the wiki
          </a>
        ) : (
          `Unknown ${NOUN[o.kind]}`
        )}
        {o.kind !== "text" && o.text && <span className="block text-xs text-muted">{o.text}</span>}
      </span>
    </li>
  );
}
