// The game's own icons for what it has pictures of (currencies, the four achievement chests), from ArenaNet's
// render service at the addresses the API gives for them: /v2/currencies, /v2/files and /v2/items 43760–43763.
// The API has no picture of an achievement point, so AP gets a line icon in the accent colour.
import { Award } from "lucide-react";
import type { Chest } from "../../hunt/rewards.ts";
import { cx } from "../kit/ui.tsx";

const RENDER = "https://render.guildwars2.com/file/";

export const ICONS = {
  gem: `${RENDER}220061640ECA41C0577758030357221B4ECCE62C/502065.png`,
  laurel: `${RENDER}A1BD345AD9192C3A585BE2F6CB0617C5A797A1E2/619317.png`,
  gold: `${RENDER}090A980A96D39FD36FBB004903644C6DBEFB1FFB/156904.png`,
  /** Astral Acclaim, the Wizard's Vault's currency. */
  vault: `${RENDER}1856A01E331452E4C14E4C9CF4F818E3FAEF9B79/3124964.png`,
};

export const CHESTS: Record<Chest, { name: string; icon: string }> = {
  Plain: { name: "Achievement Chest", icon: `${RENDER}0946149B43355E23B5C7552E6E5DDB4A9160603E/603242.png` },
  Large: { name: "Large Achievement Chest", icon: `${RENDER}E1BBB0CCDFFF63C3C958C229732707D0BAB21611/603243.png` },
  Heavy: { name: "Heavy Achievement Chest", icon: `${RENDER}B270FAC7E775573DC44F08FA734E36C24E5CC30C/603244.png` },
  Massive: { name: "Massive Achievement Chest", icon: `${RENDER}6BA91E0A08689B40B09ECC3FB3C4589493E6C167/603245.png` },
};

export function GameIcon({ src, label, className }: { src: string; label?: string; className?: string }) {
  return (
    <img
      src={src}
      alt={label ?? ""}
      title={label}
      width={16}
      height={16}
      loading="lazy"
      className={cx("size-4 shrink-0", className)}
    />
  );
}

export const ApIcon = ({ className }: { className?: string }) => (
  <Award aria-hidden className={cx("size-4 shrink-0 text-accent", className)} />
);
