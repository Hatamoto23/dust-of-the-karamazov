(function () {
  "use strict";
  const results = [];
  function assert(value, message) { if (!value) throw new Error(message); }
  function test(name, fn) {
    try { fn(); results.push("PASS " + name); }
    catch (error) { results.push("FAIL " + name + " — " + error.message); }
  }
  function throws(fn) { try { fn(); } catch (_) { return true; } return false; }
  const world = window.DustWorld;
  const nav = new window.DustNavigation.Navigation(world.FIELD, world.build().solids);
  const context = { bounds: world.FIELD, navigation: nav, balance: window.DustCombat.BALANCE,
    rules: window.DustEncounter.RULES, civilians: world.CIVILIANS, zones: world.ZONES };
  function snapshot() {
    return {
      player: { x: 610, y: 420, facing: "south" }, zone: "town",
      combat: { health: 80, ammo: 3, reserve: 12, reloadRemaining: 400,
        encounter: { activated: true, spawned: 1, defeated: [], spawnRemaining: 2500 },
        missionOutlaws: [], outlaws: [{ id: 1, x: 1050, y: 480, health: 66, direction: 1, nextAttackRemaining: 800,
          warning: null, statuses: [{ type: "slow", remaining: 900, speed: .6, delay: 1 }] }],
        pickups: { remaining: 5000, nextId: 2, items: [{ id: 1, x: 800, y: 600 }] } },
      missions: window.DustMissions.create().save(),
      npcDialogue: window.DustNpcProfiles.normalize(null, world.CIVILIANS.map((p) => p.npcId)),
      civilians: world.CIVILIANS.map((d, index) => ({ index, x: d.stops[0][0], y: d.stops[0][1],
        stop: 0, state: "idle", direction: "down", waitRemaining: 1200, dangerRemaining: 0 }))
    };
  }
  function storage() {
    const data = new Map();
    return { data, getItem(k) { return data.has(k) ? data.get(k) : null; }, setItem(k, v) { data.set(k, v); } };
  }
  test("Three independent slots and most recent valid save", () => {
    const disk = storage(), store = new window.DustSaves.SaveStore(() => disk);
    assert(store.latest(context) === null, "empty");
    for (let i = 0; i < 3; i++) store.write(i, snapshot(), context, new Date(1700000000000 + i * 1000));
    assert(store.list(context).every((s) => s.status === "valid") && store.latest(context).slot === 2, "slots");
    disk.setItem(store.key(2), "{");
    assert(store.read(2, context).status === "invalid" && store.latest(context).slot === 1, "corrupt latest");
    assert(store.read(0, context).data.combat.health === 80, "independent");
  });
  test("Rejects unsupported versions, bad positions and inconsistent encounters", () => {
    const store = new window.DustSaves.SaveStore(() => storage());
    const good = store.write(0, snapshot(), context);
    const change = (fn) => { const copy = JSON.parse(JSON.stringify(good)); fn(copy); return copy; };
    for (const bad of [change(s => s.version = 99), change(s => s.player.x = -1),
      change(s => { s.player.x = 365; s.player.y = 230; }),
      change(s => s.combat.encounter.defeated = [1]), change(s => s.combat.outlaws[0].health = 0),
      change(s => s.combat.pickups.items[0].x = Infinity), change(s => s.civilians.pop())]) {
      assert(throws(() => window.DustSaves.validate(bad, context)), "invalid accepted");
    }
  });
  test("Legacy saves migrate and dialogue memory survives a round trip", () => {
    const disk = storage(), store = new window.DustSaves.SaveStore(() => disk);
    const current = store.write(0, snapshot(), context);
    const legacy = { ...current, version: 1, combat: { ...current.combat } };
    delete legacy.npcDialogue; delete legacy.missions; delete legacy.combat.missionOutlaws;
    disk.setItem(store.key(0), JSON.stringify(legacy));
    const migrated = store.read(0, context);
    assert(migrated.status === "valid" && migrated.data.version === 3 &&
      migrated.data.npcDialogue.profiles.length === world.CIVILIANS.length, "migration");
    assert(JSON.parse(disk.getItem(store.key(0))).version === 1, "original preserved");
    const p = current.npcDialogue.profiles[0];
    p.relationship = 7; p.flags = ["welcomed_npc"]; p.recentDialogue = ["greet_smooth_0"];
    store.write(0, current, context);
    const restored = store.read(0, context).data.npcDialogue.profiles[0];
    assert(restored.relationship === 7 && restored.flags[0] === "welcomed_npc" &&
      restored.recentDialogue[0] === "greet_smooth_0", "memory round trip");
  });
  test("Active mission saves retain enemy ownership and reject inconsistent progress", () => {
    const disk = storage(), store = new window.DustSaves.SaveStore(() => disk);
    const s = snapshot(), tracker = window.DustMissions.create();
    tracker.choose(0); tracker.complete("go"); tracker.complete("inspect");
    const ids = tracker.plannedIds(); tracker.startFight(ids); tracker.defeat(ids[0]);
    s.missions = tracker.save();
    s.combat.encounter = { activated: false, spawned: 0, defeated: [], spawnRemaining: null };
    s.combat.outlaws = [];
    s.combat.missionOutlaws = ids.map((id, i) => ({ id, x: i ? 1250 : 1050, y: i ? 530 : 480,
      health: i ? 100 : 0, direction: 0, nextAttackRemaining: 0, warning: null, statuses: [] }));
    store.write(0, s, context);
    const restored = store.read(0, context);
    assert(restored.status === "valid" && restored.data.missions.encounter.defeated[0] === ids[0] &&
      restored.data.combat.missionOutlaws.length === 2, "mission restored");
    const bad = JSON.parse(JSON.stringify(restored.data)); bad.combat.missionOutlaws[0].health = 100;
    assert(throws(() => window.DustSaves.validate(bad, context)), "inconsistent defeat rejected");
    const legacy = { ...s, version: 2, combat: { ...s.combat, missionOutlaws: undefined } };
    delete legacy.missions;
    legacy.combat = { ...legacy.combat, outlaws: [], encounter: { activated: false, spawned: 0, defeated: [], spawnRemaining: null } };
    disk.setItem(store.key(1), JSON.stringify({ ...legacy, timestamp: restored.data.timestamp, slotName: "Save Slot 2" }));
    assert(store.read(1, context).data.missions.mission === 0, "version two migration");
  });
  test("Storage failures do not report a successful write", () => {
    const store = new window.DustSaves.SaveStore(() => { throw new Error("unavailable"); });
    assert(store.read(0, context).status === "unavailable", "read");
    assert(throws(() => store.write(0, snapshot(), context)), "write");
  });
  function menuFixture() {
    const m = Object.create(window.DustMenus.Menus.prototype);
    const calls = [];
    Object.assign(m, { state: "TITLE", parent: "TITLE", busy: false, confirmation: null, consumed: new Set(),
      render() {}, notify(message) { calls.push(message); },
      actions: { canPause: () => true, stateChanged: (state) => calls.push(state),
        slots: () => [{ status: "valid" }, { status: "empty" }, { status: "empty" }],
        read: () => ({ status: "valid", data: snapshot() }), prepare() {},
        save: (slot) => calls.push("save:" + slot), start: () => calls.push("start"),
        title: () => calls.push("title"), resetAudio() {} } });
    return { m, calls };
  }
  test("Pause, settings and slot menus return to their originating state", () => {
    const { m } = menuFixture();
    m.transition("PLAYING"); m.openPause(); m.openSettings(); m.back();
    assert(m.state === "PAUSED", "settings from pause");
    m.openSlots("save"); m.back(); assert(m.state === "PAUSED", "slots from pause");
    m.back(); assert(m.state === "PLAYING", "resume");
    m.transition("TITLE"); m.openSettings(); m.back(); assert(m.state === "TITLE", "settings from title");
  });
  test("Dialogue is available only in play and routes input away from menus", () => {
    const { m, calls } = menuFixture();
    assert(!m.openDialogue(), "title blocked");
    m.transition("PAUSED"); assert(!m.openDialogue(), "pause blocked");
    m.transition("PLAYING"); assert(m.openDialogue() && !m.playing, "open");
    m.actions.dialogueKey = (event) => calls.push(event.code);
    let stopped = false;
    m.handleKey({ code: "KeyE", stopImmediatePropagation() { stopped = true; } });
    assert(stopped && calls.includes("KeyE"), "dialogue input");
    m.openPause(); assert(m.state === "DIALOGUE", "pause blocked during conversation");
    m.closeDialogue(); assert(m.playing, "resume");
  });
  test("Journal opens only during play and consumes its toggle key", () => {
    const { m } = menuFixture();
    assert(!m.openJournal(), "title blocked");
    m.transition("PLAYING");
    let prevented = 0, stopped = 0;
    const key = { code: "KeyJ", key: "j", repeat: false,
      preventDefault() { prevented++; }, stopImmediatePropagation() { stopped++; } };
    m.handleKey(key);
    assert(m.state === "JOURNAL" && !m.playing && prevented === 1 && stopped === 1, "open");
    m.handleKey({ ...key, repeat: true });
    assert(m.state === "JOURNAL", "repeat does not close");
    m.handleKey(key);
    assert(m.playing && stopped === 3, "close and consume");
    m.openPause(); assert(!m.openJournal(), "pause blocked");
    m.back(); m.openJournal();
    m.handleKey({ ...key, code: "Escape", key: "Escape" });
    assert(m.playing, "escape closes");
  });
  test("Overwrite and load require confirmation without premature success", () => {
    const { m, calls } = menuFixture();
    m.transition("PAUSED"); m.openSlots("save"); m.save(0);
    assert(m.confirmation && !calls.includes("save:0"), "confirm overwrite");
    m.back(); m.save(1); assert(calls.includes("save:1") && calls.includes("Game Saved"), "empty save");
    m.back(); m.openSlots("load"); m.load(0);
    assert(m.confirmation && !calls.includes("start"), "confirm load");
    m.activate("confirm-yes"); assert(calls.includes("start") && m.busy, "start load");
  });
  test("Failed writes never show a success notification", () => {
    const { m, calls } = menuFixture();
    m.transition("PAUSED"); m.openSlots("save");
    m.actions.save = () => { throw new Error("full"); };
    m.save(1);
    assert(!calls.includes("Game Saved") && calls.some((c) => c.includes("Save Failed")), "failure");
  });
  document.getElementById("results").textContent = results.join("\n");
})();
