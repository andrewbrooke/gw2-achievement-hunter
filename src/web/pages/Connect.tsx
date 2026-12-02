// The first visit: what this is, how to make a key, and checking the key before it is kept.
import { useState, type FormEvent } from "react";
import { KeyRound } from "lucide-react";
import { missingMessage, missingPermissions, tokenInfo } from "../../gw2/api.ts";
import { Brand, Footer } from "../components/Chrome.tsx";
import { problem } from "../format.ts";
import { Button, Card, inputCls, labelCls } from "../kit/ui.tsx";

const link = "font-medium text-accent underline underline-offset-2";

export function Connect({ onConnect }: { onConnect: (key: string) => void }) {
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    const k = key.trim();
    if (!k) return;
    setBusy(true);
    setError("");
    try {
      const missing = missingPermissions(await tokenInfo(k));
      if (missing.length) setError(missingMessage(missing));
      else onConnect(k);
    } catch (err) {
      setError(problem(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <main className="mx-auto grid w-full max-w-lg flex-1 content-center px-4 py-10">
        <Brand />
        <h1 className="mt-6 text-2xl font-semibold">Find the achievements you're closest to</h1>
        <p className="mt-2 text-muted">
          Paste a Guild Wars 2 API key to see your achievement points, the achievements you're closest to finishing, and
          what it takes to reach your next reward.
        </p>
        <Card className="mt-6 p-5">
          <form onSubmit={submit} className="grid gap-4">
            <label className={labelCls}>
              API key
              <input
                className={`${inputCls} font-mono`}
                value={key}
                onChange={e => setKey(e.target.value)}
                placeholder="XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXXXXXXXXXX-…"
                autoComplete="off"
                spellCheck={false}
                autoFocus
              />
            </label>
            {error && (
              <p role="alert" className="text-sm text-warn">
                {error}
              </p>
            )}
            <Button
              type="submit"
              variant="primary"
              busy={busy}
              icon={<KeyRound className="size-4" />}
              disabled={!key.trim()}
            >
              Show my achievements
            </Button>
          </form>
        </Card>
        <ol className="mt-5 grid list-decimal gap-1.5 pl-5 text-sm text-muted">
          <li>
            Open{" "}
            <a className={link} href="https://account.arena.net/applications" target="_blank" rel="noopener noreferrer">
              account.arena.net/applications
            </a>{" "}
            and choose New Key.
          </li>
          <li>
            Tick <b className="font-semibold text-ink">account</b> and{" "}
            <b className="font-semibold text-ink">progression</b>. That's all it needs.
          </li>
          <li>Paste it above. API keys are read-only, so nothing here can change your account.</li>
        </ol>
        <p className="mt-4 text-xs text-muted">
          Your key is stored in this browser and only ever sent to ArenaNet's API.
        </p>
      </main>
      <Footer />
    </div>
  );
}
