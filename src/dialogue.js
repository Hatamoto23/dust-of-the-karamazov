/* Offline dialogue selection, conversation progression and the existing page UI. */
(function () {
  "use strict";
  const DEFAULT_CONTEXT = Object.freeze({ timeOfDay: "morning", weather: null });
  const UI_CONFIG = Object.freeze({ typewriter: true, msPerCharacter: 26 });
  const TYPE_MS = UI_CONFIG.msPerCharacter;
  const FALLBACK = { id: "fallback_line", intent: "greeting", templates: ["Good day."] };
  const data = () => window.DustDialogueData || {};
  function pick(list, random) {
    const roll = random();
    return list[Math.min(list.length - 1, Math.max(0, Math.floor((Number.isFinite(roll) ? roll : 0) * list.length)))];
  }
  function condition(name, npc, context, rumors) {
    const level = window.DustNpcProfiles.level(npc.relationship);
    if (name.startsWith("flag:")) return npc.flags.includes(name.slice(5));
    if (name === "friendly") return level === "friendly" || level === "trusted";
    if (name === "unfriendly") return level === "unfriendly" || level === "hostile";
    if (name === "known_rumor") return rumors.length > 0;
    if (name === "landmark") return Boolean(context.landmark);
    if (name === "no_weather") return !context.weather;
    if (name.startsWith("zone_")) return context.zone === name.slice(5);
    if (["pleased", "irritated", "nervous", "suspicious"].includes(name)) return npc.mood === name;
    if (["rain", "heat", "wind", "cold"].includes(name)) return context.weather === name;
    if (["morning", "afternoon", "evening", "night"].includes(name)) return context.timeOfDay === name;
    return false;
  }
  function generateDialogue({ npcProfile: npc, context = {}, intent = "greeting", recentHistory, random = Math.random }) {
    const db = data();
    if (!npc || !Array.isArray(npc.knownRumors) || !Array.isArray(npc.flags) || !Array.isArray(db.TEMPLATES))
      return { ...FALLBACK, text: "Good day.", topic: "greeting" };
    if (intent === "greeting" && context.storyGreeting)
      return { ...context.storyGreeting, intent, topic: "story" };
    const ctx = { ...DEFAULT_CONTEXT, ...context };
    const rumors = (Array.isArray(db.RUMORS) ? db.RUMORS : []).filter((r) => r && r.status === "active" && npc.knownRumors.includes(r.id));
    if (intent === "greeting" && npc.flags.length) {
      const level = window.DustNpcProfiles.level(npc.relationship);
      if (["friendly", "trusted", "unfriendly", "hostile"].includes(level)) intent = "acknowledgment";
    }
    if (intent === "rumor" && !rumors.length) intent = "refusal";
    if (window.DustNpcProfiles.level(npc.relationship) === "hostile" &&
      !["greeting", "acknowledgment", "friendly_chat", "hostility", "farewell"].includes(intent)) intent = "refusal";
    if (intent === "personal" && window.DustNpcProfiles.level(npc.relationship) === "hostile") intent = "refusal";
    if (intent === "personal" && npc.relationship >= 4 && npc.background) {
      return { id: "background_" + npc.id, intent, topic: intent, text: npc.background };
    }
    let candidates = db.TEMPLATES.filter((t) => t && typeof t.id === "string" && Array.isArray(t.templates) &&
      t.templates.length && t.templates.every((s) => typeof s === "string") &&
      ["roles", "styles", "temperaments", "conditions"].every((key) =>
        Array.isArray(t[key]) && t[key].every((v) => typeof v === "string")) && t.intent === intent &&
      (!t.roles.length || t.roles.includes(npc.role)) && (!t.styles.length || t.styles.includes(npc.speechStyle)) &&
      (!t.temperaments.length || t.temperaments.includes(npc.temperament)) &&
      npc.relationship >= t.relationshipMin && npc.relationship <= t.relationshipMax &&
      t.conditions.every((c) => condition(c, npc, ctx, rumors)));
    const specific = candidates.filter((t) => t.roles.length || t.styles.length || t.temperaments.length || t.conditions.length);
    if (specific.length) candidates = specific;
    const history = recentHistory || npc.recentDialogue || [];
    const last = history[history.length - 1];
    if (candidates.some((t) => t.id !== last)) candidates = candidates.filter((t) => t.id !== last);
    if (!candidates.length) candidates = [FALLBACK];
    const weighted = [];
    for (const t of candidates) {
      const base = Number.isFinite(t.weight) ? Math.min(10, Math.max(1, t.weight)) : 1;
      const weight = Math.max(1, Math.round(base * (history.includes(t.id) ? .25 : 1)));
      for (let i = 0; i < weight; i++) weighted.push(t);
    }
    const selected = pick(weighted, random);
    let rumor = null;
    if (selected.intent === "rumor" && rumors.length) {
      const unseen = rumors.filter((r) => !ctx.playerRumors || !ctx.playerRumors.has(r.id));
      rumor = pick(unseen.length ? unseen : rumors, random);
    }
    const text = pick(selected.templates, random).replace(/\{landmark\}/g, ctx.landmark || "town")
      .replace(/\{rumor\}/g, rumor ? rumor.text : "");
    return { id: selected.id, intent: selected.intent, topic: rumor ? rumor.topic : intent,
      text: text || "Good day.", rumorId: rumor && rumor.id };
  }
  function choicesFor(npc, context = {}, random = Math.random) {
    const options = data().CHOICES;
    if (!options || !options.friendly || !options.rude || !options.work) return [
      { id: "courtesy", kind: "friendly", text: "Good day.", nextIntent: "friendly_chat" },
      { id: "dismissal", kind: "rude", text: "I'll leave you to it.", nextIntent: "farewell" }
    ];
    const work = { ...options.work, text: (data().WORK_QUESTIONS || {})[npc.role] || options.work.text };
    const inquiries = [work, ...(npc.knownRumors.length ? [options.rumor] : []),
      ...(npc.temperament !== "suspicious" || npc.relationship >= 4 ? [options.personal] : []),
      options.weather, ...(context.landmark || context.zone ? [options.place] : [])].filter(Boolean);
    // Prefer a question not discussed recently, then the oldest topic.
    const topics = { role_work: "role_work", rumor: null, personal: "personal", location: "location", weather: "weather" };
    const rumors = Array.isArray(data().RUMORS) ? data().RUMORS : [];
    const age = (o) => o.nextIntent === "rumor" ? npc.recentTopics.some((t) =>
      rumors.some((r) => r && r.id && r.topic === t && npc.knownRumors.includes(r.id))) ?
      npc.recentTopics.length - 1 : -1 : npc.recentTopics.indexOf(topics[o.nextIntent]);
    inquiries.sort((a, b) => age(a) - age(b));
    const level = window.DustNpcProfiles.level(npc.relationship);
    const friendly = (["hostile", "unfriendly"].includes(level) || ["irritated", "angry"].includes(npc.mood)) &&
      options.apology && !npc.flags.includes("choice:apology") ?
      options.apology : npc.flags.includes("choice:courtesy") && options.appreciation ? options.appreciation : options.friendly;
    const list = [friendly, inquiries[0] || work, options.rude].filter(Boolean);
    // Shuffle only when opening a choice list, never while rendering it.
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.max(0, Math.floor(random() * (i + 1)))) || 0;
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  function worldContext(scene) {
    const p = scene.player, landmarks = { saloon: "the saloon", sheriff: "the sheriff's office", store: "the general store" };
    let landmark = null, distance = 190;
    for (const o of scene.layout.objects) {
      if (!landmarks[o.kind] || !o.foot) continue;
      const d = Math.hypot(p.x - (o.foot.x + o.foot.width / 2), p.y - o.foot.y);
      if (d < distance) { distance = d; landmark = landmarks[o.kind]; }
    }
    const b = scene.layout.bridge;
    const bridgeDistance = Math.hypot(p.x - (b.x + b.width / 2), p.y - (b.y + b.height / 2));
    if (bridgeDistance < distance) { distance = bridgeDistance; landmark = "the bridge"; }
    const riverDistance = Math.abs(p.x - window.DustWorld.riverCenter(p.y));
    if (riverDistance < distance && bridgeDistance >= 190) landmark = "the river";
    return { ...DEFAULT_CONTEXT, landmark, playerRumors: scene.npcProfiles.playerRumors,
      zone: window.DustAudioSystem.zoneAt(window.DustWorld.ZONES, p).id };
  }

  class DialogueUI {
    constructor(options = {}) {
      this.root = document.getElementById("npc-dialogue");
      this.name = document.getElementById("npc-dialogue-name");
      this.role = document.getElementById("npc-dialogue-role");
      this.mood = document.getElementById("npc-dialogue-mood");
      this.text = document.getElementById("npc-dialogue-text");
      this.options = document.getElementById("npc-dialogue-options");
      this.next = document.getElementById("npc-dialogue-next");
      this.end = document.getElementById("npc-dialogue-end");
      this.canvas = document.getElementById("npc-dialogue-portrait");
      this.speed = options.typewriter === false ? 0 : (options.msPerCharacter ?? TYPE_MS);
      this.onAction = options.onAction || (() => {});
      this.click = (event) => {
        const button = event.target.closest("button");
        if (button === this.end) this.onAction("end");
        else if (button === this.next) this.onAction("advance");
        else if (button && button.dataset.choice !== undefined) this.onAction("choice", Number(button.dataset.choice));
        else if (!button) this.onAction("advance");
      };
      this.root.addEventListener("click", this.click);
    }
    open(npc, portrait) {
      this.name.textContent = npc.name;
      this.role.textContent = npc.roleLabel || ((data().ROLES || {})[npc.role] || {}).label || "Townsperson";
      this.mood.textContent = npc.mood || "—";
      const g = this.canvas.getContext("2d");
      g.clearRect(0, 0, this.canvas.width, this.canvas.height);
      if (portrait) { g.imageSmoothingEnabled = false; g.drawImage(portrait, 0, 0, this.canvas.width, this.canvas.height); }
      this.root.hidden = false;
    }
    line(text) {
      this.full = text; this.shown = 0; this.text.textContent = "";
      this.options.replaceChildren(); this.next.hidden = false; this.next.focus({ preventScroll: true });
    }
    write(count) {
      this.shown = Math.min(this.full.length, count);
      this.text.textContent = this.full.slice(0, this.shown);
    }
    choices(choices) {
      this.options.replaceChildren();
      choices.forEach((choice, i) => {
        const b = document.createElement("button"); b.type = "button"; b.dataset.choice = String(i);
        b.textContent = choice.text; this.options.appendChild(b);
      });
      this.next.hidden = true;
      this.focusChoice(0);
    }
    focusChoice(i) { const b = this.options.children[i]; if (b) b.focus({ preventScroll: true }); }
    cycleFocus(reverse) {
      const buttons = [...this.root.querySelectorAll("button:not([hidden])")];
      if (!buttons.length) return;
      const i = buttons.indexOf(document.activeElement);
      const next = buttons[i < 0 ? (reverse ? buttons.length - 1 : 0) : (i + (reverse ? -1 : 1) + buttons.length) % buttons.length];
      next.focus({ preventScroll: true });
      return next.dataset.choice === undefined ? undefined : Number(next.dataset.choice);
    }
    hide() { this.root.hidden = true; this.options.replaceChildren(); }
    destroy() { this.hide(); this.root.removeEventListener("click", this.click); }
  }

  class Conversation {
    constructor(profiles, onClose, options = {}) {
      this.profiles = profiles; this.onClose = onClose; this.random = options.random || Math.random;
      this.ui = options.ui || new DialogueUI({ ...options, onAction: (action, i) => this.action(action, i) });
      this.active = null; this.stage = "closed"; this.choices = []; this.index = 0;
    }
    open(id, context, portrait) {
      const npc = this.profiles.get(id);
      if (!npc) return false;
      this.active = npc; this.context = context; this.closing = false;
      this.scripted = null;
      this.ui.open(npc, portrait);
      this.line("greeting");
      return true;
    }
    openScripted(npc, node, portrait, onResult) {
      if (!npc || !node || !node.line) return false;
      this.active = npc; this.closing = false;
      this.scripted = { node, onResult };
      this.ui.open(npc, portrait);
      this.result = { text: node.line }; this.elapsed = 0;
      this.ui.line(node.line); this.stage = "typing";
      if (this.ui.speed <= 0) this.complete();
      return true;
    }
    line(intent) {
      const result = generateDialogue({ npcProfile: this.active, context: this.context, intent, random: this.random });
      this.profiles.remember(this.active, result.id, result.topic);
      this.result = result; this.elapsed = 0;
      this.ui.line(result.text); this.stage = "typing";
      if (this.ui.speed <= 0) this.complete();
    }
    complete() {
      if (this.stage !== "typing") return;
      this.ui.write(this.result.text.length); this.stage = "line";
      if (this.result.rumorId) this.profiles.reveal(this.active, this.result.rumorId);
      this.ui.mood.textContent = this.active.mood;
    }
    update(delta) {
      if (this.stage !== "typing" || !Number.isFinite(delta) || delta <= 0) return;
      this.elapsed += delta;
      const count = Math.floor(this.elapsed / Math.max(1, this.ui.speed));
      this.ui.write(count);
      if (count >= this.result.text.length) this.complete();
    }
    action(action, index) {
      if (!this.active) return;
      if (action === "end") {
        if (this.scripted) { this.close(); return; }
        if (this.closing) { this.close(); return; }
        this.closing = true; this.line("farewell"); return;
      }
      if (action === "advance") {
        if (this.stage === "typing") this.complete();
        else if (this.stage === "line") {
          if (this.scripted) {
            if (this.scripted.node.options) {
              this.choices = this.scripted.node.options;
              this.stage = "choices"; this.index = 0; this.ui.choices(this.choices);
            } else this.close();
            return;
          }
          if (this.closing) { this.close(); return; }
          this.choices = choicesFor(this.active, this.context, this.random);
          if (!this.choices.length) { this.close(); return; }
          this.stage = "choices"; this.index = 0; this.ui.choices(this.choices);
        }
        return;
      }
      if (action === "choice" && this.stage === "choices" && Number.isInteger(index) && this.choices[index]) {
        if (this.scripted) { this.close(true, index); return; }
        const choice = this.choices[index];
        this.stage = "resolving"; // A second click cannot apply the choice again.
        this.profiles.choice(this.active, choice);
        this.line(choice.nextIntent);
      }
    }
    key(event) {
      if (event.code === "Tab" && !event.repeat) {
        event.preventDefault();
        const index = this.ui.cycleFocus && this.ui.cycleFocus(event.shiftKey);
        if (Number.isInteger(index)) this.index = index;
        return;
      }
      event.preventDefault();
      if (event.repeat) return;
      if (event.code === "Escape") { this.close(); return; }
      if ((event.code === "Enter" || event.code === "Space") && event.target === this.ui.end) {
        this.action("end"); return;
      }
      if (this.stage === "choices") {
        if (event.code === "ArrowUp" || event.code === "ArrowDown") {
          this.index = (this.index + (event.code === "ArrowDown" ? 1 : -1) + this.choices.length) % this.choices.length;
          this.ui.focusChoice(this.index);
        } else if (event.code === "Enter" || event.code === "NumpadEnter") this.action("choice", this.index);
        else if (/^Digit[1-3]$/.test(event.code)) this.action("choice", Number(event.code.slice(-1)) - 1);
      } else if (["Space", "KeyE", "Enter", "NumpadEnter"].includes(event.code)) this.action("advance");
    }
    close(resume = true, answer = null) {
      const wasOpen = Boolean(this.active);
      const scripted = this.scripted;
      this.active = null; this.stage = "closed"; this.choices = []; this.ui.hide();
      this.scripted = null;
      if (resume && scripted && (answer !== null || !scripted.node.options)) scripted.onResult(answer);
      if (wasOpen && resume) this.onClose();
    }
    destroy() { this.close(false); if (this.ui.destroy) this.ui.destroy(); }
  }
  window.DustDialogue = { DEFAULT_CONTEXT, UI_CONFIG, generateDialogue, choicesFor, worldContext, DialogueUI, Conversation };
})();
