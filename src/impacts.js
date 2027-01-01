/* Abstract gameplay outcomes and timed enemy modifiers. No scene dependencies. */
(function () {
  "use strict";

  const LIMITS = Object.freeze({ maxDamageMultiplier: 4, maxDurationMs: 10000, minSpeed: 0.25, maxDelay: 3 });
  const defaults = {
    damageMultiplier: 1, effect: "none", durationMs: 0, speedMultiplier: 1, delayMultiplier: 1, emphasis: "normal"
  };
  function outcome(fields) { return Object.freeze(Object.assign({}, defaults, fields)); }

  // Weights are relative. With these defaults they also read as percentages.
  const IMPACT_CONFIG = Object.freeze([
    outcome({ id: "normal", name: "Normal Hit", weight: 65, message: "NORMAL HIT" }),
    outcome({ id: "critical", name: "Critical Hit", weight: 5, damageMultiplier: 1.75,
      message: "CRITICAL HIT!", emphasis: "critical" }),
    outcome({ id: "heavy", name: "Heavy Hit", weight: 8, damageMultiplier: 1.35, effect: "stagger",
      durationMs: 550, message: "HEAVY HIT", emphasis: "critical" }),
    outcome({ id: "stagger", name: "Stagger", weight: 8, effect: "stagger",
      durationMs: 450, message: "ENEMY STAGGERED" }),
    outcome({ id: "slow", name: "Slowed", weight: 8, effect: "slow",
      durationMs: 2000, speedMultiplier: 0.6, message: "ENEMY SLOWED" }),
    outcome({ id: "disrupted", name: "Accuracy Disrupted", weight: 6, effect: "disrupted",
      durationMs: 2200, delayMultiplier: 1.6, message: "ENEMY AIM DISRUPTED" })
  ]);

  function buildDistribution(config) {
    if (!Array.isArray(config) || !config.length) throw new Error("Impact configuration is empty");
    const ids = new Set();
    let total = 0;
    for (const item of config) {
      if (!item || typeof item.id !== "string" || !item.id || ids.has(item.id) ||
        typeof item.name !== "string" || !item.name || typeof item.message !== "string" || !item.message ||
        !["none", "stagger", "slow", "disrupted"].includes(item.effect) ||
        !["normal", "critical"].includes(item.emphasis) ||
        !Number.isFinite(item.weight) || item.weight < 0 ||
        !Number.isFinite(item.damageMultiplier) || item.damageMultiplier < 1 || item.damageMultiplier > LIMITS.maxDamageMultiplier ||
        !Number.isFinite(item.durationMs) || item.durationMs < 0 || item.durationMs > LIMITS.maxDurationMs ||
        (item.effect !== "none" && item.durationMs <= 0) ||
        !Number.isFinite(item.speedMultiplier) || item.speedMultiplier < LIMITS.minSpeed || item.speedMultiplier > 1 ||
        !Number.isFinite(item.delayMultiplier) || item.delayMultiplier < 1 || item.delayMultiplier > LIMITS.maxDelay) {
        throw new Error("Invalid impact configuration: " + (item && item.id || "unknown"));
      }
      ids.add(item.id);
      total += item.weight;
    }
    if (!Number.isFinite(total) || total <= 0) throw new Error("Impact weights must have a positive finite total");
    let upper = 0;
    return config.filter((item) => item.weight > 0).map(function (item) {
      const probability = item.weight / total;
      upper += probability;
      return { item, probability, upper };
    });
  }

  let distribution;
  try {
    distribution = buildDistribution(IMPACT_CONFIG);
  } catch (error) {
    console.error("Impact configuration error; using normal hits only.", error);
    distribution = buildDistribution([outcome({ id: "normal", name: "Normal Hit", weight: 1, message: "NORMAL HIT" })]);
  }

  function selectImpact(random = Math.random, entries = distribution) {
    const roll = random();
    if (!Number.isFinite(roll) || roll < 0 || roll >= 1) throw new RangeError("Impact roll must be in [0, 1)");
    for (const entry of entries) if (roll < entry.upper) return entry.item;
    return entries[entries.length - 1].item; // Floating-point rounding at the upper boundary.
  }

  class StatusEffects {
    constructor() { this.active = new Map(); }
    apply(impact, now) {
      if (impact.effect === "none" || !Number.isFinite(now)) return false;
      const previous = this.active.get(impact.effect);
      const current = previous && previous.end > now ? previous : null;
      this.active.set(impact.effect, {
        end: Math.max(current ? current.end : now, now + impact.durationMs),
        speed: Math.min(current ? current.speed : 1, impact.speedMultiplier),
        delay: Math.max(current ? current.delay : 1, impact.delayMultiplier)
      });
      return true;
    }
    modifiers(now) {
      let speed = 1, delay = 1, staggered = false;
      for (const [type, status] of this.active) {
        if (now >= status.end) { this.active.delete(type); continue; }
        if (type === "slow") speed = Math.min(speed, status.speed);
        if (type === "disrupted") delay = Math.max(delay, status.delay);
        if (type === "stagger") staggered = true;
      }
      return { speed, delay, staggered };
    }
    clear() { this.active.clear(); }
  }

  window.DustImpacts = { IMPACT_CONFIG, LIMITS, buildDistribution, selectImpact, StatusEffects, distribution };
})();
