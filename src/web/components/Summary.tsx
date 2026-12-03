// The account's AP, the next goal and what it takes to reach it, and the rewards after that.
import type { Hunt } from "../../hunt/analyse.ts";
import { DAILY_CAP, DAILY_VAULT_AP } from "../../hunt/points.ts";
import { rewardsAfter, tierStart, type Goal, type Reward } from "../../hunt/rewards.ts";
import { num } from "../format.ts";
import { Card, cx, Facts, Segmented } from "../kit/ui.tsx";
import { ApIcon, GameIcon, ICONS } from "./Icons.tsx";
import { Meter } from "./Meter.tsx";
import { RewardLine, RewardList } from "./Reward.tsx";

export type Path = { ids: Set<number>; points: number };

const GOALS: { value: Goal; label: string }[] = [
  { value: "any", label: "Reward" },
  { value: "heavy", label: "Big chest" },
  { value: "title", label: "Title" },
];

/** A number picked out of muted text. */
const strong = "font-semibold text-ink tabular";

type Props = {
  hunt: Hunt;
  goal: Goal;
  onGoal: (g: Goal) => void;
  target: Reward | null;
  path: Path | null;
  className?: string;
};

export function Summary({ hunt, goal, onGoal, target, path, className }: Props) {
  const { total } = hunt;
  const upcoming = rewardsAfter(total.total, 5);
  return (
    <Card className={cx("p-5", className)}>
      <p className="text-sm text-muted">Achievement points</p>
      <p className="mt-1 flex items-center gap-2 text-3xl font-semibold tabular">
        <ApIcon className="size-7" />
        {num(total.total)}
      </p>
      <Facts className="mt-1" items={[`${num(total.permanent)} permanent`, `${num(total.daily)} daily`]} />
      {total.uncounted > 0 && (
        <p className="mt-2 text-xs text-muted">
          {num(total.uncounted)} of your achievements are no longer in the API, so the game may show slightly more.
        </p>
      )}

      <div className="mt-5 border-t border-line pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Next goal</h2>
          <Segmented label="Goal" value={goal} onChange={onGoal} options={GOALS} />
        </div>
        {target ? (
          <Goalpost hunt={hunt} target={target} path={path} />
        ) : (
          <p className="mt-3 text-sm text-muted">You've earned every reward. They stop at 60,000 AP.</p>
        )}
      </div>

      {upcoming.length > 0 && (
        <div className="mt-5 border-t border-line pt-4">
          <h2 className="text-sm font-semibold">Coming up</h2>
          <ul className="mt-3 grid gap-2.5 text-sm">
            {upcoming.map(r => (
              <li key={r.ap} className="flex items-start gap-3">
                <span className="w-14 shrink-0 font-semibold tabular">{num(r.ap)}</span>
                <RewardLine r={r} />
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">
            You get at most one reward a day. If you pass several at once, the rest arrive over the following days.
          </p>
        </div>
      )}
    </Card>
  );
}

function Goalpost({ hunt, target, path }: { hunt: Hunt; target: Reward; path: Path | null }) {
  const now = hunt.total.total;
  const gap = target.ap - now;
  const from = tierStart(target.ap);
  return (
    <>
      <p className="mt-3 flex items-center gap-1.5 text-lg font-semibold">
        <ApIcon className="size-5" />
        <span>
          <span className="tabular">{num(gap)}</span> AP to go
        </span>
      </p>
      <Meter className="mt-2" value={now - from} max={target.ap - from} label={`${num(now)} of ${num(target.ap)} AP`} />
      <div className="mt-1 flex justify-between text-xs text-muted tabular">
        <span>{num(from)}</span>
        <span>{num(target.ap)}</span>
      </div>
      <div className="mt-3">
        <RewardList r={target} />
      </div>
      {path && (
        <p className="mt-4 text-sm text-muted">
          <PathNote path={path} gap={gap} />
        </p>
      )}
      {hunt.dailyRoom > 0 && (
        <p className="mt-2 flex items-start gap-1.5 text-sm text-muted">
          <GameIcon src={ICONS.vault} className="mt-0.5" />
          <span>
            {hunt.dailyRoom >= gap ? (
              <>
                Or <b className={strong}>{num(Math.ceil(gap / DAILY_VAULT_AP))}</b> days of Wizard's Vault dailies (
                {DAILY_VAULT_AP} AP each).
              </>
            ) : (
              <>
                Wizard's Vault dailies can still earn you <b className={strong}>{num(hunt.dailyRoom)}</b> AP before the{" "}
                {num(DAILY_CAP)} daily cap.
              </>
            )}
          </span>
        </p>
      )}
    </>
  );
}

function PathNote({ path, gap }: { path: Path; gap: number }) {
  const n = path.ids.size;
  if (path.points < gap)
    return (
      <>
        Everything listed adds up to <b className={strong}>{num(path.points)}</b> AP, not quite enough on its own.
      </>
    );
  if (n === 1) return <>Finishing the next tier of your top suggestion gets you there.</>;
  return (
    <>
      Finishing the next tier of your top <b className={strong}>{num(n)}</b> suggestions gets you there.
    </>
  );
}
