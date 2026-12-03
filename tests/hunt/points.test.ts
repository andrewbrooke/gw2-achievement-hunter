import assert from "node:assert/strict";
import { test } from "node:test";
import type { Achievement } from "../../src/gw2/types.ts";
import { ceiling, earned, totalPoints } from "../../src/hunt/points.ts";

const ach = (over: Partial<Achievement> & Pick<Achievement, "tiers">): Achievement => ({
  id: 1,
  name: "a",
  description: "",
  requirement: "",
  flags: [],
  ...over,
});

test("a plain achievement earns the tiers its progress has reached, and every tier once done", () => {
  const a = ach({
    tiers: [
      { count: 10, points: 1 },
      { count: 50, points: 5 },
      { count: 150, points: 5 },
    ],
  });
  assert.equal(earned(a, undefined), 0);
  assert.equal(earned(a, { id: 1, current: 49, done: false }), 1);
  assert.equal(earned(a, { id: 1, current: 50, done: false }), 6);
  assert.equal(earned(a, { id: 1, done: true }), 11);
  assert.equal(ceiling(a), 11);
});

test("a repeatable earns its finished runs plus this run, up to its cap, and ignores done", () => {
  const a = ach({
    flags: ["Repeatable"],
    tiers: [
      { count: 1, points: 25 },
      { count: 2, points: 25 },
    ],
    point_cap: 1000,
  });
  assert.equal(earned(a, { id: 1, current: 1, done: true, repeated: 2 }), 125);
  assert.equal(earned(a, { id: 1, current: 0, done: true, repeated: 40 }), 1000);
  assert.equal(ceiling(a), 1000);
});

test("a repeatable whose tiers pay nothing has nothing to give, whatever its cap says", () => {
  const a = ach({ flags: ["Repeatable"], tiers: [{ count: 21, points: 0 }], point_cap: -1 });
  assert.equal(ceiling(a), 0);
  assert.equal(earned(a, { id: 1, current: 5, done: true, repeated: 3 }), 0);
});

test("the total leaves resetting achievements to daily AP, caps daily and monthly together, and counts unknown ids", () => {
  const defs = new Map([
    [1, ach({ id: 1, tiers: [{ count: 1, points: 10 }] })],
    [2, ach({ id: 2, flags: ["Daily"], tiers: [{ count: 1, points: 10 }] })],
  ]);
  const progress = [
    { id: 1, done: true },
    { id: 2, done: true },
    { id: 99, done: true },
  ];
  assert.deepEqual(totalPoints({ daily_ap: 14_000, monthly_ap: 1_500 }, defs, progress), {
    permanent: 10,
    daily: 15_000,
    total: 15_010,
    uncounted: 1,
  });
  assert.equal(totalPoints(null, defs, progress).daily, 0);
});

test("the total leaves out Beetlemania, which the API credits and the game doesn't count", () => {
  const defs = new Map([
    [1, ach({ id: 1, tiers: [{ count: 1, points: 10 }] })],
    [4202, ach({ id: 4202, name: "Beetlemania", tiers: [{ count: 20, points: 10 }] })],
  ]);
  const progress = [
    { id: 1, done: true },
    { id: 4202, current: 20, done: true },
  ];
  assert.equal(totalPoints(null, defs, progress).permanent, 10);
});
