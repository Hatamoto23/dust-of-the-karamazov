/* Map, navigation, rendering setup and civilian checks with a simulated scene. */
(function () {
  "use strict";
  const results = [];
  function assert(value, message) { if (!value) throw new Error(message); }
  function test(name, fn) {
    try { fn(); results.push("PASS " + name); }
    catch (error) { results.push("FAIL " + name + " — " + error.message); }
  }
  const world = window.DustWorld, layout = world.build();
  const nav = new window.DustNavigation.Navigation(world.FIELD, layout.solids);

  test("Map bounds, start and encounter zone are clear", () => {
    assert(world.FIELD.width === 2560 && world.FIELD.height === 1600, "dimensions");
    assert(nav.isFree(world.FIELD.startX, world.FIELD.startY, 8), "start");
    const z = window.DustEncounter.TRIGGER_ZONE;
    assert(!window.DustEncounter.isInTriggerZone({ x: world.FIELD.startX, y: world.FIELD.startY }), "start outside trigger");
    assert(nav.isFree(z.x + z.width / 2, z.y + z.height / 2, 8), "trigger accessible");
    for (const r of layout.solids) assert(r.x >= 0 && r.y >= 0 &&
      r.x + r.width <= world.FIELD.width && r.y + r.height <= world.FIELD.height, "solid bounds");
  });
  test("Deep water blocks travel except at the bridge", () => {
    const b = layout.bridge;
    assert(!nav.clearSegment({ x: b.x - 30, y: 500 }, { x: b.x + b.width + 30, y: 500 }), "water blocked");
    const west = { x: b.x - 40, y: b.y + b.height / 2 };
    const east = { x: b.x + b.width + 40, y: b.y + b.height / 2 };
    assert(nav.clearSegment(west, east) && nav.route(west, east).length, "bridge crossing");
    assert(nav.route({ x: 610, y: 420 }, { x: 2300, y: 800 }).length, "east bank reachable");
  });
  test("All civilian stops and patrol legs are reachable", () => {
    for (const def of world.CIVILIANS) {
      for (let i = 0; i < def.stops.length; i++) {
        const [x, y] = def.stops[i], [tx, ty] = def.stops[(i + 1) % def.stops.length];
        assert(nav.isFree(x, y), def.name + " stop");
        assert(nav.route({ x, y }, { x: tx, y: ty }).length, def.name + " route");
        assert(!window.DustEncounter.isInTriggerZone({ x, y }), "civilian outside trigger");
      }
    }
  });
  test("Outlaw spawns stay in the outskirts and out of solids", () => {
    const point = window.DustEncounter.chooseSpawn(world.FIELD, layout.solids, [], { x: 895, y: 450 }, true);
    const a = window.DustEncounter.SPAWN_AREA;
    assert(point && point.x >= a.x && point.x < a.x + a.width && point.y >= a.y && point.y < a.y + a.height, "spawn area");
    assert(nav.isFree(point.x, point.y, 18), "spawn clearance");
  });

  test("Layer setup creates ground chunks, split roofs and bridge", () => {
    const textures = new Map(), images = [];
    const chain = { setOrigin() { return this; }, setDepth() { return this; } };
    const graphics = { setDepth() { return this; }, clear() { return this; }, fillStyle() { return this; },
      fillRect() { return this; }, destroy() {} };
    const scene = {
      textures: { exists(key) { return textures.has(key); }, addCanvas(key, c) { textures.set(key, c); } },
      add: { image(x, y, key) { images.push(key); return chain; }, graphics() { return graphics; } }
    };
    const art = window.DustWorldArt.create(scene, layout);
    art.update(1000); art.destroy();
    assert(textures.has("world-ground-0-0") && textures.has("world-ground-1920-1200"), "chunks");
    assert(textures.has("world-object-saloon-roof") && textures.has("world-object-saloon-base") &&
      textures.has("world-bridge") && images.includes("world-bridge"), "layers");
  });

  test("Civilians patrol, react and select nearby visible conversation targets", () => {
    const keys = [], textures = new Map();
    const scene = {
      time: { now: 0 },
      textures: { exists(k) { return textures.has(k); }, addCanvas(k) { textures.set(k, { setFilter() {} }); },
        get(k) { return textures.get(k); } },
      input: { keyboard: { addKey() { const key = { pressed: false }; keys.push(key); return key; } } },
      physics: { add: { collider() {}, sprite(x, y, key) {
        return { x, y, texture: { key }, body: { setSize() {}, setOffset() {}, setImmovable() {}, reset() {} },
          setCollideWorldBounds() {}, setVelocity(a, b) { this.velocity = [a, b]; },
          setPosition(a, b) { this.x = a; this.y = b; },
          setTexture(k) { this.texture.key = k; }, setDepth() {}, destroy() {} };
      } } }
    };
    const player = { x: 610, y: 420 };
    const people = new window.DustCivilians.Civilians(scene, world.CIVILIANS, nav, {}, player);
    assert(people.people.length === world.CIVILIANS.length, "all present");
    const first = people.people[0];
    people.update(10000, player, true);
    people.update(10001, player, true);
    assert(first.sprite.velocity.some((v) => v !== 0), "walking");
    people.react({ x: first.sprite.x + 10, y: first.sprite.y }, 10002);
    people.update(10003, player, true);
    assert(first.sprite.velocity.every((v) => v === 0), "danger pause");
    player.x = first.sprite.x; player.y = first.sprite.y;
    assert(people.update(10004, player, true) === first && !people.prompt.hidden, "nearby target");
    people.update(10005, player, false);
    assert(!people.target && people.prompt.hidden, "interaction disabled");
    const second = people.people[1];
    second.sprite.setPosition(first.sprite.x + 20, first.sprite.y);
    player.x = first.sprite.x + 19;
    assert(people.selectTarget(player) === second, "nearest target");
    player.x = second.sprite.x + 49;
    assert(people.selectTarget(player) === second, "retained near edge");
    player.x = second.sprite.x + 60;
    assert(!people.selectTarget(player) && people.prompt.hidden, "out of range");
    player.x = first.sprite.x;
    const navigation = people.nav;
    people.nav = { clearSegment() { return false; } };
    assert(!people.selectTarget(player) && people.prompt.hidden, "blocked line of sight");
    people.nav = navigation;
    const saved = people.snapshot(10005);
    first.sprite.x += 50;
    people.restore(saved, 0);
    assert(first.sprite.x === saved[0].x && first.state === saved[0].state &&
      people.people.length === saved.length, "restore patrol without duplication");
    people.destroy();
  });
  document.getElementById("results").textContent = results.join("\n");
})();
