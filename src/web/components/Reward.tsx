// What a reward threshold gives, with the game's icons: the chest, gems, laurels and gold, the title and the skin,
// each named thing linked to its wiki page. RewardList is the full version for the goal; RewardLine fits a row.
import { Crown, Shirt, Sword } from "lucide-react";
import type { ReactNode } from "react";
import type { Reward, Skin } from "../../hunt/rewards.ts";
import { num, wikiUrl } from "../format.ts";
import { CHESTS, GameIcon, ICONS } from "./Icons.tsx";

const linkCls = "underline decoration-line underline-offset-2 hover:text-accent hover:decoration-accent";

function Wiki({ page, children }: { page: string; children?: ReactNode }) {
  return (
    <a className={linkCls} href={wikiUrl(page)} target="_blank" rel="noopener noreferrer">
      {children ?? page}
    </a>
  );
}

function Amount({ icon, n, unit, wordy }: { icon: string; n: number; unit: string; wordy?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1" title={wordy ? undefined : `${num(n)} ${unit}`}>
      <GameIcon src={icon} />
      <span>
        <b className="font-semibold tabular">{num(n)}</b>
        {wordy && ` ${unit}`}
      </span>
    </span>
  );
}

function Currencies({ r, wordy }: { r: Reward; wordy?: boolean }) {
  return (
    <>
      {r.gems > 0 && <Amount icon={ICONS.gem} n={r.gems} unit="gems" wordy={wordy} />}
      <Amount icon={ICONS.laurel} n={r.laurels} unit={r.laurels === 1 ? "laurel" : "laurels"} wordy={wordy} />
      <Amount icon={ICONS.gold} n={r.gold} unit="gold" wordy={wordy} />
    </>
  );
}

const Title = ({ name }: { name: string }) => (
  <Wiki page={name}>
    <i>{name}</i>
  </Wiki>
);

function SkinName({ skin }: { skin: Skin }) {
  if ("weapons" in skin) return <Wiki page={`${skin.weapons} weapon skins`}>{skin.weapons} weapon skin</Wiki>;
  return (
    <>
      <Wiki page={`Radiant ${skin.armor} Skin`}>Radiant</Wiki> or{" "}
      <Wiki page={`Hellfire ${skin.armor} Skin`}>Hellfire</Wiki> {skin.armor}
    </>
  );
}

const SkinIcon = ({ skin }: { skin: Skin }) =>
  "weapons" in skin ? (
    <Sword className="size-4 shrink-0 text-muted" />
  ) : (
    <Shirt className="size-4 shrink-0 text-muted" />
  );

export function RewardList({ r }: { r: Reward }) {
  const chest = CHESTS[r.chest];
  return (
    <ul className="grid gap-2 text-sm">
      <li className="flex items-center gap-2">
        <GameIcon src={chest.icon} />
        <Wiki page={chest.name} />
      </li>
      <li className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Currencies r={r} wordy />
      </li>
      {r.title && (
        <li className="flex items-center gap-2">
          <Crown className="size-4 shrink-0 text-accent" />
          <span>
            The <Title name={r.title} /> title
          </span>
        </li>
      )}
      {r.skin && (
        <li className="flex items-center gap-2">
          <SkinIcon skin={r.skin} />
          <span>
            Your pick of a <SkinName skin={r.skin} />
          </span>
        </li>
      )}
    </ul>
  );
}

export function RewardLine({ r }: { r: Reward }) {
  const chest = CHESTS[r.chest];
  return (
    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
      <a href={wikiUrl(chest.name)} target="_blank" rel="noopener noreferrer" className="shrink-0">
        <GameIcon src={chest.icon} label={chest.name} />
      </a>
      <Currencies r={r} />
      {r.title && <Title name={r.title} />}
      {r.skin && (
        <span className="inline-flex items-center gap-1">
          <SkinIcon skin={r.skin} />
          <span>
            <SkinName skin={r.skin} />
          </span>
        </span>
      )}
    </span>
  );
}
