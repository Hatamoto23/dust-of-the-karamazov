/* Classic script. All distances are map pixels and all durations are milliseconds. */
(function () {
  "use strict";

  const BALANCE = Object.freeze({
    capacity: 6, reserve: 24, reloadMs: 1200, shotRange: 340,
    shotDamage: 34, playerHealth: 100, outlawHealth: 100,
    outlawX: 700, outlawY: 430, patrolLeft: 680, patrolRight: 712,
    patrolSpeed: 26, attackRange: 225, attackIntervalMs: 1700,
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
    constructor(scene, player, obstacles, solids) {
      this.scene = scene;
      this.player = player;
      this.obstacles = obstacles;
      this.health = BALANCE.playerHealth;
      this.enemyHealth = BALANCE.outlawHealth;
      this.ammo = BALANCE.capacity;
      this.reserve = BALANCE.reserve;
      this.reloadEnd = 0;
      this.nextAttack = scene.time.now + BALANCE.attackIntervalMs;
      this.warning = null;
      this.patrolDirection = 1;
      this.gameOver = false;
      this.inField = false;
      this.effects = [];
      this.labels = [];
      this.notice = "";
      this.noticeUntil = 0;
      this.damageUntil = 0;
      this.lastFlash = "0";
      this.lastHud = "";
      this.aim = null;

      this.hud = {};
      for (const id of ["health-meter", "health-fill", "health-value", "ammo", "combat-message",
        "game-over", "retry", "damage-flash"]) this.hud[id] = document.getElementById(id);
      this.hud["game-over"].hidden = true;
      this.hud["damage-flash"].style.opacity = "0";
      this.enemy = scene.physics.add.sprite(BALANCE.outlawX, BALANCE.outlawY, "outlaw-left-0");
      this.enemy.body.setSize(12, 10);
      this.enemy.body.setOffset(6, 17);
      this.enemy.setCollideWorldBounds(true);
      scene.physics.add.collider(this.enemy, solids);
      scene.physics.add.collider(player, this.enemy);
      this.paint = scene.add.graphics().setDepth(10000);
      this.enemyPaint = scene.add.graphics().setDepth(9998);
      this.enemyLabel = scene.add.text(0, 0, "OUTLAW", {
        fontFamily: "Arial, sans-serif", fontSize: "9px", fontStyle: "bold",
        color: "#ffe6b4", stroke: "#382419", strokeThickness: 3
      }).setOrigin(0.5, 1).setDepth(9999);
      this.reloadKey = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R);
      const canvas = scene.game.canvas;
      this.enter = () => { this.inField = true; canvas.classList.add("aiming"); };
      this.leave = () => { this.inField = false; this.aim = null; canvas.classList.remove("aiming"); };
      this.move = (pointer) => {
        if (pointer.x >= 0 && pointer.y >= 0 && pointer.x < scene.scale.width && pointer.y < scene.scale.height) {
          this.enter();
        }
      };
      this.down = (pointer) => {
        if (pointer.button !== 0 || this.gameOver) return;
        this.enter();
        canvas.focus({ preventScroll: true });
        this.fire(pointer, scene.time.now);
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
        this.labels.length = 0;
      });
      this.refreshHud(scene.time.now);
    }

    notify(message, now, duration = 1000) {
      this.notice = message;
      this.noticeUntil = now + duration;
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
      return { x: x + dx * distance, y: y + dy * distance, hit };
    }

    effect(kind, data, now, duration) {
      if (this.effects.length >= 32) this.effects.shift();
      this.effects.push({ kind, ...data, start: now, end: now + duration });
    }

    floatingText(message, x, y, now) {
      if (this.labels.length >= 8) this.labels.shift().object.destroy();
      const object = this.scene.add.text(x, y, message, {
        fontFamily: "Arial, sans-serif", fontSize: "12px", fontStyle: "bold",
        color: "#ffe5a0", stroke: "#503020", strokeThickness: 3
      }).setOrigin(0.5).setDepth(9999);
      this.labels.push({ object, y, start: now, end: now + 650 });
    }

    fire(pointer, now) {
      if (this.reloadEnd) { this.notify("Reloading…", now); return; }
      if (this.ammo <= 0) { this.notify(this.reserve ? "Cylinder empty — press R" : "Out of ammunition", now); return; }
      const point = this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const dx = point.x - this.player.x, dy = point.y - this.player.y;
      const length = Math.hypot(dx, dy);
      if (length < 1) return;
      this.ammo--;
      const end = this.trace(this.player.x, this.player.y, dx / length, dy / length,
        BALANCE.shotRange, this.enemyHealth > 0 ? this.enemy : null);
      this.effect("shot", { x: this.player.x, y: this.player.y, ex: end.x, ey: end.y, enemy: false }, now, 120);
      if (end.hit) {
        this.enemyHealth = Math.max(0, this.enemyHealth - BALANCE.shotDamage);
        this.effect("hit", { x: end.x, y: end.y }, now, 260);
        this.floatingText("−" + BALANCE.shotDamage, this.enemy.x, this.enemy.y - 26, now);
        if (this.enemyHealth === 0) {
          this.warning = null;
          this.enemy.setVelocity(0, 0);
          this.enemy.setAngle(90).setAlpha(.72);
          this.enemy.body.enable = false;
          this.effect("fall", { x: this.enemy.x, y: this.enemy.y }, now, 650);
          this.notify("Outlaw defeated — restart to replay", now, 5000);
        } else {
          this.enemyHitUntil = now + 180;
          this.enemy.setTint(0xff7963);
          this.notify("Hit", now, 450);
        }
      } else if (this.ammo === 0) {
        this.notify(this.reserve ? "Cylinder empty — press R" : "Out of ammunition", now);
      }
      this.refreshHud(now);
    }

    reload(now) {
      if (this.reloadEnd || this.gameOver) return;
      if (this.ammo === BALANCE.capacity) { this.notify("Cylinder full", now); return; }
      if (!this.reserve) { this.notify("Out of ammunition", now); return; }
      this.reloadEnd = now + BALANCE.reloadMs;
      this.notify("Reloading…", now, BALANCE.reloadMs);
    }

    damage(amount, now) {
      if (this.gameOver) return;
      this.health = Math.max(0, this.health - amount);
      this.damageUntil = now + 240;
      this.notify("Hit! Find cover or move", now, 1000);
      if (this.health === 0) {
        this.gameOver = true;
        this.warning = null;
        this.reloadEnd = 0;
        this.player.setVelocity(0, 0);
        this.enemy.setVelocity(0, 0);
        this.scene.physics.world.pause();
        this.hud["game-over"].hidden = false;
        this.hud.retry.focus();
        this.leave();
      }
    }

    updateEnemy(now) {
      if (this.enemyHealth <= 0) return;
      if (this.enemyHitUntil && now >= this.enemyHitUntil) {
        this.enemy.clearTint();
        this.enemyHitUntil = 0;
      }
      const dx = this.player.x - this.enemy.x, dy = this.player.y - this.enemy.y;
      const distance = Math.hypot(dx, dy);
      const inRange = distance <= BALANCE.attackRange;
      if (this.warning && !inRange) this.warning = null;
      if (inRange) {
        this.enemy.setVelocity(0, 0);
        if (!this.warning && now >= this.nextAttack) {
          this.warning = { x: this.player.x, y: this.player.y, end: now + BALANCE.warningMs };
        }
        if (this.warning && now >= this.warning.end) {
          const ax = this.warning.x - this.enemy.x, ay = this.warning.y - this.enemy.y;
          const length = Math.hypot(ax, ay);
          if (length > 0) {
            const end = this.trace(this.enemy.x, this.enemy.y, ax / length, ay / length,
              Math.min(BALANCE.attackRange, length + BALANCE.targetRadius), this.player);
            this.effect("shot", { x: this.enemy.x, y: this.enemy.y, ex: end.x, ey: end.y, enemy: true }, now, 140);
            if (end.hit) this.damage(BALANCE.attackDamage, now);
          }
          this.warning = null;
          this.nextAttack = now + BALANCE.attackIntervalMs;
        }
      } else {
        if (this.enemy.x >= BALANCE.patrolRight || this.enemy.body.blocked.right) this.patrolDirection = -1;
        if (this.enemy.x <= BALANCE.patrolLeft || this.enemy.body.blocked.left) this.patrolDirection = 1;
        this.enemy.setVelocity(this.patrolDirection * BALANCE.patrolSpeed, 0);
      }
      const direction = inRange ? facingFor(dx, dy) : (this.patrolDirection > 0 ? "right" : "left");
      const texture = "outlaw-" + direction + "-" + (inRange ? 0 : Math.floor(now / 170) % 2);
      if (this.enemy.texture.key !== texture) this.enemy.setTexture(texture);
    }

    refreshHud(now) {
      const message = this.gameOver ? "Game over" : this.reloadEnd ? "Reloading…" :
        now < this.noticeUntil ? this.notice : this.enemyHealth <= 0 ? "Outlaw defeated" : "Ready";
      const key = [this.health, this.ammo, this.reserve, message].join("|");
      if (key === this.lastHud) return;
      this.lastHud = key;
      this.hud["health-meter"].setAttribute("aria-valuenow", String(this.health));
      this.hud["health-fill"].style.width = (100 * this.health / BALANCE.playerHealth) + "%";
      this.hud["health-value"].textContent = this.health + " / " + BALANCE.playerHealth;
      this.hud.ammo.textContent = this.ammo + " / " + this.reserve;
      this.hud["combat-message"].textContent = message;
    }

    draw(now) {
      const g = this.paint;
      g.clear();
      this.enemyPaint.clear();
      if (this.enemyHealth > 0) {
        const x = this.enemy.x, y = this.enemy.y - 22;
        this.enemyPaint.fillStyle(0x382419, 1).fillRect(x - 20, y - 5, 40, 5);
        this.enemyPaint.fillStyle(0xd67a56, 1).fillRect(x - 19, y - 4, 38 * this.enemyHealth / BALANCE.outlawHealth, 3);
        this.enemyLabel.setPosition(x, y - 7).setVisible(true);
        if (this.warning) {
          const p = this.warning;
          g.lineStyle(2, 0xffb34d, .7).beginPath().moveTo(this.enemy.x, this.enemy.y).lineTo(p.x, p.y).strokePath();
          g.lineStyle(2, 0xffb34d, .9).strokeCircle(p.x, p.y, 13);
        }
      } else {
        this.enemyLabel.setVisible(false);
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
      this.labels = this.labels.filter((label) => {
        if (now >= label.end) { label.object.destroy(); return false; }
        label.object.setY(label.y - (now - label.start) * .025);
        return true;
      });
      if (this.inField && !this.gameOver && this.aim) {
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

    update(now) {
      if (!this.gameOver) {
        if (Phaser.Input.Keyboard.JustDown(this.reloadKey)) this.reload(now);
        if (this.reloadEnd && now >= this.reloadEnd) {
          const amount = Math.min(BALANCE.capacity - this.ammo, this.reserve);
          this.ammo += amount;
          this.reserve -= amount;
          this.reloadEnd = 0;
          this.notify("Reloaded", now, 600);
        }
        this.updateEnemy(now);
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
