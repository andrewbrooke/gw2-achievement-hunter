// The ranked list: sort, narrow, and one row per achievement with its next tier.
import { useEffect, useMemo, useState } from "react";
import { Repeat, Target, Users } from "lucide-react";
import { rank, type Sort, type Suggestion } from "../../hunt/suggest.ts";
import { num, share, wikiUrl } from "../format.ts";
import { Button, Card, Chip, Empty, Facts, Segmented } from "../kit/ui.tsx";
import { AreaButton, AreaPanel, type Area } from "./Areas.tsx";
import { ApIcon } from "./Icons.tsx";
import { Objectives } from "./Objectives.tsx";
import { MapFold, WhereWhen } from "./Place.tsx";
import { NowProvider } from "../now.tsx";
import { TierBar } from "./TierBar.tsx";

const PAGE = 40;
const fieldCls =
  "h-9 rounded-md border border-line bg-surface px-3 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none";

type Scope = "all" | "started" | "goal";

const SORTS: { value: Sort; label: string }[] = [
  { value: "best", label: "Best bets" },
  { value: "closest", label: "Closest" },
  { value: "common", label: "Most common" },
];

const HINTS: Record<Sort, string> = {
  best: "Ranked by the AP from each achievement's next tier, weighted by how far along you are and how many players have finished it.",
  closest: "Ranked by how far along you are toward each achievement's next tier.",
  common: "Ranked by how many players have finished each one, out of the accounts GW2 Efficiency tracks.",
};

type Props = {
  /** Suggestions in the areas switched on. */
  list: Suggestion[];
  areas: Area[];
  hidden: Set<string>;
  onHidden: (next: Set<string>) => void;
  /** The suggestions whose next tiers reach the goal, and the goal's AP. */
  toward: Set<number> | null;
  goalAp: number | null;
  accounts: number | null;
};

export function Suggestions({ list, areas, hidden, onHidden, toward, goalAp, accounts }: Props) {
  const [sort, setSort] = useState<Sort>("best");
  const [scope, setScope] = useState<Scope>("all");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [areasOpen, setAreasOpen] = useState(false);
  // Reaching the goal, or an area with nothing toward it, leaves that filter empty; show everything instead.
  const showing: Scope = scope === "goal" && !toward?.size ? "all" : scope;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const inScope = (s: Suggestion) =>
      showing === "started" ? s.current > 0 : showing === "goal" ? !!toward?.has(s.id) : true;
    const matches = (s: Suggestion) => !q || s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q);
    return rank(
      list.filter(s => inScope(s) && matches(s)),
      sort,
    );
  }, [list, showing, query, sort, toward]);

  useEffect(() => setShown(PAGE), [visible]);

  const scopes: { value: Scope; label: string }[] = [
    { value: "all", label: "All" },
    { value: "started", label: "Started" },
    ...(toward?.size && goalAp ? [{ value: "goal" as const, label: `Toward ${num(goalAp)}` }] : []),
  ];

  return (
    <section aria-labelledby="suggestions" className="min-w-0">
      <h1 id="suggestions" className="text-3xl font-semibold tracking-tight">
        What to chase next
      </h1>
      <p className="mt-1 text-sm text-muted">
        <b className="font-semibold text-ink tabular">{num(visible.length)}</b> achievements you can work on now, all
        with AP left to earn.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Segmented label="Sort" value={sort} onChange={setSort} options={SORTS} />
        <Segmented label="Show" value={showing} onChange={setScope} options={scopes} />
        <AreaButton
          areas={areas}
          hidden={hidden}
          open={areasOpen}
          onToggle={() => setAreasOpen(o => !o)}
          className={fieldCls}
        />
        <input
          type="search"
          aria-label="Search"
          placeholder="Search"
          className={`${fieldCls} w-full sm:w-52`}
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
      </div>
      {areasOpen && <AreaPanel areas={areas} hidden={hidden} onChange={onHidden} />}
      <p className="mt-2 text-xs text-muted">{HINTS[sort]}</p>

      {visible.length === 0 ? (
        <div className="mt-4">
          <Empty>Nothing matches. Turn an area back on, or clear the search.</Empty>
        </div>
      ) : (
        <Card className="mt-3 overflow-hidden">
          <NowProvider>
            <ul className="divide-y divide-line">
              {visible.slice(0, shown).map(s => (
                <Row key={s.id} s={s} goalAp={toward?.has(s.id) ? goalAp : null} accounts={accounts} />
              ))}
            </ul>
          </NowProvider>
        </Card>
      )}
      {shown < visible.length && (
        <div className="mt-3 flex justify-center">
          <Button onClick={() => setShown(n => n + PAGE)}>Show {Math.min(PAGE, visible.length - shown)} more</Button>
        </div>
      )}
    </section>
  );
}

function Row({ s, goalAp, accounts }: { s: Suggestion; goalAp: number | null; accounts: number | null }) {
  const popularity = s.popularity !== null && (
    <span
      className="inline-flex items-center gap-1"
      title={accounts ? `Out of the ${num(accounts)} accounts GW2 Efficiency tracks` : undefined}
    >
      <Users className="size-3.5" />
      Done by {share(s.popularity)} of players
    </span>
  );
  return (
    <li className="flex gap-3 px-4 py-3.5 sm:px-5">
      <img
        src={s.icon}
        alt=""
        width={40}
        height={40}
        loading="lazy"
        className="size-10 shrink-0 rounded-sm bg-sunken"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <a
            href={wikiUrl(s.name)}
            target="_blank"
            rel="noopener noreferrer"
            title="Look it up on the wiki"
            className="min-w-0 font-semibold hover:text-accent"
          >
            {s.name}
          </a>
          <span
            className="flex shrink-0 items-center gap-1 text-sm font-semibold text-accent tabular"
            title={
              s.tiers.length > 1 ? `${s.stepPoints} AP for tier ${s.tier + 1}` : `${s.stepPoints} AP for finishing it`
            }
          >
            <ApIcon />+{s.stepPoints}
          </span>
        </div>
        <Facts items={[s.category, s.group, popularity]} />
        {s.requirement && <p className="mt-1 line-clamp-2 text-sm">{s.requirement}</p>}
        {s.place && <WhereWhen place={s.place} />}
        <TierBar s={s} />
        {(goalAp || s.repeatable) && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {goalAp && (
              <Chip tone="soft">
                <Target className="size-3.5" />
                Toward {num(goalAp)}
              </Chip>
            )}
            {s.repeatable && (
              <Chip>
                <Repeat className="size-3.5" />
                Repeatable
                {s.tiers.length === 1 && s.leftPoints > s.stepPoints && ` · ${num(s.leftPoints)} AP left`}
              </Chip>
            )}
          </div>
        )}
        {s.objectives.length > 0 && (
          <Objectives list={s.objectives} goal={s.goal} tier={s.tiers.length > 1 ? s.tier + 1 : null} />
        )}
        {s.place && <MapFold place={s.place} />}
      </div>
    </li>
  );
}
