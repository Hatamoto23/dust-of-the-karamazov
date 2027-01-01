(function () {
  "use strict";
  const results = [];
  function assert(value, message) { if (!value) throw new Error(message); }
  function test(name, fn) {
    try { fn(); results.push("PASS " + name); }
    catch (error) { results.push("FAIL " + name + " — " + error.message); }
  }
  const profiles = window.DustNpcProfiles, dialogue = window.DustDialogue;
  const ids = window.DustWorld.CIVILIANS.map((p) => p.npcId);
  const manager = () => new profiles.ProfileManager(ids);
  const generate = (npc, intent, context = {}, random = () => 0) =>
    dialogue.generateDialogue({ npcProfile: npc, intent, context, random });
  function fixture(speed = 10) {
    const ui = { speed, mood: {}, open() {}, line(text) { this.full = text; },
      write(n) { this.shown = Math.min(n, this.full.length); },
      choices(list) { this.list = list; }, focusChoice() {}, hide() {}, destroy() {} };
    const m = manager(); let closed = 0;
    const conversation = new dialogue.Conversation(m, () => closed++, { ui, random: () => 0 });
    const key = (code, repeat = false, target = null) =>
      conversation.key({ code, repeat, target, preventDefault() {} });
    return { ui, m, conversation, key, closed: () => closed };
  }
  test("Every civilian has a unique, stable identity and distinct role", () => {
    assert(new Set(ids).size === ids.length, "duplicate IDs");
    const a = manager(), b = manager();
    for (const id of ids) {
      const p = a.get(id), q = b.get(id);
      assert(p && p.name === q.name && p.temperament === q.temperament &&
        p.speechStyle === q.speechStyle && window.DustDialogueData.ROLES[p.role], id);
    }
    assert(new Set(ids.map((id) => a.get(id).role)).size === ids.length, "roles");
  });
  test("Role and speech style change dialogue", () => {
    const m = manager();
    assert(generate(m.get(ids[0]), "role_work").text !== generate(m.get(ids[1]), "role_work").text, "work");
    assert(generate(m.get(ids[0]), "greeting").text !== generate(m.get(ids[1]), "greeting").text, "style");
    const p = m.get(ids[1]); p.temperament = "nervous";
    assert(generate(p, "hostility").id.startsWith("nervous_rude"), "temperament");
  });
  test("Context, relationship, flags and known rumors constrain results", () => {
    const m = manager(), p = m.get(ids[0]);
    assert(generate(p, "location", { landmark: "the bridge" }).text.includes("the bridge"), "landmark");
    assert(generate(p, "location", { zone: "residential" }).id.startsWith("home_place"), "zone");
    assert(generate(p, "weather", { timeOfDay: "evening" }).id.startsWith("evening_work"), "time");
    assert(generate(p, "weather", { weather: "rain" }, () => .99).id.startsWith("rain_work"), "weather");
    p.relationship = 8; p.flags.push("asked_news");
    assert(generate(p, "greeting", {}, () => .99).intent === "acknowledgment", "relationship");
    const rumor = generate(p, "rumor");
    assert(p.knownRumors.includes(rumor.rumorId), "known rumor");
    const other = m.get(ids[3]);
    assert(!generate(other, "rumor").rumorId, "unknown rumor");
    assert(!m.reveal(other, "bridge_wheel"), "knowledge boundary");
  });
  test("Recent templates do not immediately repeat and histories stay bounded", () => {
    const m = manager(), p = m.get(ids[0]); let last;
    for (let i = 0; i < 80; i++) {
      const line = generate(p, "greeting");
      assert(line.id !== last, "consecutive template");
      m.remember(p, line.id, "topic_" + i); last = line.id;
    }
    assert(p.recentDialogue.length <= 10 && p.recentTopics.length <= 6, "bounded");
  });
  test("Choice consequences occur once, stay bounded, and do not farm courtesy", () => {
    const { m, conversation: c, key } = fixture(0), p = m.get(ids[0]);
    assert(c.open(p.id, {}), "open"); key("Space");
    assert(c.stage === "choices" && c.choices.length === 3, "choices");
    const i = c.choices.findIndex((v) => v.kind === "friendly");
    c.action("choice", i); const score = p.relationship;
    c.action("choice", i); assert(p.relationship === score, "duplicate");
    m.choice(p, window.DustDialogueData.CHOICES.friendly);
    assert(p.relationship === score, "repeat reward");
    p.relationship = 99; m.choice(p, window.DustDialogueData.CHOICES.work);
    assert(p.relationship <= 100, "upper clamp");
    p.relationship = -99; m.choice(p, window.DustDialogueData.CHOICES.rude);
    assert(p.relationship >= -100, "lower clamp");
    const proud = m.get(ids[2]), friendly = m.get(ids[3]);
    m.choice(proud, window.DustDialogueData.CHOICES.rude);
    m.choice(friendly, window.DustDialogueData.CHOICES.rude);
    assert(proud.relationship < friendly.relationship, "temperament sensitivity");
  });
  test("Typing, skip, advance, repeat suppression, mouse actions and close", () => {
    const { ui, m, conversation: c, key, closed } = fixture();
    c.open(ids[0], {}); c.update(20);
    assert(ui.shown === 2 && c.stage === "typing", "type");
    key("KeyE", true); assert(c.stage === "typing", "held key");
    key("Space"); assert(c.stage === "line", "skip");
    key("Space", true); assert(c.stage === "line", "repeat");
    c.action("advance"); assert(c.stage === "choices" && ui.list.length === 3, "advance");
    c.action("choice", 0); assert(c.stage === "typing", "mouse choice");
    key("Escape"); assert(c.stage === "closed" && closed() === 1, "escape");
    c.open(ids[0], {}); c.action("end"); c.action("advance"); c.action("advance");
    assert(c.stage === "closed" && closed() === 2, "farewell");
    assert(m.get(ids[0]).flags.length > 0, "memory");
  });
  test("Rumors are revealed only after the line is displayed", () => {
    const { m, conversation: c } = fixture();
    c.open(ids[0], {}); c.line("rumor");
    assert(m.playerRumors.size === 0, "not yet read");
    c.action("advance");
    assert(m.playerRumors.size === 1 && m.get(ids[0]).flags.includes("shared:wagon_delay"), "revealed");
  });
  test("Save restoration preserves memory and rejects invalid identities and fields", () => {
    const m = manager(), p = m.get(ids[0]);
    m.choice(p, window.DustDialogueData.CHOICES.friendly);
    m.remember(p, "greet_smooth_0", "greeting"); m.reveal(p, "wagon_delay");
    const saved = m.snapshot();
    saved.profiles.push({ id: "unknown_npc", relationship: 100 });
    saved.profiles[0].name = "Changed"; saved.profiles[0].relationship = 999;
    saved.profiles[0].mood = "invalid";
    const restored = manager(); restored.restore(saved);
    const q = restored.get(ids[0]);
    assert(q.name === p.name && q.relationship === 100 && q.mood === "neutral", "normalize");
    assert(q.flags.includes("welcomed_npc") && q.recentDialogue[0] === "greet_smooth_0" &&
      restored.playerRumors.has("wagon_delay") && !restored.get("unknown_npc"), "memory");
  });
  test("Missing template data and invalid profiles have safe fallbacks", () => {
    const db = window.DustDialogueData;
    try {
      window.DustDialogueData = { TEMPLATES: [null, {}, { id: "bad" }] };
      const p = manager().get(ids[0]);
      assert(generate(p, "greeting").text && generate(null, "greeting").text, "fallback");
      assert(dialogue.choicesFor(p).length === 2, "fallback choices");
    } finally { window.DustDialogueData = db; }
  });
  test("Scripted mission dialogue confirms choices once and cancels safely", () => {
    const { conversation: c, m } = fixture(0);
    let answers = [];
    const node = { line: "A question.", options: [{ text: "Yes" }, { text: "No" }] };
    c.openScripted(m.get(ids[0]), node, null, answer => answers.push(answer));
    c.action("advance"); c.action("choice", 0); c.action("choice", 0);
    assert(answers.length === 1 && answers[0] === 0, "one confirmation");
    c.openScripted(m.get(ids[0]), node, null, answer => answers.push(answer));
    c.close(); assert(answers.length === 1, "cancel");
    c.openScripted(m.get(ids[0]), { line: "An account." }, null, answer => answers.push(answer));
    c.action("advance"); assert(answers.length === 2, "talk completion");
  });
  document.getElementById("results").textContent = results.join("\n");
})();
