import assert from "node:assert/strict";
import { test } from "node:test";
import { KEEP_DEFINITIONS_MS, loadSnapshot, type DefinitionStore } from "../../src/gw2/snapshot.ts";
import type { Achievement } from "../../src/gw2/types.ts";
import { idsOf, json, stub } from "./stub.ts";

const def = (id: number): Achievement => ({
  id,
  name: `A${id}`,
  description: "",
  requirement: "",
  flags: [],
  tiers: [],
});

/** The API with achievements 1–3, an account with progress on 3, and GW2 Efficiency down. */
function api() {
  return stub(url => {
    if (url.hostname !== "api.guildwars2.com") return json({}, 503);
    if (url.pathname === "/v2/tokeninfo") return json({ permissions: ["account", "progression"] });
    if (url.pathname === "/v2/account") return json({ name: "Tester.1234", access: [] });
    if (url.pathname === "/v2/account/achievements") return json([{ id: 3, done: true }]);
    if (url.pathname === "/v2/achievements" && !url.searchParams.has("ids")) return json([1, 2, 3]);
    if (url.pathname === "/v2/achievements") return json(idsOf(url).map(def));
    return json([]);
  });
}

function memory(kept: { savedAt: number; defs: Achievement[] } | null) {
  const saves: Achievement[][] = [];
  const store: DefinitionStore = {
    load: async () => kept,
    save: async defs => {
      saves.push(defs);
    },
  };
  return { store, saves };
}

const definitionCalls = (calls: { url: URL }[]) => calls.filter(c => c.url.pathname === "/v2/achievements");

test("with nothing kept, every definition is read and then kept", async () => {
  const calls = api();
  const { store, saves } = memory(null);
  const snap = await loadSnapshot("KEY", { store });
  assert.equal(snap.defs.size, 3);
  assert.equal(definitionCalls(calls).length, 2); // the id list, then one batch
  assert.deepEqual(
    saves[0].map(a => a.id),
    [1, 2, 3],
  );
});

test("kept definitions under a day old are used, and only achievements missing from them are fetched", async () => {
  const calls = api();
  const { store, saves } = memory({ savedAt: 1_000, defs: [def(1), def(2)] });
  const snap = await loadSnapshot("KEY", { store, now: () => 1_000 + KEEP_DEFINITIONS_MS - 1 });
  assert.deepEqual([...snap.defs.keys()].sort(), [1, 2, 3]);
  assert.deepEqual(
    definitionCalls(calls).map(c => idsOf(c.url)),
    [[3]],
  );
  assert.equal(saves[0].length, 3);
});

test("kept definitions a day old are read again", async () => {
  const calls = api();
  const { store } = memory({ savedAt: 1_000, defs: [def(1)] });
  await loadSnapshot("KEY", { store, now: () => 1_000 + KEEP_DEFINITIONS_MS });
  assert.ok(definitionCalls(calls).some(c => !c.url.searchParams.has("ids")));
});

test("a store that fails is the same as having none", async () => {
  api();
  const store: DefinitionStore = {
    load: () => Promise.reject(new Error("blocked")),
    save: () => Promise.reject(new Error("blocked")),
  };
  assert.equal((await loadSnapshot("KEY", { store })).defs.size, 3);
});
