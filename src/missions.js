/* Story definitions and a scene-independent, serializable mission tracker. */
(function () {
  "use strict";
  const VERSION = 1;
  const MISSIONS = [
    { id: "late_wagon", title: "The Late Wagon",
      description: "Find the missing supply wagon and bring its story back to Miriam.", steps: [
      { type: "offer", npc: "miriam_vale", goal: "Speak with Miriam Vale at the store.",
        line: "That supply wagon is two days late. Find it, and tell me what became of the load.",
        options: [{ text: "I'll look for the wagon.", accept: true }, { text: "I can't take this on now." }] },
      { type: "go", x: 1175, y: 610, r: 70, goal: "Follow the eastern road to the stopped wagon." },
      { type: "inspect", x: 1175, y: 610, r: 40, goal: "Examine the wagon tracks · E",
        line: "The wagon was forced off the road. Two sets of boots circle the load. A smaller handcart went back toward town." },
      { type: "fight", x: 1175, y: 610, count: 2, goal: "Deal with the two outlaws at the wagon." },
      { type: "talk", npc: "miriam_vale", goal: "Report back to Miriam Vale.",
        line: "Two men stopped the wagon? And a handcart took the flour. That is a separate matter, I think." }
    ] },
    { id: "two_sacks", title: "Two Sacks of Flour",
      description: "Learn what became of the flour and decide what to tell the authorities.", steps: [
      { type: "choice", npc: "ruth_calder", goal: "Ask Ruth Calder about the missing flour.",
        line: "I took two sacks on the handcart. The garden failed, and the children needed bread. Miriam will ask where it went.",
        options: [
          { text: "I'll keep the handcart quiet.", flag: "protected_gardener",
            flags: ["authority_not_informed"], effects: [{ npc: "ruth_calder", delta: 4, mood: "pleased" }] },
          { text: "I'll tell Deputy Bell what happened.", flag: "reported_gardener",
            effects: [{ npc: "ruth_calder", delta: -4, mood: "irritated" }] }
        ] },
      { type: "talk", if: "protected_gardener", npc: "miriam_vale", goal: "Answer Miriam about the flour.",
        line: "No further word about the flour, then. I'll put the loss in the ledger and make the next order smaller." },
      { type: "talk", if: "reported_gardener", npc: "ada_bell", goal: "Tell Deputy Bell about the handcart.",
        line: "I will record your account and speak with Ruth. I'll arrange a watch on the bridge road.",
        flags: ["authority_informed", "watch_posted"], effects: [{ npc: "ada_bell", delta: 2, mood: "neutral" }] }
    ] },
    { id: "dust_on_bridge", title: "Dust on the Bridge",
      description: "Respond to trouble at the crossing and return with the outcome.", steps: [
      { type: "talk", npc: "ada_bell", goal: "Ask Deputy Bell about the bridge road.",
        lines: { reported_gardener: "The watch is posted. There is trouble coming toward the bridge; see that the crossing holds.",
          protected_gardener: "There is talk of trouble at the bridge. We have no additional watch to spare." } },
      { type: "go", x: 1700, y: 912, r: 55, goal: "Reach the western end of the bridge." },
      { type: "fight", x: 1700, y: 912, count: 5, counts: { reported_gardener: 3 },
        goal: "Hold the bridge against the attackers." },
      { type: "talk", npc: "ruth_calder", goal: "Return to Ruth Calder.",
        lines: { reported_gardener: "You told the deputy. I understand the watch helped, but I have not forgotten what it cost us.",
          protected_gardener: "You stood at the bridge and kept my family out of the ledger. I won't forget either kindness." },
        flags: ["bridge_resolved"] }
    ] }
  ];
  const FLAGS = ["protected_gardener", "reported_gardener", "authority_not_informed", "authority_informed",
    "watch_posted", "bridge_resolved"];
  const fresh = () => ({ version: VERSION, mission: 0, step: 0, accepted: false, completed: [], flags: {}, encounter: null });
  const enabled = (step, flags) => !step.if || flags[step.if] === true;
  function nextStep(mission, step, flags) {
    while (step < mission.steps.length && !enabled(mission.steps[step], flags)) step++;
    return step;
  }
  function countFor(step, flags) {
    if (!step.counts) return step.count;
    for (const [flag, count] of Object.entries(step.counts)) if (flags[flag]) return count;
    return step.count;
  }
  function validState(s) {
    if (!s || s.version !== VERSION || !Number.isInteger(s.mission) || s.mission < 0 || s.mission > MISSIONS.length ||
      !Number.isInteger(s.step) || s.step < 0 || typeof s.accepted !== "boolean" ||
      !Array.isArray(s.completed) || s.completed.length !== s.mission ||
      !s.completed.every((id, i) => id === MISSIONS[i].id) || !s.flags || typeof s.flags !== "object" ||
      Object.entries(s.flags).some(([k, v]) => !FLAGS.includes(k) || v !== true)) return false;
    if (s.flags.protected_gardener && s.flags.reported_gardener ||
      s.flags.authority_informed && (!s.flags.reported_gardener || s.flags.authority_not_informed) ||
      s.flags.authority_not_informed && !s.flags.protected_gardener ||
      s.flags.watch_posted && !s.flags.authority_informed) return false;
    const f = s.flags, hasBranch = Boolean(f.protected_gardener || f.reported_gardener);
    if (s.mission === 0 && Object.keys(f).length ||
      s.mission === 1 && (s.step === 0 ? hasBranch || Object.keys(f).length :
        s.step === 1 ? !f.protected_gardener || !f.authority_not_informed :
          !f.reported_gardener || f.authority_informed) ||
      s.mission >= 2 && (!hasBranch ||
        (f.protected_gardener && !f.authority_not_informed) ||
        (f.reported_gardener && (!f.authority_informed || !f.watch_posted))) ||
      Boolean(f.bridge_resolved) !== (s.mission === MISSIONS.length)) return false;
    const m = MISSIONS[s.mission], step = m && m.steps[s.step];
    if (m ? !step || !enabled(step, s.flags) : s.step !== 0 || s.encounter !== null) return false;
    if ((!s.accepted && (s.mission !== 0 || s.step !== 0 || Object.keys(s.flags).length)) ||
      (s.accepted && s.mission === 0 && s.step === 0) ||
      (s.mission >= 2 && !(s.flags.protected_gardener || s.flags.reported_gardener))) return false;
    if (s.encounter !== null) {
      if (!step || step.type !== "fight" || !s.encounter || !Array.isArray(s.encounter.ids) ||
        !Array.isArray(s.encounter.defeated)) return false;
      const expected = Array.from({ length: countFor(step, s.flags) }, (_, i) => "mission:" + m.id + ":" + (i + 1));
      if (s.encounter.ids.length !== expected.length || !expected.every((id, i) => s.encounter.ids[i] === id) ||
        new Set(s.encounter.defeated).size !== s.encounter.defeated.length ||
        !s.encounter.defeated.every((id) => expected.includes(id))) return false;
    }
    return true;
  }
  const copy = (s) => JSON.parse(JSON.stringify(s));
  class MissionTracker {
    constructor(saved) { this.restore(saved); }
    restore(saved) { this.state = validState(saved) ? copy(saved) : fresh(); }
    save() { return copy(this.state); }
    current() {
      const m = MISSIONS[this.state.mission];
      return m ? { mission: m, step: m.steps[this.state.step] } : null;
    }
    active() { return this.state.accepted && this.state.mission < MISSIONS.length; }
    line(step) {
      if (step.line) return step.line;
      return Object.entries(step.lines || {}).find(([flag]) => this.state.flags[flag])?.[1] || "";
    }
    objectiveText(step) {
      let text = step.goal;
      const current = this.current();
      if (current && current.step === step && step.type === "fight" && this.state.encounter)
        text += " (" + this.state.encounter.defeated.length + "/" + this.state.encounter.ids.length + ")";
      return text;
    }
    objectives(mission, index) {
      return mission.steps.flatMap((step, i) => enabled(step, this.state.flags) ? [{
        goal: this.objectiveText(step),
        status: index < this.state.mission || i < this.state.step ? "Completed" :
          i === this.state.step ? "Current" : "Remaining"
      }] : []);
    }
    journal() {
      return MISSIONS.slice(0, Math.min(this.state.mission + 1, MISSIONS.length)).map((mission, index) => ({
        id: mission.id, title: mission.title, description: mission.description,
        status: index < this.state.mission ? "Completed" : this.active() ? "Active" : "Available",
        objectives: this.objectives(mission, index),
        consequence: mission.id === "two_sacks" ? this.state.flags.protected_gardener ?
          "You kept Ruth's confidence. The authority was not informed." : this.state.flags.reported_gardener ?
          (this.state.flags.authority_informed ? "You reported Ruth. A watch was posted." :
            "You decided to report Ruth to Deputy Bell.") : "" : ""
      }));
    }
    destination(resolveNpc) {
      const c = this.current();
      if (!c) return null;
      const step = c.step;
      const key = c.mission.id + ":" + this.state.step;
      if (step.npc) {
        const npc = resolveNpc(step.npc);
        return npc && Number.isFinite(npc.x) && Number.isFinite(npc.y) ?
          { x: npc.x, y: npc.y, key, label: "Current contact" } : null;
      }
      if (this.active() && ["go", "inspect", "fight"].includes(step.type) &&
        Number.isFinite(step.x) && Number.isFinite(step.y))
        return { x: step.x, y: step.y, key, label: "Current objective" };
      return null;
    }
    describe() {
      const c = this.current();
      if (!c) return { title: "Story complete", goal: "All three stories completed.", status: "Completed", progress: "" };
      const steps = this.objectives(c.mission, this.state.mission);
      const index = steps.findIndex((s) => s.status === "Current");
      return { title: c.mission.title, goal: this.objectiveText(c.step), status: this.active() ? "Active" : "Available",
        progress: steps.length > 1 ? (index + 1) + "/" + steps.length : "" };
    }
    advance() {
      const c = this.current();
      if (!c) return null;
      const effectKey = c.mission.id + "_" + this.state.step;
      for (const flag of c.step.flags || []) this.state.flags[flag] = true;
      this.state.encounter = null;
      this.state.step = nextStep(c.mission, this.state.step + 1, this.state.flags);
      let completed = null;
      if (this.state.step >= c.mission.steps.length) {
        this.state.completed.push(c.mission.id);
        completed = c.mission.title;
        this.state.mission++; this.state.step = 0;
      }
      const next = completed && MISSIONS[this.state.mission];
      return { message: completed ? completed + " complete" + (next ? " · " + next.title + " available" : "") : "Objective updated",
        effects: c.step.effects || [], effectKey };
    }
    complete(type) {
      const c = this.current();
      if (!c || c.step.type !== type || ["offer", "choice"].includes(type)) return null;
      if (type === "fight" && (!this.state.encounter ||
        this.state.encounter.defeated.length !== this.state.encounter.ids.length)) return null;
      return this.advance();
    }
    choose(index) {
      if (!Number.isInteger(index)) return null;
      const c = this.current(), option = c && c.step.options && c.step.options[index];
      if (!option || !["offer", "choice"].includes(c.step.type)) return null;
      if (c.step.type === "offer") {
        if (!option.accept || this.state.accepted) return null;
        this.state.accepted = true;
      } else {
        if (!option.flag || this.state.flags.protected_gardener || this.state.flags.reported_gardener) return null;
        this.state.flags[option.flag] = true;
        for (const flag of option.flags || []) this.state.flags[flag] = true;
      }
      const result = this.advance();
      result.effects = option.effects || [];
      result.message = c.step.type === "offer" ? "Job accepted" : "Story choice recorded";
      return result;
    }
    plannedIds() {
      const c = this.current();
      if (!c || c.step.type !== "fight") return [];
      return Array.from({ length: countFor(c.step, this.state.flags) }, (_, i) => "mission:" + c.mission.id + ":" + (i + 1));
    }
    startFight(ids) {
      const expected = this.plannedIds();
      if (this.state.encounter || !expected.length || !Array.isArray(ids) || ids.length !== expected.length ||
        !expected.every((id, i) => ids[i] === id)) return false;
      this.state.encounter = { ids: [...ids], defeated: [] }; return true;
    }
    defeat(id) {
      const e = this.state.encounter;
      if (!e || !e.ids.includes(id) || e.defeated.includes(id)) return false;
      e.defeated.push(id); return true;
    }
    retry() { if (this.state.encounter) this.state.encounter = null; }
    greeting(npc) {
      const f = this.state.flags;
      if (npc === "ruth_calder" && f.protected_gardener)
        return { id: "story_ruth_protected", text: "The children had bread this morning. I know what you kept quiet." };
      if (npc === "ruth_calder" && f.reported_gardener)
        return { id: "story_ruth_reported", text: f.authority_informed ?
          "Deputy Bell came by. I understand your reasons, though I wish you had spoken to me first." :
          "You mean to tell the deputy. I hope she'll hear the whole of it." };
      return null;
    }
  }
  window.DustMissions = { VERSION, MISSIONS, FLAGS, validState, MissionTracker, create: (saved) => new MissionTracker(saved) };
})();
