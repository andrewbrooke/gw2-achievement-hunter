import assert from "node:assert/strict";
import { test } from "node:test";
import type { Achievement, Progress, Unlocks } from "../../src/gw2/types.ts";
import {
  ease,
  fillCounts,
  objectives,
  pathTo,
  plain,
  rank,
  SKIP_GROUPS,
  suggest,
  type Catalog,
} from "../../src/hunt/suggest.ts";

const [DAILY, HISTORICAL] = [...SKIP_GROUPS];
const ach = (id: number, over: Partial<Achievement> = {}): Achievement => ({
  id,
  name: `A${id}`,
  description: "",
  requirement: `Do ${id}.`,
  flags: [],
  tiers: [{ count: 1, points: 5 }],
  ...over,
});

const defs = [
  ach(1), // unstarted, popular
  ach(2, {
    tiers: [
      { count: 10, points: 1 },
      { count: 50, points: 5 },
    ],
  }), // 40 of 50, obscure
  ach(3), // done
  ach(4, { prerequisites: [1] }), // prerequisite not done
  ach(5, { flags: ["RequiresUnlock"] }), // never unlocked
  ach(6, { flags: ["Repeatable"], point_cap: 10, tiers: [{ count: 1, points: 5 }] }), // at its cap
  ach(7, { tiers: [{ count: 1, points: 0 }] }), // pays nothing
  ach(8, { flags: ["Daily"] }), // resets
  ach(9, {
    tiers: [
      { count: 1, points: 0 },
      { count: 5, points: 10 },
    ],
  }), // 2 of 5: the zero tier is passed over
  ach(10, { flags: ["RequiresUnlock"] }), // unlocked, untouched
  ach(50), // in the Daily group
  ach(60), // in the Historical group
];

const catalog: Catalog = {
  defs: new Map(defs.map(a => [a.id, a])),
  groups: [
    { id: "G", name: "General", order: 6, categories: [1] },
    { id: DAILY, name: "Daily", order: 1, categories: [2] },
    { id: HISTORICAL, name: "Historical", order: 99, categories: [3] },
  ],
  categories: [
    {
      id: 1,
      name: "Hero",
      order: 1,
      icon: "cat.png",
      achievements: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(id => ({ id })),
    },
    { id: 2, name: "Daily", order: 1, icon: "", achievements: [{ id: 50 }] },
    { id: 3, name: "Retired", order: 1, icon: "", achievements: [{ id: 60 }] },
  ],
};

const progress: Progress[] = [
  { id: 2, current: 40, max: 50, done: false },
  { id: 3, done: true },
  { id: 6, current: 0, done: true, repeated: 2 },
  { id: 9, current: 2, max: 5, done: false },
  { id: 10, done: false, unlocked: true },
];

const unlocks: Unlocks = { total: 100, updatedAt: "2026-12-01T00:00:00Z", data: { 1: 60, 2: 1, 9: 20, 10: 5 } };

test("only what the account can progress, that still pays, outside the Daily and Historical groups", () => {
  const ids = suggest(catalog, progress, unlocks)
    .map(s => s.id)
    .sort((a, b) => a - b);
  assert.deepEqual(ids, [1, 2, 9, 10]);
});

test("each suggestion is the next paying tier, scored by its AP times ease, best first", () => {
  const list = suggest(catalog, progress, unlocks);
  const nine = list.find(s => s.id === 9)!;
  assert.deepEqual([nine.current, nine.goal, nine.stepPoints, nine.leftPoints], [2, 5, 10, 10]);
  assert.equal(nine.icon, "cat.png");
  assert.equal(nine.score, 10 * ease(0.4, 0.2));
  assert.deepEqual(
    list.map(s => s.id),
    [9, 2, 1, 10],
  );
});

test("a suggestion knows its tiers and which one is next, passing over tiers that give nothing", () => {
  const list = suggest(catalog, progress, unlocks);
  const two = list.find(s => s.id === 2)!;
  assert.deepEqual([two.tier, two.tiers.length, two.goal], [1, 2, 50]);
  const nine = list.find(s => s.id === 9)!;
  assert.deepEqual([nine.tier, nine.goal], [1, 5]);
});

test("without popularity data, ease is progress alone", () => {
  const list = suggest(catalog, progress, null);
  assert.equal(list.find(s => s.id === 1)!.score, 0);
  assert.equal(list.find(s => s.id === 1)!.popularity, null);
  assert.equal(ease(0.8, null), 0.8);
});

test("closest puts the furthest along first, then the fewest left", () => {
  const list = suggest(catalog, progress, unlocks);
  assert.deepEqual(
    rank(list, "closest").map(s => s.id),
    [2, 9, 1, 10],
  );
  assert.deepEqual(
    rank(list, "common").map(s => s.id),
    [1, 9, 10, 2],
  );
});

test("the path takes best bets until their next steps cover the gap", () => {
  const best = suggest(catalog, progress, unlocks);
  assert.deepEqual([...pathTo(best, 12).ids], [9, 2]);
  assert.equal(pathTo(best, 12).points, 15);
  assert.equal(pathTo(best, 0).ids.size, 0);
});

test("objectives keep the game's order, each marked done from the progress bits", () => {
  const a = ach(20, {
    bits: [
      { type: "Text", text: "Defeat <c=@flavor>Zhaitan</c>." },
      { type: "Item", id: 81773, text: "From jade fragments." },
      { type: "Skin", id: 7102 },
      { type: "Minipet", id: 1 },
      {},
    ],
  });
  assert.deepEqual(objectives(a, { id: 20, done: false, bits: [1, 3] }), [
    { kind: "text", id: undefined, text: "Defeat Zhaitan.", done: false },
    { kind: "item", id: 81773, text: "From jade fragments.", done: true },
    { kind: "skin", id: 7102, text: "", done: false },
    { kind: "mini", id: 1, text: "", done: true },
    { kind: "text", id: undefined, text: "", done: false },
  ]);
  assert.deepEqual(objectives(ach(21), undefined), []);
  assert.deepEqual(suggest(catalog, progress, unlocks)[0].objectives, []);
});

test("the numbers the API leaves out of requirements are put back against the next tier", () => {
  assert.equal(
    fillCounts("The Shatterer Achievements Complete: /", 5, 10, 10),
    "The Shatterer Achievements Complete: 5/10",
  );
  assert.equal(
    fillCounts("Built / Area Damage Level 1 Turrets", 1033, 1250, 2500),
    "Built 1,033/1,250 Area Damage Level 1 Turrets",
  );
  assert.equal(
    plain(fillCounts("View / vista in Kessex Hills.\n\n<c=@reminder>Vistas are marked.</c>", 0, 1, 1)),
    "View 0/1 vista in Kessex Hills. Vistas are marked.",
  );
  assert.equal(fillCounts("Kill  members of Zhaitan's army.", 4, 10, 1000), "Kill 10 members of Zhaitan's army.");
  assert.equal(
    fillCounts("Collect all  items to forge your Machined Dagger.", 2, 3, 6),
    "Collect all 6 items to forge your Machined Dagger.",
  );
  assert.equal(fillCounts(" of  Reward Skins Unlocked", 5, 10, 20), "5 of 10 Reward Skins Unlocked");
  assert.equal(fillCounts("Defeat the Shatterer.", 0, 1, 1), "Defeat the Shatterer.");
  assert.equal(fillCounts("Win 5/10 games.", 0, 1, 1), "Win 5/10 games.");
});

test("GW2 markup is shown as plain text", () => {
  assert.equal(plain("Defeat <c=@flavor>Zhaitan</c>.<br>Then rest."), "Defeat Zhaitan. Then rest.");
});
