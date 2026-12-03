// The page once a key is kept: load everything, then the AP summary beside the ranked list. A refresh keeps the
// last result on screen and only reports a failure, unless the key itself has stopped working.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isKeyError } from "../../gw2/api.ts";
import { loadSnapshot, type Stage } from "../../gw2/snapshot.ts";
import { analyse, type Hunt } from "../../hunt/analyse.ts";
import { rewardsAfter, type Goal } from "../../hunt/rewards.ts";
import { pathTo } from "../../hunt/suggest.ts";
import { Footer, Header } from "../components/Chrome.tsx";
import { Meter } from "../components/Meter.tsx";
import { SettingsDialog } from "../components/SettingsDialog.tsx";
import { Suggestions } from "../components/Suggestions.tsx";
import { Summary } from "../components/Summary.tsx";
import { useHiddenAreas } from "../areas.ts";
import { browserStore } from "../definitions.ts";
import { problem } from "../format.ts";
import { Button, Card, Spinner, useToast } from "../kit/ui.tsx";

type Failure = { message: string; badKey: boolean };

export function HuntPage({ apiKey, onForget }: { apiKey: string; onForget: () => void }) {
  const toast = useToast();
  const [hunt, setHunt] = useState<Hunt | null>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [settings, setSettings] = useState(false);
  // Only the latest load may write: StrictMode and impatient refreshes start overlapping ones.
  const latest = useRef(0);

  const load = useCallback(
    async (keepShowing: boolean) => {
      const run = ++latest.current;
      setFailure(null);
      setStage({ label: "Starting" });
      try {
        const snapshot = await loadSnapshot(apiKey, {
          onStage: s => run === latest.current && setStage(s),
          store: browserStore,
        });
        if (run === latest.current) setHunt(analyse(snapshot));
      } catch (e) {
        if (run !== latest.current) return;
        if (keepShowing && !isKeyError(e)) toast(problem(e), "error");
        else setFailure({ message: problem(e), badKey: isKeyError(e) });
      } finally {
        if (run === latest.current) setStage(null);
      }
    },
    [apiKey, toast],
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  return (
    <div className="min-h-dvh">
      <Header
        account={hunt?.account}
        busy={stage !== null}
        onReload={() => void load(hunt !== null)}
        onSettings={() => setSettings(true)}
      />
      <main className="mx-auto max-w-6xl px-4 pt-5 pb-16 sm:px-6 sm:pt-7">
        {failure ? (
          <Problem failure={failure} onRetry={() => void load(false)} onForget={onForget} />
        ) : hunt ? (
          <Board hunt={hunt} />
        ) : (
          <Loading stage={stage} />
        )}
      </main>
      <Footer popularityAt={hunt?.popularity?.updatedAt} />
      <SettingsDialog open={settings} onClose={() => setSettings(false)} apiKey={apiKey} onForget={onForget} />
    </div>
  );
}

function Board({ hunt }: { hunt: Hunt }) {
  const [goal, setGoal] = useState<Goal>("any");
  const [hidden, setHidden] = useHiddenAreas();
  const areas = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of hunt.suggestions) counts.set(s.group, (counts.get(s.group) ?? 0) + 1);
    return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name));
  }, [hunt]);
  const list = useMemo(() => hunt.suggestions.filter(s => !hidden.has(s.group)), [hunt, hidden]);
  const target = useMemo(() => rewardsAfter(hunt.total.total, 1, goal)[0] ?? null, [hunt, goal]);
  const path = useMemo(() => (target ? pathTo(list, target.ap - hunt.total.total) : null), [list, target, hunt]);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      {/* Side by side, the summary stays in view below the header (top-21 is where main's padding puts it, so it
          doesn't jump). A window too short for all of it scrolls the card rather than hiding the end. */}
      <div className="lg:sticky lg:top-21 lg:order-2">
        <Summary
          className="lg:max-h-[calc(100dvh-6.25rem)] lg:overflow-y-auto"
          hunt={hunt}
          goal={goal}
          onGoal={setGoal}
          target={target}
          path={path}
        />
      </div>
      <Suggestions
        list={list}
        areas={areas}
        hidden={hidden}
        onHidden={setHidden}
        toward={path?.ids ?? null}
        goalAp={target?.ap ?? null}
        accounts={hunt.popularity?.accounts ?? null}
      />
    </div>
  );
}

function Loading({ stage }: { stage: Stage | null }) {
  return (
    <div className="mx-auto mt-16 grid max-w-sm justify-items-center gap-3 text-center">
      <Spinner className="size-7" />
      <p className="text-sm font-medium">
        {stage?.label ?? "Starting"}
        {stage?.total ? ` · ${stage.done} of ${stage.total}` : ""}
      </p>
      {stage?.total ? <Meter className="w-full" value={stage.done ?? 0} max={stage.total} label="Loading" /> : null}
      <p className="text-xs text-muted">
        The first visit reads every achievement in the game. After that, your browser keeps a copy for a day.
      </p>
    </div>
  );
}

function Problem({ failure, onRetry, onForget }: { failure: Failure; onRetry: () => void; onForget: () => void }) {
  return (
    <Card className="mx-auto mt-10 max-w-lg p-5">
      <h1 className="text-lg font-semibold">
        {failure.badKey ? "That key isn't working" : "Couldn't load your achievements"}
      </h1>
      <p className="mt-1 text-sm text-muted">{failure.message}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {!failure.badKey && (
          <Button variant="primary" onClick={onRetry}>
            Try again
          </Button>
        )}
        <Button onClick={onForget}>Use a different key</Button>
      </div>
    </Card>
  );
}
