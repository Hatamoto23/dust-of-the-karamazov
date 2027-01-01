/* Stable identities and bounded, local conversation memory. No scene objects are saved. */
(function () {
  "use strict";
  const DEFINITIONS = Object.freeze([
    { id: "elias_mercer", name: "Elias Mercer", role: "bartender", temperament: "shrewd", speechStyle: "smooth",
      interests: ["local_news", "music", "trade"], knownRumors: ["wagon_delay"], scheduleId: "saloon_keeper",
      background: "I bought the saloon's piano before I bought my own bed." },
    { id: "ada_bell", name: "Ada Bell", role: "deputy", temperament: "reserved", speechStyle: "formal",
      interests: ["order", "records", "travel"], knownRumors: ["bridge_wheel"], scheduleId: "sheriff_clerk",
      background: "I kept the county records before I took this office." },
    { id: "miriam_vale", name: "Miriam Vale", role: "storekeeper", temperament: "proud", speechStyle: "terse",
      interests: ["trade", "supplies", "weather"], knownRumors: ["wagon_delay"], scheduleId: "storekeeper",
      background: "My mother taught me to keep a ledger before I could reach the counter." },
    { id: "thomas_reed", name: "Thomas Reed", role: "laborer", temperament: "friendly", speechStyle: "folksy",
      interests: ["work", "water", "neighbors"], knownRumors: [], scheduleId: "town_neighbor",
      background: "I helped lay the porch boards on this side of the street." },
    { id: "ruth_calder", name: "Ruth Calder", role: "farmer", temperament: "proud", speechStyle: "blunt",
      interests: ["water", "crops", "weather"], knownRumors: ["low_water"], scheduleId: "gardener",
      background: "I've kept a garden here through three dry summers." },
    { id: "jonah_pike", name: "Jonah Pike", role: "drifter", temperament: "nervous", speechStyle: "hesitant",
      interests: ["travel", "shelter", "local_news"], knownRumors: ["bridge_wheel"], scheduleId: "resident",
      background: "I came in on the western road looking for a day's work." }
  ].map((p) => Object.freeze(p)));
  const BY_ID = new Map(DEFINITIONS.map((p) => [p.id, p]));
  const MOODS = ["neutral", "pleased", "irritated", "nervous", "suspicious", "sad", "angry"];
  const LEVELS = Object.freeze([
    { min: -100, id: "hostile" }, { min: -8, id: "unfriendly" }, { min: -2, id: "neutral" },
    { min: 4, id: "friendly" }, { min: 8, id: "trusted" }
  ]);
  const SENSITIVITY = Object.freeze({ friendly: 1, gruff: .8, nervous: 1.2, chatty: .8, shrewd: .8,
    suspicious: 1.2, reserved: 1, proud: 1.6, cynical: .7, compassionate: 1.1 });
  const clamp = (n) => Math.max(-100, Math.min(100, n));
  const safeId = (v) => typeof v === "string" && /^[a-z0-9_:-]{1,64}$/.test(v);
  const cleanList = (v, limit) => Array.isArray(v) ? [...new Set(v.filter(safeId))].slice(-limit) : [];
  function level(score) { return LEVELS.reduce((a, b) => score >= b.min ? b.id : a, "hostile"); }
  function initial(id) {
    const def = BY_ID.get(id);
    if (!def) return null;
    return { ...def, interests: [...def.interests], knownRumors: [...def.knownRumors], relationship: 0,
      mood: "neutral", flags: [], recentDialogue: [], recentTopics: [] };
  }
  function normalize(saved, ids) {
    const records = saved && Array.isArray(saved.profiles) ? saved.profiles : [];
    const byId = new Map(records.filter((p) => p && safeId(p.id)).map((p) => [p.id, p]));
    const rumors = window.DustDialogueData && window.DustDialogueData.RUMORS;
    const rumorIds = new Set((Array.isArray(rumors) ? rumors : []).filter(Boolean).map((r) => r.id));
    const profiles = ids.map(initial).filter(Boolean).map((p) => {
      const old = byId.get(p.id);
      if (!old) return p;
      p.relationship = Number.isFinite(old.relationship) ? clamp(Math.round(old.relationship)) : 0;
      p.mood = MOODS.includes(old.mood) ? old.mood : "neutral";
      p.flags = cleanList(old.flags, 48);
      p.recentDialogue = cleanList(old.recentDialogue, 10);
      p.recentTopics = cleanList(old.recentTopics, 6);
      p.knownRumors = [...new Set([...p.knownRumors, ...cleanList(old.knownRumors, 24)])].filter((id) => rumorIds.has(id));
      return p;
    });
    return { profiles, playerRumors: cleanList(saved && saved.playerRumors, 32).filter((id) => rumorIds.has(id)) };
  }
  class ProfileManager {
    constructor(ids) {
      this.ids = [...new Set(ids)];
      this.profiles = new Map(); this.playerRumors = new Set();
      this.restore(null);
    }
    get(id) { return this.profiles.get(id) || null; }
    snapshot() {
      return { profiles: this.ids.map((id) => this.get(id)).filter(Boolean).map((p) => ({
        ...p, interests: [...p.interests], knownRumors: [...p.knownRumors], flags: [...p.flags],
        recentDialogue: [...p.recentDialogue], recentTopics: [...p.recentTopics]
      })), playerRumors: [...this.playerRumors] };
    }
    restore(saved) {
      const data = normalize(saved, this.ids);
      this.profiles = new Map(data.profiles.map((p) => [p.id, p]));
      this.playerRumors = new Set(data.playerRumors);
    }
    remember(p, lineId, topic) {
      const append = (list, value, limit) => {
        if (!safeId(value)) return;
        const old = list.indexOf(value);
        if (old >= 0) list.splice(old, 1);
        list.push(value);
        if (list.length > limit) list.shift();
      };
      append(p.recentDialogue, lineId, 10); append(p.recentTopics, topic, 6);
    }
    has(p, flag) { return p.flags.includes(flag); }
    flag(p, flag) {
      if (!safeId(flag) || this.has(p, flag) || p.flags.length >= 48) return false;
      p.flags.push(flag); return true;
    }
    choice(p, choice) {
      if (!choice || !safeId(choice.id) || !["friendly", "curious", "rude", "farewell"].includes(choice.kind)) return false;
      const key = "choice:" + choice.id;
      const first = this.flag(p, key);
      if (first || choice.kind === "rude") {
        const delta = choice.kind === "friendly" ? 2 : choice.kind === "curious" ? 1 :
          choice.kind === "rude" ? -Math.round((first ? 4 : 2) * (SENSITIVITY[p.temperament] || 1)) : 0;
        p.relationship = clamp(p.relationship + delta);
        for (const flag of choice.flags || []) this.flag(p, flag);
      }
      if (choice.kind === "friendly") p.mood = "pleased";
      if (choice.kind === "rude") p.mood = p.temperament === "nervous" ? "nervous" : "irritated";
      return first;
    }
    reveal(p, rumorId) {
      if (!p.knownRumors.includes(rumorId)) return false;
      this.playerRumors.add(rumorId);
      this.flag(p, "shared:" + rumorId);
      return true;
    }
    storyEffect(effect, key) {
      const p = effect && this.get(effect.npc);
      if (!p || !Number.isInteger(effect.delta) || !MOODS.includes(effect.mood) ||
        !this.flag(p, "story:" + key)) return false;
      p.relationship = clamp(p.relationship + Math.max(-10, Math.min(10, effect.delta)));
      p.mood = effect.mood;
      return true;
    }
  }
  window.DustNpcProfiles = { DEFINITIONS, BY_ID, MOODS, LEVELS, SENSITIVITY, level, initial, normalize, ProfileManager };
})();
