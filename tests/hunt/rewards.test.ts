import assert from "node:assert/strict";
import { test } from "node:test";
import { rewardAt, rewardsAfter, tierStart } from "../../src/hunt/rewards.ts";

test("rows match the wiki's table", () => {
  assert.deepEqual(rewardAt(100), { ap: 100, chest: "Plain", laurels: 1, gold: 1, gems: 0, title: null, skin: null });
  assert.deepEqual(rewardAt(1000), {
    ap: 1000,
    chest: "Large",
    laurels: 2,
    gold: 1,
    gems: 0,
    title: null,
    skin: { weapons: "Zenith" },
  });
  assert.deepEqual(rewardAt(2500), { ap: 2500, chest: "Heavy", laurels: 5, gold: 5, gems: 0, title: null, skin: null });
  assert.deepEqual(rewardAt(3000)?.skin, { armor: "Vambraces" });
  assert.equal(rewardAt(5000)?.gold, 15);
  assert.equal(rewardAt(5500)?.gold, 2);
  assert.deepEqual(rewardAt(25_000), {
    ap: 25_000,
    chest: "Massive",
    laurels: 10,
    gold: 30,
    gems: 400,
    title: "Illustrious Achiever",
    skin: { weapons: "Zenith" },
  });
  assert.deepEqual(rewardAt(29_000)?.skin, { weapons: "Pinnacle" });
  assert.deepEqual(rewardAt(42_000)?.skin, { armor: "Backguard" });
  assert.equal(rewardAt(45_000)?.title, "Unstoppable Achiever");
  assert.equal(rewardAt(45_000)?.skin, null);
  assert.equal(rewardAt(57_500)?.chest, "Heavy");
  assert.equal(rewardAt(60_000)?.title, "Uncontrollable Achiever");
});

test("only 100 and the multiples of 500 up to 60,000 are thresholds: 121 of them", () => {
  for (const ap of [0, 250, 499, 60_500]) assert.equal(rewardAt(ap), null);
  assert.equal(rewardsAfter(0, 1000).length, 121);
});

test("the next rewards above a total, for each goal", () => {
  assert.deepEqual(
    rewardsAfter(0, 2).map(r => r.ap),
    [100, 500],
  );
  assert.deepEqual(
    rewardsAfter(100, 1).map(r => r.ap),
    [500],
  );
  assert.deepEqual(
    rewardsAfter(24_610, 3).map(r => r.ap),
    [25_000, 25_500, 26_000],
  );
  assert.deepEqual(
    rewardsAfter(24_610, 2, "heavy").map(r => r.ap),
    [25_000, 27_500],
  );
  assert.deepEqual(
    rewardsAfter(25_000, 1, "title").map(r => r.ap),
    [30_000],
  );
  assert.deepEqual(rewardsAfter(60_000, 5), []);
});

test("a bar toward a threshold starts at the one before it of the same size, whichever goal picked it", () => {
  assert.equal(tierStart(15_000), 10_000);
  assert.equal(tierStart(17_500), 15_000);
  assert.equal(tierStart(14_000), 13_500);
  assert.equal(tierStart(500), 0);
  assert.equal(tierStart(100), 0);
});
