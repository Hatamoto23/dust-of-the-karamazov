(function () {
  "use strict";
  const results = [];
  function assert(value, message) { if (!value) throw new Error(message); }
  function test(name, fn) {
    try { fn(); results.push("PASS " + name); }
    catch (error) { results.push("FAIL " + name + " — " + error.message); }
  }
  const world = window.DustWorld, layout = world.build(), ui = window.DustQuestUI;
  const missions = window.DustMissions;
  function context() {
    const calls = [];
    const ctx = { calls };
    for (const name of ["save", "restore", "scale", "fillRect", "beginPath", "moveTo", "lineTo", "stroke",
      "clearRect", "drawImage", "closePath", "fill", "translate", "rotate"])
      ctx[name] = (...args) => calls.push([name, ...args]);
    return ctx;
  }
  test("World projection handles corners, center and out-of-bounds positions", () => {
    const p = (x, y) => ui.project({ x, y }, world.FIELD, 320, 200);
    assert(p(0, 0).x === 0 && p(0, 0).y === 0, "origin");
    assert(p(2560, 1600).x === 320 && p(2560, 1600).y === 200, "far edge");
    assert(p(1280, 800).x === 160 && p(1280, 800).y === 100, "center");
    assert(p(-1, 2000).x === 0 && p(-1, 2000).y === 200, "clamp");
  });
  test("Static map uses real roads, river, bridge, rails and footprints", () => {
    const g = context(); ui.drawWorld(g, world, layout, 320, 200);
    const hasRect = r => g.calls.some(c => c[0] === "fillRect" && c[1] === r.x &&
      c[2] === r.y && c[3] === r.width && c[4] === r.height);
    assert(layout.water.every(hasRect) && hasRect(layout.bridge) && layout.rails.every(hasRect), "water and bridge");
    assert(layout.objects.filter(o => o.foot).every(o => hasRect(o.foot)), "footprints");
    for (const road of world.ROADS) for (const [x, y] of road.points)
      assert(g.calls.some(c => ["moveTo", "lineTo"].includes(c[0]) && c[1] === x && c[2] === y), "road");
  });
  test("Player and destination markers follow world coordinates with bounded redraws", () => {
    const g = context(), base = context();
    const map = new ui.MiniMap({ width: 320, height: 200, getContext() { return g; } }, world, layout,
      () => ({ getContext() { return base; } }));
    map.update({ x: 1280, y: 800 }, "north", { x: 1175, y: 610, key: "wagon" }, 0);
    assert(g.calls.some(c => c[0] === "translate" && c[1] === 160 && c[2] === 100), "player");
    assert(g.calls.some(c => c[0] === "rotate" && c[1] === -Math.PI / 2), "facing");
    const draws = () => g.calls.filter(c => c[0] === "drawImage").length;
    map.update({ x: 1300, y: 800 }, "east", { x: 1176, y: 610, key: "wagon" }, 20);
    assert(draws() === 1, "throttled moving NPC");
    map.update({ x: 1300, y: 800 }, "east", { x: 1700, y: 912, key: "bridge" }, 20);
    assert(draws() === 2, "new objective immediate");
    map.update({ x: 2560, y: 1600 }, "south", null, 100);
    assert(g.calls.some(c => c[0] === "translate" && c[1] === 320 && c[2] === 200), "edge");
  });
  test("Journal and destinations derive from progression and the selected branch", () => {
    const t = missions.create(), npc = { x: 701, y: 404 };
    assert(t.journal().length === 1 && t.journal()[0].status === "Available", "available");
    assert(t.destination(id => id === "miriam_vale" ? npc : null).x === 701, "actual NPC");
    t.choose(0); assert(t.describe().status === "Active" && t.describe().progress === "2/5", "active");
    const dest = t.destination(() => null);
    assert(dest.x === 1175 && dest.y === 610, "wagon");
    t.complete("go"); t.complete("inspect"); const ids = t.plannedIds(); t.startFight(ids);
    t.defeat(ids[0]); assert(t.describe().goal.includes("1/2"), "fight progress");
    ids.slice(1).forEach(id => t.defeat(id)); t.complete("fight"); t.complete("talk");
    t.choose(1);
    const entries = t.journal();
    assert(entries[0].status === "Completed" && entries[1].status === "Active" &&
      entries[1].consequence.includes("decided"), "branch");
    assert(entries[1].objectives.some(o => o.goal.includes("Deputy")) &&
      !entries[1].objectives.some(o => o.goal.includes("Answer Miriam")), "branch objectives");
    assert(t.destination(id => id === "ada_bell" ? npc : null).x === 701, "branch destination");
    assert(!t.destination(() => null), "no invented NPC location");
    t.complete("talk"); t.complete("talk"); t.complete("go");
    assert(t.destination(() => null).x === 1700 && t.journal().length === 3, "bridge");
    const restored = missions.create(t.save());
    assert(restored.describe().title === t.describe().title &&
      restored.destination(() => null).y === 912, "restored state");
  });
  document.getElementById("results").textContent = results.join("\n");
})();
