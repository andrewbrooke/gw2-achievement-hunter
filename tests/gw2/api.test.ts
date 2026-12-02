import assert from "node:assert/strict";
import { test } from "node:test";
import { achievements, Gw2Error, isKeyError, items, tokenInfo } from "../../src/gw2/api.ts";
import { idsOf, json, stub } from "./stub.ts";

test("a keyed call carries the key in the query and sends no headers, so the browser makes no preflight", async () => {
  const calls = stub(() => json({ permissions: ["account"] }));
  await tokenInfo("KEY-1");
  assert.equal(calls[0].url.searchParams.get("access_token"), "KEY-1");
  assert.equal(calls[0].init, undefined);
});

test("definitions are read in sorted batches of 200, and come back in id order", async () => {
  const calls = stub(url => json(idsOf(url).map(id => ({ id }))));
  const ids = Array.from({ length: 450 }, (_, i) => 450 - i).concat([7, 7]);
  const seen: [number, number][] = [];
  const out = await achievements(ids, (done, total) => seen.push([done, total]));
  assert.equal(calls.length, 3);
  assert.equal(calls[0].url.searchParams.get("ids")!.split(",").length, 200);
  assert.ok(calls[0].url.searchParams.get("ids")!.startsWith("1,2,3,"));
  assert.deepEqual(
    out.map(a => a.id),
    Array.from({ length: 450 }, (_, i) => i + 1),
  );
  assert.deepEqual(seen.at(-1), [3, 3]);
});

test("a batch of ids the API doesn't know comes back empty rather than failing the rest", async () => {
  stub(url =>
    idsOf(url).includes(1)
      ? json([{ id: 1, name: "Sword" }], 206)
      : json({ text: "all ids provided are invalid" }, 404),
  );
  const ids = [1, 2, ...Array.from({ length: 200 }, (_, i) => 1000 + i)];
  assert.deepEqual(await items(ids), [{ id: 1, name: "Sword" }]);
});

test("a refused key is recognisable, and a network failure says so", async () => {
  stub(() => json({ text: "Invalid access token" }, 401));
  const refused = await tokenInfo("nope").catch(e => e);
  assert.ok(refused instanceof Gw2Error && isKeyError(refused));
  assert.equal(refused.message, "Invalid access token");

  globalThis.fetch = (async () => {
    throw new TypeError("Failed to fetch");
  }) as typeof fetch;
  const offline = await tokenInfo("k").catch(e => e);
  assert.equal(offline.status, 0);
  assert.equal(isKeyError(offline), false);
});
