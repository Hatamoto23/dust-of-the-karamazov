/* Timed ground pickups. Positions and collection are independent of rendering. */
(function () {
  "use strict";

  const RULES = Object.freeze({
    intervalMs: 10000, rounds: 12, radius: 15, minPlayerDistance: 140,
    preferredMaxDistance: 320, pickupGap: 40, maxOnGround: 6, retryMs: 500
  });

  class AmmoDrops {
    constructor(navigation, random = Math.random) {
      this.navigation = navigation;
      this.random = random;
      this.items = [];
      this.remaining = RULES.intervalMs;
      this.nextId = 1;
    }

    choosePosition(player) {
      this.navigation.setTarget(player);
      const preferred = [], fallback = [];
      for (let i = 0; i < this.navigation.nodes.length; i++) {
        const p = this.navigation.nodes[i];
        if (!p || this.navigation.distance[i] < 0 || !this.navigation.isFree(p.x, p.y, 12)) continue;
        const distance = Math.hypot(p.x - player.x, p.y - player.y);
        if (distance < RULES.minPlayerDistance ||
          this.items.some((item) => Math.hypot(p.x - item.x, p.y - item.y) < RULES.pickupGap)) continue;
        (distance <= RULES.preferredMaxDistance ? preferred : fallback).push(p);
      }
      const candidates = preferred.length ? preferred : fallback;
      if (!candidates.length) return null;
      return candidates[Math.min(candidates.length - 1, Math.floor(this.random() * candidates.length))];
    }

    update(delta, player) {
      if (!Number.isFinite(delta) || delta <= 0) return;
      this.remaining -= delta;
      if (this.remaining > 0) return;
      const point = this.choosePosition(player);
      if (!point) { this.remaining = RULES.retryMs; return; }
      // Recycle the oldest uncollected drop to keep long sessions bounded.
      if (this.items.length >= RULES.maxOnGround) this.items.shift();
      this.items.push({ id: this.nextId++, x: point.x, y: point.y });
      this.remaining = RULES.intervalMs;
    }

    collect(player, available) {
      if (!Number.isFinite(available) || available < 1) return 0;
      const i = this.items.findIndex((p) => Math.hypot(p.x - player.x, p.y - player.y) <= RULES.radius);
      if (i < 0) return 0;
      this.items.splice(i, 1);
      return Math.min(RULES.rounds, Math.floor(available));
    }

    clear() { this.items.length = 0; this.remaining = RULES.intervalMs; this.nextId = 1; }
  }

  window.DustPickups = { AmmoDrops, RULES };
})();
