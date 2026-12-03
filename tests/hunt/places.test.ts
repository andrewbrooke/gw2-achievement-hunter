import assert from "node:assert/strict";
import { test } from "node:test";
import { locate } from "../../src/hunt/places.ts";

const at = (name: string, category: string, requirement = "", group = "General") =>
  locate({ name, category, group, requirement });
const eventOf = (p: ReturnType<typeof locate>) =>
  p?.event && { segments: p.event.segments.map(s => p.event!.track.segments[s].name), ofMap: p.event.ofMap };

test("an achievement in a meta map gets the map's meta, labelled the map's, and the map's waypoints", () => {
  const p = at("Bar Bouncer", "Shipwreck Strand");
  assert.deepEqual(eventOf(p), { segments: ["Hammerhart Rumble!"], ofMap: true });
  assert.deepEqual(
    p!.maps.map(m => m.name),
    ["Shipwreck Strand"],
  );
  assert.ok(p!.maps[0].waypoints.every(w => /^\[&[A-Za-z0-9+/=]+\]$/.test(w.chat)));
});

test("an event category or a world boss's name gets that event's own countdown", () => {
  assert.deepEqual(eventOf(at("Wurm Egg Scrambler", "Triple Trouble")), { segments: ["Triple Trouble"], ofMap: false });
  assert.deepEqual(eventOf(at("Karka Queen Killer", "Bosses", "Defeat the Karka Queen.")), {
    segments: ["Karka Queen"],
    ofMap: false,
  });
  assert.deepEqual(eventOf(at("Slaughter in the Swamp", "Tequatl", "Defeat Tequatl.")), {
    segments: ["Tequatl the Sunless"],
    ofMap: false,
  });
});

test("a jumping puzzle stands alone at the waypoint nearest its sector", () => {
  const p = at("Not So Secret", "Jumping Puzzles");
  assert.equal(p!.spot!.sector, "Broadhollow Bluffs");
  assert.equal(p!.spot!.map, "Gendarran Fields");
  assert.match(p!.spot!.waypoint.chat, /^\[&.+\]$/);
  assert.equal(p!.event, null);
  assert.deepEqual(p!.maps, []);
});

test("maps named in a requirement come in its order, with vistas when it's about vistas", () => {
  const p = at("Vista Viewer", "Explorer", "View 0/1 vista in Snowden Drifts, Diessa Plateau, or Kessex Hills.");
  assert.deepEqual(
    p!.maps.map(m => m.name),
    ["Snowden Drifts", "Diessa Plateau", "Kessex Hills"],
  );
  assert.equal(p!.vistas, true);
  assert.ok(p!.maps[2].vistas.length > 0 && p!.maps[2].vistas[0].name.startsWith("Vista near "));
});

test("raids get no countdown, and story steps don't pick up the world bosses they mention", () => {
  assert.equal(at("Raid Mentor: Ura", "Mount Balrior", "", "Raids")?.event ?? null, null);
  assert.equal(at("Anvil Drop", "Shadow in the Ice", "Defeat the Claw of Jormag.", "Story Journal"), null);
  assert.deepEqual(eventOf(at("Krait Bane", "Tower of Nightmares", "", "Story Journal")), {
    segments: ["Tower of Nightmares"],
    ofMap: false,
  });
});

test("story text naming a map meta's phases links nothing, and nor does an achievement with no place", () => {
  assert.equal(at("Light it up!", "Prologue: Bound by Blood", "Light the Effigy."), null);
  assert.equal(at("Salvage Master", "Tradesman", "Salvage 500 items."), null);
});
