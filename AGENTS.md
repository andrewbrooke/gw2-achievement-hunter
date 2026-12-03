# AGENTS.md

Notes for AI sessions on this repo. [README.md](README.md) says what it is; this file is the rules.

- **No server.** The page calls the GW2 API and GW2 Efficiency from the browser. Keep it that way unless something
  can't be done otherwise; the key never leaves the browser except to `api.guildwars2.com`.
- **Keyed calls send the key as `access_token`, never an `Authorization` header** (the API 404s the preflight a
  header causes). `tests/gw2/api.test.ts` holds this.
- **Every host the page talks to is in the CSP** in `vite.config.ts`. A new host goes there or it fails silently.
- **`src/data/` is written by `npm run places`**, never by hand: the wiki's meta schedule and jumping puzzles, and
  the API's map waypoints. The page reads only these snapshots, never the wiki, so the wiki stays out of the CSP.
- **Logic stays out of React.** `src/gw2/` fetches, `src/hunt/` decides, `src/web/` shows. `scripts/smoke.ts` runs
  the same pipeline headless, so anything the page computes must be reachable from it.
- **Don't run git.** The operator runs every git command.
- **No dependency goes in unchecked**: `node scripts/audit-deps.mjs candidate <pkg>`, resolve with
  `npm install --package-lock-only --ignore-scripts --before=<14 days ago>`, then `npm audit`, an OSV check, and
  `npm ci --ignore-scripts`. Ask before adding one; prefer a few lines of code.
- **Servers bind 127.0.0.1.** `vite.config.ts` refuses `--host`.
- The UI follows homelab's kit (`src/web/kit/`): six text sizes, two radii, colour tokens only (`index.css`), no
  arbitrary `text-[…]` or `rounded-[…]`. Plain facts go on one dotted line (`Facts`); chips are for state.
- Before handing back: `npm run format:check`, `npm test`, `npm run build`, and `npm run smoke` for anything in
  `src/gw2/` or `src/hunt/`. UI changes can't be checked headlessly: say what is unverified on screen.
- Tests go in `tests/`, mirroring `src/`. Node runs the TypeScript directly: erasable syntax only, `.ts` extensions.
