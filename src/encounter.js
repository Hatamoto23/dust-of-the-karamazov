/* Encounter lifecycle and placement. Time is supplied by the scene clock. */
(function () {
  "use strict";

  const RULES = Object.freeze({ total: 10, intervalMs: 5000, retryMs: 500, clearance: 18, actorGap: 32 });
  // World coordinates, independent of the candidate spawn points below.
  const TRIGGER_ZONE = Object.freeze({ x: 850, y: 405, width: 90, height: 90 });
  const SPAWN_AREA = Object.freeze({ x: 980, y: 260, width: 720, height: 940 });

  function isInTriggerZone(position) {
    const z = TRIGGER_ZONE;
    return position.x >= z.x && position.x < z.x + z.width &&
      position.y >= z.y && position.y < z.y + z.height;
  }
  const SPAWN_POINTS = [
    [1050,480], [1250,530], [1450,680], [1150,660], [1550,850], [1000,520],
    [1360,370], [1540,440], [1640,610], [1300,790], [1080,880], [1480,1000],
    [1650,1050], [1220,1050], [1020,1020], [1410,1120], [1120,390], [1600,340]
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
      if (x < SPAWN_AREA.x || x >= SPAWN_AREA.x + SPAWN_AREA.width ||
        y < SPAWN_AREA.y || y >= SPAWN_AREA.y + SPAWN_AREA.height) return false;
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
    constructor() {
      this.spawned = 0;
      this.defeated = new Set();
      this.phase = "active";
      this.activated = false;
      this.nextSpawn = Infinity;
    }
    activate(now) {
      if (this.phase !== "active" || this.activated) return false;
      this.activated = true;
      this.nextSpawn = now + RULES.intervalMs;
      return true;
    }
    tick(now, spawn) {
      if (this.phase !== "active" || !this.activated || this.spawned >= RULES.total || now < this.nextSpawn) return;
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
      return true;
    }
    lose() {
      if (this.phase !== "active") return false;
      this.phase = "lost";
      this.nextSpawn = Infinity;
      return true;
    }
  }
  window.DustEncounter = { Encounter, RULES, TRIGGER_ZONE, SPAWN_AREA, isInTriggerZone, chooseSpawn };
})();
