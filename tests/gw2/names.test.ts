import assert from "node:assert/strict";
import { test } from "node:test";
import { lookUp, nameKey } from "../../src/gw2/names.ts";
import { idsOf, json, stub } from "./stub.ts";

test("names come one request per kind, unknown ids as null, and a second look is answered from memory", async () => {
  const calls = stub(url => {
    if (url.pathname === "/v2/items") {
      return json(
        idsOf(url)
          .filter(id => id === 1)
          .map(id => ({ id, name: "Sword", icon: "sword.png" })),
        206,
      );
    }
    return json({ text: "all ids provided are invalid" }, 404);
  });
  const found = await lookUp([
    { kind: "item", id: 1 },
    { kind: "item", id: 2 },
    { kind: "skin", id: 9 },
  ]);
  assert.deepEqual(found.get(nameKey("item", 1)), { id: 1, name: "Sword", icon: "sword.png" });
  assert.equal(found.get(nameKey("item", 2)), null);
  assert.equal(found.get(nameKey("skin", 9)), null);
  assert.deepEqual(calls.map(c => c.url.pathname).sort(), ["/v2/items", "/v2/skins"]);

  await lookUp([
    { kind: "item", id: 1 },
    { kind: "skin", id: 9 },
  ]);
  assert.equal(calls.length, 2);
});
