import assert from "node:assert/strict";
import { test } from "node:test";
import { nextRun, TRACKS, windows, type Track } from "../../src/hunt/timers.ts";

const track: Track = {
  key: "test",
  name: "Test",
  category: "",
  boss: false,
  segments: { "1": { name: "Boss", chat: "[&AAA=]" }, "2": { name: "Other" } },
  partial: [[0, 30]],
  pattern: [
    [1, 15],
    [0, 45],
    [2, 60],
  ],
};
const at = (h: number, m = 0) => Date.UTC(2026, 11, 2, h, m);

test("a day is the partial sequence, then the pattern repeated, cut at midnight", () => {
  const day = windows(track);
  assert.deepEqual(day.slice(0, 4), [
    ["0", 0, 30],
    ["1", 30, 45],
    ["0", 45, 90],
    ["2", 90, 150],
  ]);
  assert.equal(day.at(-1)![2], 1440);
});

test("the next run is the next window to start, or the one on now", () => {
  assert.deepEqual(nextRun(track, ["1"], at(0, 10)), {
    segment: "1",
    name: "Boss",
    chat: "[&AAA=]",
    start: at(0, 30),
    end: at(0, 45),
  });
  assert.equal(nextRun(track, ["1"], at(0, 40))!.start, at(0, 30));
  assert.equal(nextRun(track, ["1"], at(0, 45))!.start, at(2, 30));
});

test("past the day's last run, the countdown goes to tomorrow's first", () => {
  const run = nextRun(track, ["1"], at(23, 59))!;
  assert.equal(run.start, Date.UTC(2026, 11, 3, 0, 30));
});

test("the wiki's schedule puts the world bosses where the game does", () => {
  const hard = TRACKS.find(t => t.name === "Hard world bosses")!;
  const first = windows(hard)
    .filter(([s]) => hard.segments[s])
    .slice(0, 3)
    .map(([s, from]) => [hard.segments[s].name, from]);
  assert.deepEqual(first, [
    ["Tequatl the Sunless", 0],
    ["Triple Trouble", 60],
    ["Karka Queen", 120],
  ]);
  const wb = TRACKS.find(t => t.name === "World bosses")!;
  const shatterer = windows(wb)
    .filter(([s]) => wb.segments[s]?.name === "The Shatterer")
    .map(([, from]) => from / 60);
  assert.deepEqual(shatterer, [1, 4, 7, 10, 13, 16, 19, 22]);
});
