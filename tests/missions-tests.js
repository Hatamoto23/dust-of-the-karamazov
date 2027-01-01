(function () {
  "use strict";
  const results = [];
  function assert(value, message) { if (!value) throw new Error(message); }
  function test(name, fn) {
    try { fn(); results.push("PASS " + name); }
    catch (error) { results.push("FAIL " + name + " — " + error.message); }
  }
  const M = window.DustMissions, world = window.DustWorld;
  const nav = new window.DustNavigation.Navigation(world.FIELD, world.build().solids);
  function check(t) { assert(M.validState(t.save()), "invalid saved state"); }
  function wagon(t) {
    assert(!t.active() && t.choose(0), "accept"); check(t);
    assert(t.complete("go"), "travel"); assert(t.complete("inspect"), "inspect");
    const ids = t.plannedIds();
    assert(ids.length === 2 && t.startFight(ids) && !t.startFight(ids), "spawn once");
    assert(!t.complete("fight") && !t.defeat(1), "unrelated defeat");
    for (const id of ids) { assert(t.defeat(id) && !t.defeat(id), "unique defeat"); check(t); }
    assert(t.complete("fight") && t.complete("talk"), "report");
    assert(t.save().completed[0] === "late_wagon", "completed wagon"); check(t);
  }
  test("Declining leaves the job available", () => {
    const t = M.create();
    assert(!t.choose(1) && !t.active() && t.current().mission.id === "late_wagon", "declined");
    check(t);
  });
  for (const branch of ["protected", "reported"]) test("Complete the " + branch + " story branch", () => {
    const t = M.create(), profiles = new window.DustNpcProfiles.ProfileManager(world.CIVILIANS.map(p => p.npcId));
    wagon(t);
    const result = t.choose(branch === "protected" ? 0 : 1);
    assert(result && !t.choose(0), "choice applied once");
    for (const effect of result.effects) {
      assert(profiles.storyEffect(effect, result.effectKey), "effect");
      assert(!profiles.storyEffect(effect, result.effectKey), "duplicate effect");
    }
    const flags = t.save().flags, ruth = profiles.get("ruth_calder");
    assert(flags[branch + "_gardener"] && (branch === "protected" ? ruth.relationship > 0 : ruth.relationship < 0), "branch");
    assert(t.greeting("ruth_calder").id.endsWith(branch), "reaction");
    const report = t.complete("talk");
    for (const effect of report.effects) profiles.storyEffect(effect, report.effectKey);
    assert(t.save().flags[branch === "protected" ? "authority_not_informed" : "authority_informed"], "authority");
    assert(t.complete("talk") && t.complete("go"), "bridge introduction");
    const ids = t.plannedIds();
    assert(ids.length === (branch === "protected" ? 5 : 3), "branch count");
    assert(t.startFight(ids), "bridge starts");
    t.defeat(ids[0]); check(t);
    const resumed = M.create(t.save());
    assert(!resumed.startFight(ids) && !resumed.defeat(ids[0]), "restored without duplication");
    for (const id of ids.slice(1)) resumed.defeat(id);
    assert(resumed.complete("fight") && resumed.complete("talk"), "finish");
    assert(!resumed.current() && !resumed.active() && !resumed.complete("talk") &&
      resumed.save().completed.length === 3 && resumed.save().flags.bridge_resolved, "final state");
    check(resumed);
  });
  test("Invalid saves reset safely and retry clears only the current fight", () => {
    const t = M.create(); t.choose(0); t.complete("go"); t.complete("inspect");
    t.startFight(t.plannedIds()); t.defeat(t.plannedIds()[0]);
    t.retry(); assert(!t.save().encounter && t.plannedIds().length === 2 && t.active(), "retry");
    const bad = t.save(); bad.flags.reported_gardener = true; bad.flags.protected_gardener = true;
    assert(!M.validState(bad) && !M.create(bad).active(), "invalid reset");
  });
  test("Mission landmarks and all spawn positions are reachable and clear", () => {
    for (const point of [{ x: 1175, y: 610 }, { x: 1700, y: 912 }]) {
      assert(nav.isFree(point.x, point.y, 18) && nav.route({ x: 610, y: 420 }, point).length, "landmark");
      const combat = Object.create(window.DustCombat.Combat.prototype);
      Object.assign(combat, { player: point, navigation: nav, outlaws: [], scene: { sessionTime: 0 },
        encounter: { phase: "active" } });
      combat.createOutlaw = (id, x, y) => combat.outlaws.push({ id, sprite: { x, y }, health: 100 });
      const ids = Array.from({ length: 5 }, (_, i) => "mission:test:" + i);
      assert(combat.spawnMission(ids, point) && !combat.spawnMission(ids, point), "spawn once");
      for (const o of combat.outlaws) {
        assert(nav.isFree(o.sprite.x, o.sprite.y + 7, 18) && nav.route(point, o.sprite).length, "clear spawn");
        assert(Math.hypot(o.sprite.x - point.x, o.sprite.y - point.y) >= 100, "distance");
      }
    }
  });
  document.getElementById("results").textContent = results.join("\n");
})();
