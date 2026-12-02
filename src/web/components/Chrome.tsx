// What frames every page: the mark, the header bar and the credits.
import { RefreshCw, Settings, Trophy } from "lucide-react";
import { dateText } from "../format.ts";
import { Button } from "../kit/ui.tsx";

const link = "underline underline-offset-2 hover:text-ink";

export const Brand = () => (
  <span className="flex items-center gap-2 text-lg font-semibold tracking-tight">
    <span className="grid size-8 place-items-center rounded-md bg-accent text-accent-ink">
      <Trophy className="size-4.5" />
    </span>
    GW2 Achievement Hunter
  </span>
);

export function Header({
  account,
  busy,
  onReload,
  onSettings,
}: {
  account?: string | null;
  busy: boolean;
  onReload: () => void;
  onSettings: () => void;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 sm:px-6">
        <Brand />
        <div className="ml-auto flex min-w-0 items-center gap-1">
          {account && <span className="mr-2 hidden truncate text-sm text-muted sm:block">{account}</span>}
          <Button variant="ghost" size="sm" busy={busy} icon={<RefreshCw className="size-4" />} onClick={onReload}>
            Refresh
          </Button>
          <Button
            variant="ghost"
            size="sm"
            icon={<Settings className="size-4" />}
            onClick={onSettings}
            aria-label="Settings"
          />
        </div>
      </div>
    </header>
  );
}

export function Footer({ popularityAt }: { popularityAt?: string }) {
  return (
    <footer className="mx-auto max-w-6xl px-4 pb-10 text-xs text-muted sm:px-6">
      <p>
        Achievement data from the official Guild Wars 2 API, popularity from{" "}
        <a className={link} href="https://gw2efficiency.com" target="_blank" rel="noopener noreferrer">
          GW2 Efficiency
        </a>
        {popularityAt && ` (updated ${dateText(popularityAt)})`}, and rewards from the{" "}
        <a
          className={link}
          href="https://wiki.guildwars2.com/wiki/Achievement_point_rewards"
          target="_blank"
          rel="noopener noreferrer"
        >
          Guild Wars 2 Wiki
        </a>
        .
      </p>
      <p className="mt-1">Not affiliated with ArenaNet or NCSOFT. Guild Wars 2 and its icons are © ArenaNet, LLC.</p>
    </footer>
  );
}
