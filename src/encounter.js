/* Encounter lifecycle and placement. Time is supplied by the scene clock. */
(function () {
  "use strict";

  const RULES = Object.freeze({ total: 5, intervalMs: 10000, retryMs: 500, clearance: 18, actorGap: 32 });
  const SPAWN_POINTS = [
    [700,430], [250,260], [570,600], [1030,430], [1120,610], [180,570],
    [620,160], [970,170], [440,480], [760,550], [1140,240], [240,700],
    [80,400], [850,710], [360,140], [1200,460], [590,510], [780,180]
  ];

  function chooseSpawn(bounds, obstacles, actors, player, first) {
    const candidates = SPAWN_POINTS.slice();
    if (!first) {
      for (let i = 0; i < 16; i++) {
        const angle = i * Math.PI / 8;
        const radius = i % 2 ? 280 : 240;
        candidates.push([Math.round(player.x + Math.cos(angle) * radius), Math.round(player.y + Math.sin(angle) * radius)]);
      }
    }
    const points = candidates.filter(function (p) {
      const x = p[0], y = p[1], r = RULES.clearance;
      if (x < r || y < r || x > bounds.width - r || y > bounds.height - r) return false;
      if (Math.hypot(x - player.x, y - player.y) < RULES.actorGap) return false;
      if (actors.some(function (a) { return Math.hypot(x - a.sprite.x, y - a.sprite.y) < RULES.actorGap; })) return false;
      return !obstacles.some(function (o) {
        return x + r > o.x && x - r < o.x + o.width && y + r > o.y && y - r < o.y + o.height;
      });
    });
    if (!first) {
      // Prefer a moderate distance from the player, with stable tie ordering.
      points.sort(function (a, b) {
        const score = function (p) { return Math.abs(Math.hypot(p[0] - player.x, p[1] - player.y) - 250); };
        return score(a) - score(b);
      });
    }
    return points.length ? { x: points[0][0], y: points[0][1] } : null;
  }

  class Encounter {
    constructor(now = 0) {
      this.spawned = 0;
      this.defeated = new Set();
      this.phase = "active";
      this.nextSpawn = now;
    }
    tick(now, spawn) {
      if (this.phase !== "active" || this.spawned >= RULES.total || now < this.nextSpawn) return;
      if (!spawn(this.spawned + 1)) {
        this.nextSpawn = now + RULES.retryMs;
        return;
      }
      this.spawned++;
      this.nextSpawn = this.spawned === RULES.total ? Infinity : now + RULES.intervalMs;
    }
    recordDefeat(id) {
      if (this.phase !== "active" || !Number.isInteger(id) || id < 1 || id > this.spawned || this.defeated.has(id)) return false;
      this.defeated.add(id);
      if (this.spawned === RULES.total && this.defeated.size === RULES.total) {
        this.phase = "won";
        this.nextSpawn = Infinity;
        return true;
      }
      return false;
    }
    lose() {
      if (this.phase !== "active") return false;
      this.phase = "lost";
      this.nextSpawn = Infinity;
      return true;
    }
  }
  window.DustEncounter = { Encounter, RULES, chooseSpawn };
})();
