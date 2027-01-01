/* Manual saves use independent storage keys. Runtime objects never enter the schema. */
(function () {
  "use strict";
  const VERSION = 3;
  const SLOT_COUNT = 3;
  const PREFIX = "dust-of-the-karamazovs.save.v1.";
  const FACINGS = ["south", "south-east", "east", "north-east", "north", "north-west", "west", "south-west"];
  const EFFECTS = ["stagger", "slow", "disrupted"];
  const slotName = (slot) => "Save Slot " + (slot + 1);
  const number = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;
  const integer = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
  function requireValue(ok, message) { if (!ok) throw new Error(message); }

  function validate(s, context) {
    requireValue(s && typeof s === "object" && s.version === VERSION, "Unsupported save version.");
    requireValue(typeof s.timestamp === "string" && Number.isFinite(Date.parse(s.timestamp)) &&
      new Date(s.timestamp).toISOString() === s.timestamp, "Invalid save date.");
    requireValue(typeof s.slotName === "string" && /^Save Slot [1-3]$/.test(s.slotName), "Invalid slot name.");
    const { bounds, navigation, balance, rules, civilians } = context;
    const point = (p) => p && number(p.x, 0, bounds.width) && number(p.y, 0, bounds.height);
    // Physics bodies sit near the feet of the 24 x 30 actor image.
    const actor = (p) => point(p) && navigation.isFree(p.x, p.y + 7, 4);
    requireValue(actor(s.player) && FACINGS.includes(s.player.facing), "Invalid player position or facing.");
    requireValue(typeof s.zone === "string" && context.zones.some((z) => z.id === s.zone), "Invalid zone.");
    const zone = context.zones.find((z) => z.width && s.player.x >= z.x && s.player.x < z.x + z.width &&
      s.player.y >= z.y && s.player.y < z.y + z.height) || context.zones[context.zones.length - 1];
    requireValue(zone.id === s.zone, "Save location does not match the player position.");
    const c = s.combat;
    requireValue(c && integer(c.health, 1, balance.playerHealth) && integer(c.ammo, 0, balance.capacity) &&
      integer(c.reserve, 0, balance.reserveCapacity) && number(c.reloadRemaining, 0, balance.reloadMs), "Invalid player stats.");
    const e = c.encounter;
    requireValue(window.DustMissions.validState(s.missions), "Invalid mission progress.");
    requireValue(e && typeof e.activated === "boolean" && integer(e.spawned, 0, rules.total) &&
      Array.isArray(e.defeated) && new Set(e.defeated).size === e.defeated.length &&
      e.defeated.every((id) => integer(id, 1, e.spawned)), "Invalid encounter progress.");
    requireValue(e.activated ? (e.spawned < rules.total ? number(e.spawnRemaining, 0, rules.intervalMs) : e.spawnRemaining === null)
      : e.spawned === 0 && e.spawnRemaining === null, "Invalid encounter timer.");
    requireValue(Array.isArray(c.outlaws) && c.outlaws.length === e.spawned, "Invalid outlaw count.");
    const missionEncounter = s.missions.encounter;
    const missionIds = missionEncounter ? missionEncounter.ids : [];
    requireValue(Array.isArray(c.missionOutlaws) && c.missionOutlaws.length === missionIds.length,
      "Invalid mission outlaw count.");
    requireValue(c.outlaws.every((o) => o && typeof o.id === "number") &&
      c.missionOutlaws.every((o) => o && missionIds.includes(o.id)), "Invalid outlaw ownership.");
    const ids = new Set();
    for (const o of [...c.outlaws, ...c.missionOutlaws]) {
      const mission = o && missionIds.includes(o.id);
      requireValue(o && (mission || integer(o.id, 1, e.spawned)) && !ids.has(o.id) && actor(o) &&
        integer(o.health, 0, balance.outlawHealth) && integer(o.direction, 0, 3) &&
        number(o.nextAttackRemaining, 0, 30000) &&
        (mission ? missionEncounter.defeated.includes(o.id) : e.defeated.includes(o.id)) === (o.health === 0),
        "Invalid outlaw state.");
      ids.add(o.id);
      requireValue(o.warning === null || (o.health > 0 && point(o.warning) &&
        number(o.warning.remaining, 0, 10000)), "Invalid attack warning.");
      requireValue(Array.isArray(o.statuses) && o.statuses.length <= EFFECTS.length &&
        new Set(o.statuses.map((v) => v && v.type)).size === o.statuses.length &&
        o.statuses.every((v) => v && EFFECTS.includes(v.type) && number(v.remaining, 0, 10000) &&
          number(v.speed, .25, 1) && number(v.delay, 1, 3)) &&
        (o.health > 0 || o.statuses.length === 0), "Invalid outlaw effects.");
    }
    const d = c.pickups;
    requireValue(d && number(d.remaining, 0, window.DustPickups.RULES.intervalMs) &&
      integer(d.nextId, 1, Number.MAX_SAFE_INTEGER) && Array.isArray(d.items) &&
      d.items.length <= window.DustPickups.RULES.maxOnGround, "Invalid pickups.");
    const pickupIds = new Set();
    for (const p of d.items) {
      requireValue(point(p) && navigation.isFree(p.x, p.y, 8) && integer(p.id, 1, d.nextId - 1) &&
        !pickupIds.has(p.id), "Invalid pickup position.");
      pickupIds.add(p.id);
    }
    requireValue(Array.isArray(s.civilians) && s.civilians.length === civilians.length, "Invalid civilian count.");
    const indices = new Set();
    for (const p of s.civilians) {
      requireValue(p && integer(p.index, 0, civilians.length - 1) && !indices.has(p.index) && actor(p) &&
        integer(p.stop, 0, civilians[p.index].stops.length - 1) && ["idle", "walking"].includes(p.state) &&
        ["up", "down", "left", "right"].includes(p.direction) && number(p.waitRemaining, 0, 30000) &&
        number(p.dangerRemaining, 0, 30000), "Invalid civilian patrol.");
      indices.add(p.index);
    }
    requireValue(s.npcDialogue && Array.isArray(s.npcDialogue.profiles) &&
      Array.isArray(s.npcDialogue.playerRumors), "Invalid NPC dialogue memory.");
    return s;
  }

  function migrate(data, context) {
    if (data && data.version === 1) {
      data = { ...data, version: 2,
        npcDialogue: window.DustNpcProfiles.normalize(null, context.civilians.map((p) => p.npcId)) };
    }
    if (data && data.version === 2) {
      data = { ...data, version: VERSION, missions: window.DustMissions.create().save(),
        combat: { ...data.combat, missionOutlaws: [] } };
    }
    return data;
  }

  class SaveStore {
    constructor(getStorage = () => window.localStorage) { this.getStorage = getStorage; }
    key(slot) {
      requireValue(integer(slot, 0, SLOT_COUNT - 1), "Invalid save slot.");
      return PREFIX + slot;
    }
    read(slot, context) {
      let raw;
      try { raw = this.getStorage().getItem(this.key(slot)); }
      catch (_) { return { slot, status: "unavailable", error: "Local storage is unavailable." }; }
      if (raw === null) return { slot, status: "empty" };
      try {
        const data = validate(migrate(JSON.parse(raw), context), context);
        requireValue(data.slotName === slotName(slot), "Save belongs to a different slot.");
        data.npcDialogue = window.DustNpcProfiles.normalize(data.npcDialogue, context.civilians.map((p) => p.npcId));
        return { slot, status: "valid", data };
      } catch (error) { return { slot, status: "invalid", error: error.message || "Invalid save." }; }
    }
    list(context) { return Array.from({ length: SLOT_COUNT }, (_, slot) => this.read(slot, context)); }
    latest(context) {
      return this.list(context).filter((s) => s.status === "valid")
        .sort((a, b) => Date.parse(b.data.timestamp) - Date.parse(a.data.timestamp))[0] || null;
    }
    write(slot, snapshot, context, date = new Date()) {
      const key = this.key(slot);
      const data = { ...snapshot, version: VERSION, timestamp: date.toISOString(), slotName: slotName(slot) };
      validate(data, context);
      try { this.getStorage().setItem(key, JSON.stringify(data)); }
      catch (_) { throw new Error("Could not save. Local storage may be full or unavailable."); }
      return data;
    }
  }
  window.DustSaves = { SaveStore, validate, migrate, VERSION, SLOT_COUNT, slotName };
})();
