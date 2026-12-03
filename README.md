# GW2 Achievement Hunter

Which Guild Wars 2 achievements you are closest to, and the shortest path to your next achievement point reward. A
web take on [TrendyAchievementSuggestions](https://github.com/jsantorek/GW2-TrendyAchievementSuggestions), the addon
that replaces the game's "Nearly Complete" list with what most players have finished.

Live at https://andrewbrooke.github.io/gw2-achievement-hunter/.

## What it needs

One thing: the player's own GW2 API key, made at https://account.arena.net/applications with the **account** and
**progression** permissions. There is no developer registration, no OAuth and no server. Keys can only read an account,
the page keeps the key in the browser's `localStorage`, and sends it only to `api.guildwars2.com`.

| source                                                                                | what it gives                                                 | key          |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ------------ |
| `api.guildwars2.com` `/v2/account`, `/v2/account/achievements`                        | daily and monthly AP, every achievement's progress            | the player's |
| `api.guildwars2.com` `/v2/achievements`, `/groups`, `/categories`                     | definitions: tiers, points, flags, prerequisites, where shown | none         |
| `api.guildwars2.com` `/v2/items`, `/skins`, `/minis`                                  | names and icons for objectives, fetched when a list is opened | none         |
| `edge.gw2efficiency.com/tracking/unlocks`                                             | how many of ~486,000 tracked accounts finished each one       | none         |
| [the wiki's reward table](https://wiki.guildwars2.com/wiki/Achievement_point_rewards) | reward thresholds, chests, titles and skins, kept as rules    | n/a          |
| the wiki's event timer data and jumping puzzle pages, via `npm run places`            | meta and world boss schedules, jumping puzzle sectors         | n/a          |
| `api.guildwars2.com` `/v2/maps`, `/v2/continents`, via `npm run places`               | every explorable map's waypoints and vistas, with chat codes  | none         |

Both APIs answer CORS for any origin, so the browser calls them directly. The key goes in the `access_token` query
parameter, never a header: a header triggers a preflight, which the GW2 API answers 404.

The achievement definitions (42 requests, about 1 MB gzipped and 6 MB of JSON) are kept in the browser's IndexedDB for a day, so a reload reads
only the account, the categories and the popularity figures. `src/gw2/snapshot.ts` has the rules.

## How it ranks

`src/hunt/suggest.ts` has the reasoning. In short: every achievement the in-game panel shows that still gives AP and that
the account can progress now (prerequisites done, unlocks held, not in the Daily or Historical groups) is scored by the
expected AP of its next tier, `points × (1 − (1 − your progress) × (1 − share of players who finished it))`. The path
to a goal takes the best bets in order until their next tiers cover the gap.

The API has no permanent AP figure, only daily and monthly, so `src/hunt/points.ts` sums it from every achievement's
progress and tiers, as GW2 Efficiency and gw2treasures do. That sum can land a point or two off the Hero panel on
older accounts, from oddities in the API's data. `npm run ap` with a key splits the sum, to check against the panel.

## Where and when

Achievement definitions say nothing about place, so `src/hunt/places.ts` matches by name against snapshots that
`npm run places` writes to `src/data/`: jumping puzzles at the waypoint nearest their sector, a countdown and waypoint
for an achievement's own event (its category is the event, or it names a world boss), its map's meta labeled as the
map's, and a fold of waypoints for the maps it is in or names. The page fetches none of this at runtime.

## Running it

Node 22.18 or newer.

```sh
npm ci                     # no install scripts run (.npmrc)
npm run dev                # http://127.0.0.1:5181
npm test                   # tests/, in Node's own runner
npm run smoke              # the whole pipeline against the live APIs; GW2_KEY=<key> for an account
npm run ap                 # where an account's AP total comes from; GW2_KEY=<key>, -- --game <panel's permanent>
npm run places             # refresh src/data/ (meta schedules, waypoints, jumping puzzles) after a game release
npm run build              # typecheck, then the static site in dist/
npm run format             # Prettier; format:check is what CI runs
npm run audit:deps         # supply-chain checks on the lockfile, then npm audit
```

The dev and preview servers listen on 127.0.0.1 only, and `--host` is refused.

## Layout

| path        | what's there                                                                                |
| ----------- | ------------------------------------------------------------------------------------------- |
| `src/gw2/`  | the API clients and `loadSnapshot`, everything read in one call                             |
| `src/hunt/` | pure logic: AP totals, reward thresholds, ranking, the path to a goal, places and schedules |
| `src/data/` | snapshots written by `npm run places`; never edited by hand                                 |
| `src/web/`  | the React page; `kit/` is borrowed from homelab's kit                                       |
| `scripts/`  | `smoke.ts`, and `audit-deps.mjs` (also from homelab)                                        |
| `tests/`    | mirrors `src/`                                                                              |

## Deploying

`.github/workflows/deploy.yml` builds and deploys to GitHub Pages on every push to `main`. One-time setup: Settings →
Pages → Build and deployment → Source: **GitHub Actions**. Pages can't send headers, so the build puts a
Content-Security-Policy in a meta tag (`vite.config.ts`).

Not affiliated with ArenaNet or NCSOFT. Guild Wars 2 and its icons are © ArenaNet, LLC. Reward data is from the Guild
Wars 2 Wiki (CC BY-NC-SA).
