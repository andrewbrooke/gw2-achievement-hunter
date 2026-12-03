import { useState } from "react";
import { LogOut } from "lucide-react";
import { masked } from "../key.ts";
import { Button, Dialog, Segmented } from "../kit/ui.tsx";
import { getTheme, setTheme, type ThemeChoice } from "../kit/theme.ts";

export function SettingsDialog({
  open,
  onClose,
  apiKey,
  onForget,
}: {
  open: boolean;
  onClose: () => void;
  apiKey: string;
  onForget: () => void;
}) {
  const [theme, setChoice] = useState<ThemeChoice>(getTheme);
  const choose = (t: ThemeChoice) => {
    setTheme(t);
    setChoice(t);
  };
  return (
    <Dialog open={open} onClose={onClose} title="Settings">
      <div className="grid gap-6">
        <section className="grid gap-2">
          <h3 className="text-sm font-semibold">Theme</h3>
          <div>
            <Segmented
              label="Theme"
              value={theme}
              onChange={choose}
              options={[
                { value: "system", label: "System" },
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
              ]}
            />
          </div>
        </section>
        <section className="grid gap-2">
          <h3 className="text-sm font-semibold">API key</h3>
          <p className="font-mono text-sm">{masked(apiKey)}</p>
          <p className="text-sm text-muted">
            Stored in this browser and only sent to ArenaNet's API. To revoke it everywhere, delete it at{" "}
            <a
              className="font-medium text-accent underline underline-offset-2"
              href="https://account.arena.net/applications"
              target="_blank"
              rel="noopener noreferrer"
            >
              account.arena.net/applications
            </a>
            .
          </p>
          <div>
            <Button variant="danger" icon={<LogOut className="size-4" />} onClick={onForget}>
              Forget this key
            </Button>
          </div>
        </section>
      </div>
    </Dialog>
  );
}
