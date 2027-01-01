/* Classic script. All distances are map pixels and all durations are milliseconds. */
(function () {
  "use strict";

  const BALANCE = Object.freeze({
    capacity: 6, reserve: 24, reserveCapacity: 24, reloadMs: 1200, shotRange: 340,
    shotDamage: 34, playerHealth: 100, outlawHealth: 100,
    huntSpeed: 72, huntStopDistance: 72, attackRange: 225, attackIntervalMs: 1700,
    warningMs: 400, attackDamage: 20, targetRadius: 12
  });

  // Return distance along a unit ray, or Infinity when the shape is missed.
  function rayRect(x, y, dx, dy, rect, limit) {
    let near = 0, far = limit;
    const axes = [[x, dx, rect.x, rect.x + rect.width],
      [y, dy, rect.y, rect.y + rect.height]];
    for (const [origin, direction, min, max] of axes) {
      if (Math.abs(direction) < 1e-8) {
        if (origin < min || origin > max) return Infinity;
      } else {
        const a = (min - origin) / direction;
        const b = (max - origin) / direction;
        near = Math.max(near, Math.min(a, b));
        far = Math.min(far, Math.max(a, b));
        if (near > far) return Infinity;
      }
    }
    return near <= limit ? near : Infinity;
  }

  function rayCircle(x, y, dx, dy, cx, cy, radius, limit) {
    const ox = x - cx, oy = y - cy;
    const c = ox * ox + oy * oy - radius * radius;
    if (c <= 0) return 0;
    const b = ox * dx + oy * dy;
    const discriminant = b * b - c;
    if (discriminant < 0) return Infinity;
    const distance = -b - Math.sqrt(discriminant);
    return distance >= 0 && distance <= limit ? distance : Infinity;
  }

  function facingFor(dx, dy) {
    return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
  }

  class Combat {
    constructor(scene, player, obstacles, solids, bounds = { width: 1280, height: 800 }, impactRandom = Math.random, walkObstacles = obstacles) {
      this.scene = scene;
      this.player = player;
      this.obstacles = obstacles;
      this.walkObstacles = walkObstacles;
      this.health = BALANCE.playerHealth;
      this.encounter = new window.DustEncounter.Encounter();
      this.outlaws = [];
      this.solids = solids;
      this.bounds = bounds;
      this.navigation = new window.DustNavigation.Navigation(bounds, walkObstacles);
      this.ammoDrops = new window.DustPickups.AmmoDrops(this.navigation);
      this.lastUpdate = scene.sessionTime ?? scene.time.now;
      this.ammo = BALANCE.capacity;
      this.reserve = BALANCE.reserve;
      this.reloadEnd = 0;
      this.inField = false;
      this.effects = [];
      this.notice = "";
      this.noticeUntil = 0;
      this.damageUntil = 0;
      this.lastFlash = "0";
      this.lastHud = "";
      this.aim = null;
      this.impactRandom = impactRandom;
      this.onNoise = null;
      this.onMissionDefeat = null;
      this.impactUntil = 0;
      this.impactElement = document.getElementById("impact-notice");
      this.clearImpactNotice();

      this.hud = {};
      for (const id of ["health-meter", "health-fill", "health-value", "ammo", "combat-message",
        "game-over", "retry", "damage-flash", "outlaw-count"]) this.hud[id] = document.getElementById(id);
      this.hud["game-over"].hidden = true;
      this.hud["damage-flash"].style.opacity = "0";
      this.paint = scene.add.graphics().setDepth(10000);
      this.enemyPaint = scene.add.graphics().setDepth(9998);
      this.reloadKey = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R);
      const canvas = scene.game.canvas;
      this.enter = () => {
        if (scene.canPlay && !scene.canPlay()) return;
        this.inField = true; canvas.classList.add("aiming");
      };
      this.leave = () => { this.inField = false; this.aim = null; canvas.classList.remove("aiming"); };
      this.move = (pointer) => {
        if (pointer.x >= 0 && pointer.y >= 0 && pointer.x < scene.scale.width && pointer.y < scene.scale.height) {
          this.enter();
        }
      };
      this.down = (pointer) => {
        if (pointer.button !== 0 || this.ended || (scene.canPlay && !scene.canPlay())) return;
        this.enter();
        canvas.focus({ preventScroll: true });
        this.fire(pointer, scene.sessionTime ?? scene.time.now);
      };
      canvas.addEventListener("pointerenter", this.enter);
      canvas.addEventListener("pointerleave", this.leave);
      scene.input.on("pointermove", this.move);
      scene.input.on("pointerdown", this.down);
      scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        canvas.removeEventListener("pointerenter", this.enter);
        canvas.removeEventListener("pointerleave", this.leave);
        canvas.classList.remove("aiming");
        scene.input.off("pointermove", this.move);
        scene.input.off("pointerdown", this.down);
        this.effects.length = 0;
        this.ammoDrops.clear();
        this.clearImpactNotice();
        for (const outlaw of this.outlaws) outlaw.statuses.clear();
        this.outlaws.length = 0;
      });
      this.refreshHud(scene.sessionTime ?? scene.time.now);
    }

    get gameOver() { return this.encounter.phase === "lost"; }
    get ended() { return this.encounter.phase !== "active"; }

    spawn(id) {
      const point = window.DustEncounter.chooseSpawn(this.bounds, this.walkObstacles, this.outlaws,
        this.player, id === 1);
      if (!point) return false;
      this.createOutlaw(id, point.x, point.y, this.scene.sessionTime ?? this.scene.time.now);
      return true;
    }

    createOutlaw(id, x, y, now) {
      const sprite = this.scene.physics.add.sprite(x, y, "outlaw-left-0");
      sprite.body.setSize(12, 10);
      sprite.body.setOffset(6, 17);
      sprite.setCollideWorldBounds(true);
      const colliders = [this.scene.physics.add.collider(sprite, this.solids),
        this.scene.physics.add.collider(this.player, sprite)];
      for (const other of this.outlaws) {
        if (other.health > 0) colliders.push(this.scene.physics.add.collider(sprite, other.sprite));
      }
      const label = this.scene.add.text(0, 0, "OUTLAW", {
        fontFamily: "Arial, sans-serif", fontSize: "9px", fontStyle: "bold",
        color: "#ffe6b4", stroke: "#382419", strokeThickness: 3
      }).setOrigin(0.5, 1).setDepth(9999);
      const outlaw = {
        id, sprite, label, target: this.player, health: BALANCE.outlawHealth, warning: null,
        nextAttack: now + BALANCE.attackIntervalMs,
        direction: typeof id === "number" ? id % 4 : 0, hitUntil: 0, colliders,
        statuses: new window.DustImpacts.StatusEffects()
      };
      this.outlaws.push(outlaw);
      return outlaw;
    }

    // Choose all positions before creating anything, so a blocked site cannot
    // leave a partial mission encounter behind.
    spawnMission(ids, center, occupied = []) {
      if (this.ended || !ids.length || ids.some((id) => this.outlaws.some((o) => o.id === id))) return false;
      const actors = [this.player, ...occupied, ...this.outlaws.map((o) => o.sprite)];
      const points = [];
      for (const radius of [130, 165, 190]) {
        for (let i = 0; i < 16 && points.length < ids.length; i++) {
          const angle = i * Math.PI / 8 + radius / 100;
          const p = { x: Math.round(center.x + Math.cos(angle) * radius),
            y: Math.round(center.y + Math.sin(angle) * radius) };
          if (!this.navigation.isFree(p.x, p.y + 7, 18) ||
            [...actors, ...points].some((a) => Math.hypot(a.x - p.x, a.y - p.y) < 48) ||
            !this.navigation.route(this.player, p).length) continue;
          points.push(p);
        }
      }
      if (points.length !== ids.length) return false;
      const now = this.scene.sessionTime ?? this.scene.time.now;
      ids.forEach((id, i) => this.createOutlaw(id, points[i].x, points[i].y, now));
      return true;
    }

    removeMission(ids) {
      const removed = this.outlaws.filter((o) => ids.includes(o.id));
      for (const o of removed) {
        for (const collider of o.colliders) if (collider && collider.destroy) collider.destroy();
        o.sprite.destroy(); o.label.destroy();
      }
      this.outlaws = this.outlaws.filter((o) => !ids.includes(o.id));
    }

    disableOutlaw(outlaw) {
      outlaw.statuses.clear();
      outlaw.warning = null;
      outlaw.sprite.setVelocity(0, 0);
      outlaw.sprite.setAngle(90).setAlpha(.72);
      outlaw.sprite.body.enable = false;
      outlaw.label.setVisible(false);
    }

    snapshot(now) {
      const remaining = (time) => Math.max(0, time - now);
      const e = this.encounter;
      const snapshotOutlaw = (o) => ({
        id: o.id, x: o.sprite.x, y: o.sprite.y, health: o.health, direction: o.direction,
        nextAttackRemaining: remaining(o.nextAttack),
        warning: o.warning ? { x: o.warning.x, y: o.warning.y, remaining: remaining(o.warning.end) } : null,
        statuses: [...o.statuses.active].filter(([, v]) => v.end > now).map(([type, v]) =>
          ({ type, remaining: remaining(v.end), speed: v.speed, delay: v.delay }))
      });
      return {
        health: this.health, ammo: this.ammo, reserve: this.reserve, reloadRemaining: this.reloadEnd ? remaining(this.reloadEnd) : 0,
        encounter: { activated: e.activated, spawned: e.spawned, defeated: [...e.defeated],
          spawnRemaining: Number.isFinite(e.nextSpawn) ? remaining(e.nextSpawn) : null },
        outlaws: this.outlaws.filter((o) => typeof o.id === "number").map(snapshotOutlaw),
        missionOutlaws: this.outlaws.filter((o) => typeof o.id === "string").map(snapshotOutlaw),
        pickups: { remaining: Math.max(0, this.ammoDrops.remaining), nextId: this.ammoDrops.nextId,
          items: this.ammoDrops.items.map((p) => ({ id: p.id, x: p.x, y: p.y })) }
      };
    }

    // Called on a freshly initialized scene after the entire save has been validated.
    restore(data, now) {
      this.health = data.health; this.ammo = data.ammo; this.reserve = data.reserve;
      this.reloadEnd = data.reloadRemaining ? now + data.reloadRemaining : 0;
      const e = this.encounter, saved = data.encounter;
      e.activated = saved.activated; e.spawned = saved.spawned; e.defeated = new Set(saved.defeated);
      e.nextSpawn = saved.spawnRemaining === null ? Infinity : now + saved.spawnRemaining;
      for (const item of [...data.outlaws, ...(data.missionOutlaws || [])]) {
        const o = this.createOutlaw(item.id, item.x, item.y, now);
        o.health = item.health; o.direction = item.direction; o.nextAttack = now + item.nextAttackRemaining;
        if (!o.health) { this.disableOutlaw(o); continue; }
        o.warning = item.warning ? { x: item.warning.x, y: item.warning.y, end: now + item.warning.remaining } : null;
        for (const v of item.statuses) {
          o.statuses.active.set(v.type, { end: now + v.remaining, speed: v.speed, delay: v.delay });
        }
      }
      this.ammoDrops.remaining = data.pickups.remaining; this.ammoDrops.nextId = data.pickups.nextId;
      this.ammoDrops.items = data.pickups.items.map((p) => ({ id: p.id, x: p.x, y: p.y }));
      this.lastUpdate = now;
      this.refreshHud(now);
    }

    finish() {
      for (const outlaw of this.outlaws) {
        outlaw.warning = null;
        outlaw.statuses.clear();
        outlaw.sprite.setVelocity(0, 0);
      }
      this.player.setVelocity(0, 0);
      this.scene.physics.world.pause();
      this.reloadEnd = 0;
      this.ammoDrops.clear();
      this.leave();
      this.hud["game-over"].hidden = false;
      this.hud.retry.focus();
    }

    notify(message, now, duration = 1000) {
      this.notice = message;
      this.noticeUntil = now + duration;
    }

    showImpact(message, emphasis, now) {
      this.impactElement.className = "impact-notice" + (emphasis === "critical" ? " critical" : "");
      this.impactElement.textContent = message;
      this.impactElement.style.opacity = "1";
      this.impactElement.hidden = false;
      this.impactUntil = now + 1750;
    }

    clearImpactNotice() {
      this.impactUntil = 0;
      this.impactElement.hidden = true;
      this.impactElement.textContent = "";
      this.impactElement.style.opacity = "0";
    }

    updateImpactNotice(now) {
      if (!this.impactUntil) return;
      if (now >= this.impactUntil) { this.clearImpactNotice(); return; }
      this.impactElement.style.opacity = String(Math.min(1, (this.impactUntil - now) / 350));
    }

    // Called only for the single living target selected by the existing hit trace.
    resolveConfirmedHit(target, point, now) {
      if (this.ended || !target || target.health <= 0) return;
      const impact = window.DustImpacts.selectImpact(this.impactRandom);
      const damage = Math.max(0, Math.min(target.health, Math.round(BALANCE.shotDamage * impact.damageMultiplier)));
      const killed = this.applyOutlawDamage(target, damage, now);
      if (!killed && impact.effect !== "none") {
        target.statuses.apply(impact, now);
        if (impact.effect === "stagger") {
          target.warning = null;
          target.sprite.setVelocity(0, 0);
          target.nextAttack = Math.max(target.nextAttack, now + impact.durationMs);
        }
      }
      this.effect("hit", { x: point.x, y: point.y }, now, 260);
      const message = killed && impact.effect !== "none" && impact.damageMultiplier === 1
        ? "HIT · DEFEATED" : impact.message + (killed ? " · DEFEATED" : "");
      this.showImpact(message, impact.emphasis, now);
    }

    // All player-caused damage and defeat bookkeeping pass through this method.
    applyOutlawDamage(target, amount, now) {
      if (this.ended || !target || target.health <= 0 || !Number.isFinite(amount) || amount < 0) return false;
      target.health = Math.max(0, target.health - Math.min(target.health, amount));
      if (target.health > 0) {
        target.hitUntil = now + 180;
        target.sprite.setTint(0xff7963);
        return false;
      }
      this.disableOutlaw(target);
      this.effect("fall", { x: target.sprite.x, y: target.sprite.y }, now, 650);
      if (typeof target.id === "number") this.encounter.recordDefeat(target.id);
      else if (this.onMissionDefeat) this.onMissionDefeat(target.id);
      return true;
    }

    // Find the first target or solid along the shot. Each shot resolves once.
    trace(x, y, dx, dy, range, target) {
      let distance = range, hit = false;
      for (const obstacle of this.obstacles) {
        distance = Math.min(distance, rayRect(x, y, dx, dy, obstacle, range));
      }
      if (target) {
        const d = rayCircle(x, y, dx, dy, target.x, target.y, BALANCE.targetRadius, range);
        if (d < distance) { distance = d; hit = true; }
      }
      return { x: x + dx * distance, y: y + dy * distance, hit, distance };
    }

    effect(kind, data, now, duration) {
      if (kind === "shot" && this.onNoise) this.onNoise({ x: data.x, y: data.y }, now);
      if (this.effects.length >= 32) this.effects.shift();
      this.effects.push({ kind, ...data, start: now, end: now + duration });
    }

    fire(pointer, now) {
      if (this.ended) return;
      if (this.reloadEnd) { this.notify("Reloading…", now); return; }
      if (this.ammo <= 0) { this.notify(this.reserve ? "Cylinder empty — press R" : "Out of ammunition", now); return; }
      const point = this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const dx = point.x - this.player.x, dy = point.y - this.player.y;
      const length = Math.hypot(dx, dy);
      if (length < 1) return;
      this.ammo--;
      let end = this.trace(this.player.x, this.player.y, dx / length, dy / length, BALANCE.shotRange, null);
      let target = null;
      for (const outlaw of this.outlaws) {
        if (outlaw.health <= 0) continue;
        const candidate = this.trace(this.player.x, this.player.y, dx / length, dy / length, BALANCE.shotRange, outlaw.sprite);
        if (candidate.hit && (!target || candidate.distance < end.distance)) {
          target = outlaw;
          end = candidate;
        }
      }
      this.effect("shot", { x: this.player.x, y: this.player.y, ex: end.x, ey: end.y, enemy: false }, now, 120);
      if (target) {
        this.resolveConfirmedHit(target, end, now);
      } else if (this.ammo === 0) {
        this.notify(this.reserve ? "Cylinder empty — press R" : "Out of ammunition", now);
      }
      this.refreshHud(now);
    }

    reload(now) {
      if (this.reloadEnd || this.ended) return;
      if (this.ammo === BALANCE.capacity) { this.notify("Cylinder full", now); return; }
      if (!this.reserve) { this.notify("Out of ammunition", now); return; }
      this.reloadEnd = now + BALANCE.reloadMs;
      this.notify("Reloading…", now, BALANCE.reloadMs);
    }

    damage(amount, now) {
      if (this.ended) return;
      this.health = Math.max(0, this.health - amount);
      this.damageUntil = now + 240;
      this.notify("Hit! Find cover or move", now, 1000);
      if (this.health === 0) {
        if (this.encounter.lose()) this.finish();
      }
    }

    pursue(outlaw, speedMultiplier = 1) {
      const sprite = outlaw.sprite, target = outlaw.target;
      const distance = Math.hypot(target.x - sprite.x, target.y - sprite.y);
      if (distance <= BALANCE.huntStopDistance && this.navigation.clearSegment(sprite, target)) {
        sprite.setVelocity(0, 0);
        return;
      }
      const point = this.navigation.waypoint(sprite, target);
      if (!point) { sprite.setVelocity(0, 0); return; }
      const dx = point.x - sprite.x, dy = point.y - sprite.y, length = Math.hypot(dx, dy);
      if (length < 1) { sprite.setVelocity(0, 0); return; }
      const speed = BALANCE.huntSpeed * speedMultiplier;
      sprite.setVelocity(dx / length * speed, dy / length * speed);
      outlaw.direction = ["right", "down", "left", "up"].indexOf(facingFor(dx, dy));
    }

    updateEnemy(outlaw, now) {
      if (outlaw.health <= 0) return;
      const enemy = outlaw.sprite;
      if (outlaw.hitUntil && now >= outlaw.hitUntil) {
        enemy.clearTint();
        outlaw.hitUntil = 0;
      }
      const modifiers = outlaw.statuses.modifiers(now);
      if (modifiers.staggered) {
        outlaw.warning = null;
        enemy.setVelocity(0, 0);
        return;
      }
      this.pursue(outlaw, modifiers.speed);
      const dx = this.player.x - enemy.x, dy = this.player.y - enemy.y;
      const distance = Math.hypot(dx, dy);
      const inRange = distance <= BALANCE.attackRange;
      if (outlaw.warning && !inRange) outlaw.warning = null;
      if (inRange) {
        if (!outlaw.warning && now >= outlaw.nextAttack) {
          outlaw.warning = { x: this.player.x, y: this.player.y, end: now + BALANCE.warningMs * modifiers.delay };
        }
        if (outlaw.warning && now >= outlaw.warning.end) {
          const ax = outlaw.warning.x - enemy.x, ay = outlaw.warning.y - enemy.y;
          const length = Math.hypot(ax, ay);
          if (length > 0) {
            const end = this.trace(enemy.x, enemy.y, ax / length, ay / length,
              Math.min(BALANCE.attackRange, length + BALANCE.targetRadius), this.player);
            this.effect("shot", { x: enemy.x, y: enemy.y, ex: end.x, ey: end.y, enemy: true }, now, 140);
            if (end.hit) this.damage(BALANCE.attackDamage, now);
          }
          outlaw.warning = null;
          outlaw.nextAttack = now + BALANCE.attackIntervalMs;
        }
      }
      const direction = inRange ? facingFor(dx, dy) : ["right", "down", "left", "up"][outlaw.direction];
      const texture = "outlaw-" + direction + "-" + Math.floor(now / 170) % 2;
      if (enemy.texture.key !== texture) enemy.setTexture(texture);
      enemy.setDepth(Math.round(enemy.y + 12));
    }

    refreshHud(now) {
      const message = this.gameOver ? "Game over" : this.reloadEnd ? "Reloading…" :
        now < this.noticeUntil ? this.notice : !this.encounter.activated ? "Enter the marked territory" :
        this.encounter.spawned < window.DustEncounter.RULES.total && this.encounter.defeated.size === this.encounter.spawned
          ? "Waiting for next outlaw…" : "Ready";
      const key = [this.health, this.ammo, this.reserve, this.encounter.spawned, this.encounter.defeated.size, message].join("|");
      if (key === this.lastHud) return;
      this.lastHud = key;
      this.hud["health-meter"].setAttribute("aria-valuenow", String(this.health));
      this.hud["health-fill"].style.width = (100 * this.health / BALANCE.playerHealth) + "%";
      this.hud["health-value"].textContent = this.health + " / " + BALANCE.playerHealth;
      this.hud.ammo.textContent = this.ammo + " / " + this.reserve;
      this.hud["outlaw-count"].textContent = this.encounter.defeated.size + " / " + window.DustEncounter.RULES.total +
        " defeated · " + this.encounter.spawned + " spawned";
      this.hud["combat-message"].textContent = message;
    }

    draw(now) {
      const g = this.paint;
      g.clear();
      this.enemyPaint.clear();
      for (const outlaw of this.outlaws) {
        if (outlaw.health <= 0) { outlaw.label.setVisible(false); continue; }
        const x = outlaw.sprite.x, y = outlaw.sprite.y - 22;
        this.enemyPaint.fillStyle(0x382419, 1).fillRect(x - 20, y - 5, 40, 5);
        this.enemyPaint.fillStyle(0xd67a56, 1).fillRect(x - 19, y - 4, 38 * outlaw.health / BALANCE.outlawHealth, 3);
        outlaw.label.setPosition(x, y - 7).setVisible(true);
        if (outlaw.warning) {
          const p = outlaw.warning;
          g.lineStyle(2, 0xffb34d, .7).beginPath().moveTo(x, y + 22).lineTo(p.x, p.y).strokePath();
          g.lineStyle(2, 0xffb34d, .9).strokeCircle(p.x, p.y, 13);
        }
      }
      this.effects = this.effects.filter((effect) => {
        if (now >= effect.end) return false;
        const alpha = 1 - (now - effect.start) / (effect.end - effect.start);
        if (effect.kind === "shot") {
          g.lineStyle(4, effect.enemy ? 0xff7946 : 0xffbc53, alpha * .65)
            .beginPath().moveTo(effect.x, effect.y).lineTo(effect.ex, effect.ey).strokePath();
          g.lineStyle(1.5, 0xffe6a3, alpha).beginPath().moveTo(effect.x, effect.y).lineTo(effect.ex, effect.ey).strokePath();
          g.fillStyle(0xffdd85, alpha).fillCircle(effect.x, effect.y, 7 * alpha);
        } else {
          g.lineStyle(2, effect.kind === "fall" ? 0xe9bb75 : 0xffe29a, alpha)
            .strokeCircle(effect.x, effect.y, 3 + (1 - alpha) * (effect.kind === "fall" ? 25 : 12));
        }
        return true;
      });
      if (this.inField && !this.ended && this.aim) {
        const { x, y } = this.aim;
        const z = this.scene.cameras.main.zoom;
        g.lineStyle(3 / z, 0x39251a, .9).strokeCircle(x, y, 8 / z);
        g.lineStyle(1.4 / z, 0xffe0a1, 1).strokeCircle(x, y, 8 / z);
        g.lineStyle(2 / z, 0xffe0a1, 1);
        for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
          g.lineBetween(x + dx * 5 / z, y + dy * 5 / z, x + dx * 13 / z, y + dy * 13 / z);
        }
        if (this.reloadEnd) {
          const progress = 1 - (this.reloadEnd - now) / BALANCE.reloadMs;
          g.lineStyle(2 / z, 0x88c8b3, 1).beginPath()
            .arc(x, y, 16 / z, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress).strokePath();
        }
      }
      const flash = String(Math.max(0, (this.damageUntil - now) / 240) * .45);
      if (flash !== this.lastFlash) {
        this.hud["damage-flash"].style.opacity = flash;
        this.lastFlash = flash;
      }
    }

    update(now, delta, allowTerritory = true) {
      const elapsed = Number.isFinite(delta) ? delta : Math.max(0, now - this.lastUpdate);
      this.lastUpdate = now;
      this.updateImpactNotice(now);
      if (!this.ended) {
        if (allowTerritory) {
          if (!this.encounter.activated && window.DustEncounter.isInTriggerZone(this.player) && this.encounter.activate(now)) {
            this.notify("Outlaws approaching!", now, 2400);
          }
          this.encounter.tick(now, (id) => this.spawn(id));
        }
        if (!this.scene.physics.world.isPaused) {
          this.ammoDrops.update(elapsed, this.player);
          const collected = this.ammoDrops.collect(this.player, BALANCE.reserveCapacity - this.reserve);
          if (collected) {
            this.reserve += collected;
            this.notify("+" + collected + " Ammo", now, 1500);
          }
        }
        if (this.outlaws.length) this.navigation.setTarget(this.player);
        if (Phaser.Input.Keyboard.JustDown(this.reloadKey)) this.reload(now);
        if (this.reloadEnd && now >= this.reloadEnd) {
          const amount = Math.min(BALANCE.capacity - this.ammo, this.reserve);
          this.ammo += amount;
          this.reserve -= amount;
          this.reloadEnd = 0;
          this.notify("Reloaded", now, 600);
        }
        for (const outlaw of this.outlaws) {
          if (this.ended) break;
          this.updateEnemy(outlaw, now);
        }
        if (this.inField) {
          const pointer = this.scene.input.activePointer;
          this.aim = this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
        }
      }
      this.draw(now);
      this.refreshHud(now);
    }
  }

  window.DustCombat = { Combat, BALANCE, rayRect, rayCircle, facingFor };
})();
