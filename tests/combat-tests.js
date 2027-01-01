/* Deterministic logic checks with a small simulated Phaser scene. */
(function () {
  "use strict";
  const ids = ["health-meter", "health-fill", "health-value", "ammo", "combat-message",
    "game-over", "retry", "damage-flash", "victory", "play-again", "outlaw-count", "impact-notice"];
  const fixture = document.createElement("div");
  fixture.hidden = true;
  for (const id of ids) {
    const element = document.createElement("div");
    element.id = id;
    fixture.appendChild(element);
  }
  document.body.appendChild(fixture);

  function chain() {
    const object = {};
    for (const method of ["setOrigin", "setDepth", "setPosition", "setVisible", "setY", "destroy",
      "clear", "fillStyle", "fillRect", "lineStyle", "beginPath", "moveTo", "lineTo",
      "strokePath", "strokeCircle", "fillCircle", "lineBetween", "arc"]) {
      object[method] = function () { return this; };
    }
    return object;
  }
  function sprite(x, y, key) {
    return {
      x, y, texture: { key },
      body: { enable: true, blocked: {}, setSize() {}, setOffset() {} },
      setCollideWorldBounds() { return this; }, setDepth() { return this; },
      setVelocity(x, y) { this.velocity = [x, y]; return this; },
      setTexture(key) { this.texture.key = key; return this; },
      setAngle() { return this; }, setAlpha() { return this; },
      setTint() { return this; }, clearTint() { return this; }
    };
  }
  function setup(obstacles = [], impactRandom = () => 0) {
    const handlers = {};
    const canvas = document.createElement("canvas");
    const key = { pressed: false };
    const scene = {
      time: { now: 0 }, game: { canvas },
      scale: { width: 960, height: 540 },
      physics: { add: { sprite, collider() {} }, world: { pause() { this.paused = true; } } },
      add: { graphics: chain, text: chain },
      input: {
        activePointer: { x: 700, y: 430 },
        keyboard: { addKey() { return key; } },
        on(name, fn) { handlers[name] = fn; },
        off(name) { delete handlers[name]; }
      },
      cameras: { main: { zoom: 1.5, getWorldPoint(x, y) { return { x, y }; } } },
      events: { once(name, fn) { handlers.shutdown = fn; } }
    };
    const player = sprite(610, 420, "player");
    const combat = new window.DustCombat.Combat(scene, player, obstacles, {}, undefined, impactRandom);
    combat.update(0);
    function tick(now) { scene.time.now = now; combat.update(now); }
    function click(x, y) { handlers.pointerdown({ button: 0, x, y }); }
    return { combat, scene, player, handlers, key, tick, click };
  }
  const results = [];
  function test(name, fn) {
    try { fn(); results.push("PASS " + name); }
    catch (error) { results.push("FAIL " + name + " — " + error.message); }
  }
  function assert(value, message) { if (!value) throw new Error(message); }

  test("Four aim directions and ray intersections", function () {
    const { facingFor, rayRect, rayCircle } = window.DustCombat;
    assert(facingFor(1, 0) === "right" && facingFor(-1, 0) === "left" &&
      facingFor(0, 1) === "down" && facingFor(0, -1) === "up", "facing");
    assert(rayRect(0, 0, 1, 0, { x: 10, y: -2, width: 4, height: 4 }, 50) === 10, "rectangle");
    assert(rayCircle(0, 0, 1, 0, 20, 0, 5, 50) === 15, "circle");
    assert(rayCircle(0, 0, -1, 0, 20, 0, 5, 50) === Infinity, "behind ray");
  });
  test("Shots consume rounds and resolve once; outlaw dies", function () {
    const t = setup();
    t.click(700, 430);
    assert(t.combat.ammo === 5 && t.combat.outlaws[0].health === 66, "first hit");
    t.click(700, 430); t.click(700, 430);
    assert(t.combat.outlaws[0].health === 0 && !t.combat.outlaws[0].sprite.body.enable, "death");
    t.tick(2000);
    assert(t.combat.health === 100 && !t.combat.outlaws[0].warning, "dead outlaw cannot attack");
    t.handlers.shutdown();
  });
  test("Solid scenery blocks a shot", function () {
    const t = setup([{ x: 650, y: 410, width: 10, height: 40 }]);
    t.click(700, 430);
    assert(t.combat.ammo === 5 && t.combat.outlaws[0].health === 100, "cover");
    t.handlers.shutdown();
  });
  test("Empty cylinder and timed reload", function () {
    const t = setup();
    for (let i = 0; i < 7; i++) t.click(500, 420);
    assert(t.combat.ammo === 0, "empty");
    t.key.pressed = true; t.tick(10);
    t.click(500, 420);
    t.tick(1209);
    assert(t.combat.ammo === 0 && t.combat.reserve === 24, "reload still pending");
    t.tick(1210);
    assert(t.combat.ammo === 6 && t.combat.reserve === 18, "reload complete");
    t.handlers.shutdown();
  });
  test("Partial reload transfers only available reserve", function () {
    const t = setup();
    t.click(500, 420);
    t.combat.reserve = 1;
    t.key.pressed = true; t.tick(20);
    t.tick(1220);
    assert(t.combat.ammo === 6 && t.combat.reserve === 0, "partial cylinder refill");
    t.click(500, 420);
    t.key.pressed = true; t.tick(1230); t.tick(2500);
    assert(t.combat.ammo === 5 && !t.combat.reloadEnd, "no reserve");
    t.handlers.shutdown();
  });
  test("Attack warning, interval, damage, death and fresh encounter", function () {
    const t = setup();
    t.tick(1700);
    assert(t.combat.outlaws[0].warning && t.combat.health === 100, "warning");
    t.tick(2100);
    assert(t.combat.health === 80, "first hit");
    t.tick(2101); t.tick(3000);
    assert(t.combat.health === 80, "attack cooldown");
    for (const time of [3800, 5900, 8000, 10100]) { t.tick(time); t.tick(time + 400); }
    assert(t.combat.gameOver && t.combat.health === 0 && t.scene.physics.world.paused, "game over");
    assert(!document.getElementById("game-over").hidden, "overlay");
    t.handlers.shutdown();
    const fresh = setup();
    assert(fresh.combat.health === 100 && fresh.combat.outlaws[0].health === 100 &&
      fresh.combat.ammo === 6 && !fresh.combat.gameOver, "fresh encounter");
    fresh.handlers.shutdown();
  });
  test("Moving away from a warned shot avoids damage", function () {
    const t = setup();
    t.tick(1700);
    t.player.y += 80;
    t.tick(2100);
    assert(t.combat.health === 100, "evaded");
    t.handlers.shutdown();
  });
  test("Five timed spawns, distinct defeats and victory", function () {
    const t = setup();
    assert(t.combat.encounter.spawned === 1, "initial spawn");
    t.tick(9999);
    assert(t.combat.encounter.spawned === 1, "early spawn");
    for (let i = 0; i < 5; i++) {
      const now = i * 10000;
      if (i) t.tick(now);
      assert(t.combat.encounter.spawned === i + 1, "spawn count");
      const outlaw = t.combat.outlaws[i];
      // The simulated player approaches each arrival before interacting.
      t.player.x = outlaw.sprite.x - 60;
      t.player.y = outlaw.sprite.y;
      if (t.combat.ammo < 3) {
        t.combat.reload(now);
        t.tick(now + 1200);
      }
      for (let hit = 0; hit < 3; hit++) t.click(outlaw.sprite.x, outlaw.sprite.y);
      assert(outlaw.health === 0, "defeat");
      t.combat.encounter.recordDefeat(outlaw.id);
      assert(t.combat.encounter.defeated.size === i + 1, "count once");
      if (i < 4) assert(!t.combat.ended && document.getElementById("victory").hidden, "no early victory");
    }
    assert(t.combat.encounter.phase === "won" && !document.getElementById("victory").hidden, "victory");
    const health = t.combat.health;
    t.combat.damage(100, 60000); t.tick(90000);
    assert(t.combat.health === health && t.combat.encounter.spawned === 5 && t.combat.encounter.phase === "won", "frozen");
    t.handlers.shutdown();
  });
  test("Loss prevents spawning and victory; fresh encounter resets", function () {
    const t = setup();
    t.combat.damage(100, 100);
    t.tick(90000);
    assert(t.combat.encounter.phase === "lost" && t.combat.encounter.spawned === 1, "lost");
    assert(document.getElementById("victory").hidden && !document.getElementById("game-over").hidden, "exclusive dialogs");
    t.handlers.shutdown();
    const fresh = setup();
    assert(fresh.combat.encounter.spawned === 1 && fresh.combat.encounter.defeated.size === 0 &&
      fresh.combat.health === 100 && fresh.combat.ammo === 6 && fresh.combat.reserve === 24, "reset");
    fresh.handlers.shutdown();
  });
  test("Blocked spawn retries and placement avoids overlaps", function () {
    const { Encounter, chooseSpawn } = window.DustEncounter;
    const e = new Encounter(0);
    e.tick(0, () => false);
    e.tick(499, () => true);
    assert(e.spawned === 0, "retry delay");
    e.tick(500, () => true);
    assert(e.spawned === 1 && e.nextSpawn === 10500, "retry success");
    const p = chooseSpawn({ width: 1280, height: 800 }, [], [], { x: 700, y: 430 }, true);
    assert(p && (p.x !== 700 || p.y !== 430), "player clearance");
    const q = chooseSpawn({ width: 1280, height: 800 }, [{ x: 0, y: 0, width: 1280, height: 800 }], [], { x: 0, y: 0 }, false);
    assert(q === null, "blocked map");
  });
  test("Impact weights normalize and reject invalid configuration", function () {
    const { IMPACT_CONFIG, buildDistribution, selectImpact } = window.DustImpacts;
    const entries = buildDistribution(IMPACT_CONFIG);
    assert(Math.abs(entries.reduce((sum, e) => sum + e.probability, 0) - 1) < 1e-10, "total");
    const counts = {};
    for (let i = 0; i < 10000; i++) {
      const id = selectImpact(() => (i + .5) / 10000, entries).id;
      counts[id] = (counts[id] || 0) + 1;
    }
    for (const entry of entries) {
      assert(Math.abs(counts[entry.item.id] / 10000 - entry.probability) < .0002, entry.item.id);
    }
    for (const bad of [[{ ...IMPACT_CONFIG[0], weight: -1 }], [{ ...IMPACT_CONFIG[0], weight: 0 }],
      [{ ...IMPACT_CONFIG[0], durationMs: -1 }], [{ ...IMPACT_CONFIG[0], speedMultiplier: 0 }]]) {
      let rejected = false;
      try { buildDistribution(bad); } catch (_) { rejected = true; }
      assert(rejected, "invalid config");
    }
  });
  test("Misses do not roll; each confirmed hit rolls once", function () {
    let rolls = 0;
    const t = setup([], () => { rolls++; return 0; });
    t.click(500, 420);
    assert(rolls === 0 && document.getElementById("impact-notice").hidden, "miss");
    for (let i = 0; i < 3; i++) t.click(700, 430);
    const outlaw = t.combat.outlaws[0];
    t.combat.resolveConfirmedHit(outlaw, { x: 700, y: 430 }, 100);
    assert(rolls === 3 && t.combat.encounter.defeated.size === 1, "one roll and defeat per hit");
    t.handlers.shutdown();
    assert(document.getElementById("impact-notice").hidden, "notice cleared");
  });
  test("Every impact applies its configured damage and status", function () {
    let lower = 0;
    for (const entry of window.DustImpacts.distribution) {
      const midpoint = (lower + entry.upper) / 2;
      const t = setup([], () => midpoint);
      t.click(700, 430);
      const outlaw = t.combat.outlaws[0], impact = entry.item;
      assert(outlaw.health === 100 - Math.round(34 * impact.damageMultiplier), impact.id + " damage");
      assert(outlaw.statuses.active.has(impact.effect) === (impact.effect !== "none"), impact.id + " status");
      assert(document.getElementById("impact-notice").textContent === impact.message, impact.id + " message");
      t.tick(1750);
      assert(document.getElementById("impact-notice").hidden, "notice expiry");
      t.handlers.shutdown();
      lower = entry.upper;
    }
  });
  test("Timed effects refresh without stacking and expire", function () {
    const { StatusEffects, IMPACT_CONFIG } = window.DustImpacts;
    const slow = IMPACT_CONFIG.find((item) => item.id === "slow");
    const statuses = new StatusEffects();
    statuses.apply(slow, 0);
    statuses.apply(slow, 1500);
    assert(statuses.modifiers(3499).speed === .6, "refresh without stacking");
    assert(statuses.modifiers(3500).speed === 1, "expiry");
    const t = setup([], () => .84); // Stagger range in the default distribution.
    t.click(700, 430);
    t.tick(449);
    assert(t.combat.outlaws[0].sprite.velocity.every((v) => v === 0), "stagger active");
    t.tick(450);
    assert(t.combat.outlaws[0].sprite.velocity.some((v) => v !== 0), "stagger expired");
    t.handlers.shutdown();
  });
  test("Critical defeat uses normal bookkeeping and clears effects", function () {
    const t = setup([], () => .66);
    t.click(700, 430); t.click(700, 430);
    const outlaw = t.combat.outlaws[0];
    assert(outlaw.health === 0 && outlaw.statuses.active.size === 0, "critical death");
    assert(t.combat.encounter.defeated.size === 1 && !outlaw.sprite.body.enable, "bookkeeping");
    t.handlers.shutdown();
  });
  test("Slow and aim disruption affect only the target and expire", function () {
    const slow = setup([], () => .90);
    slow.click(700, 430);
    slow.tick(100);
    const target = slow.combat.outlaws[0];
    assert(Math.abs(Math.hypot(...target.sprite.velocity) - 26 * .6) < 1e-8, "slowed speed");
    slow.tick(2000);
    assert(Math.abs(Math.hypot(...target.sprite.velocity) - 26) < 1e-8, "speed restored");
    slow.handlers.shutdown();
    assert(target.statuses.active.size === 0, "shutdown clears effects");

    const disrupted = setup([], () => .98);
    disrupted.click(700, 430);
    const enemy = disrupted.combat.outlaws[0];
    disrupted.tick(1700);
    assert(enemy.warning.end === 2340, "increased aiming delay");
    disrupted.tick(2340);
    disrupted.tick(4040);
    assert(enemy.warning.end === 4440, "normal aiming delay restored");
    disrupted.handlers.shutdown();
  });
  test("Heavy hit interrupts an action and defeat clears status", function () {
    const t = setup([], () => .74);
    t.tick(1700);
    const enemy = t.combat.outlaws[0];
    assert(!!enemy.warning, "action started");
    t.click(enemy.sprite.x, enemy.sprite.y);
    assert(!enemy.warning && enemy.statuses.active.has("stagger"), "interrupted");
    t.tick(2249);
    assert(enemy.sprite.velocity.every((v) => v === 0), "heavy stagger active");
    t.click(enemy.sprite.x, enemy.sprite.y);
    t.click(enemy.sprite.x, enemy.sprite.y);
    assert(enemy.health === 0 && enemy.statuses.active.size === 0 &&
      t.combat.encounter.defeated.size === 1, "defeat clears status once");
    t.handlers.shutdown();
  });
  document.getElementById("results").textContent = results.join("\n");
  fixture.remove();
})();
