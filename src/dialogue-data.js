/* Original fictional dialogue. Templates are complete sentences or compatible sentence pairs. */
(function () {
  "use strict";
  const ROLES = {
    bartender: { label: "Bartender", work: ["A good keeper listens while he polishes the glass.", "The piano needs tuning more often than the chairs need mending."] },
    sheriff: { label: "Sheriff", work: ["A record is only as sound as the witness who made it.", "I keep the complaints in order by date. Memory is a poor clerk."] },
    deputy: { label: "Deputy", work: ["A record is only as sound as the witness who made it.", "I keep the complaints in order by date. Memory is a poor clerk."] },
    storekeeper: { label: "General-store keeper", work: ["Flour and lamp oil go quickest. I count them twice.", "Freight costs more when the road washes out. The shelves tell the tale."] },
    blacksmith: { label: "Blacksmith", work: ["A sound horseshoe starts with a sound hoof.", "The bellows and the anvil keep their own hours."] },
    rancher: { label: "Rancher", work: ["A fence is worth little if the herd has no water.", "We count the calves before we count the profits."] },
    ranch_hand: { label: "Ranch hand", work: ["There are miles of fence to ride before sundown.", "The cattle know a bad water hole before we do."] },
    doctor: { label: "Doctor", work: ["Clean linen and boiled water are worth keeping close.", "Most days the hardest part is persuading a patient to rest."] },
    gambler: { label: "Gambler", work: ["A card table is an excellent place to study patience.", "I prefer a quiet game and an honest accounting."] },
    farmer: { label: "Farmer", work: ["The beans want water more than they want sunshine.", "I turn the soil by hand where the roots run shallow."] },
    merchant: { label: "Traveling merchant", work: ["I set my prices after the freight is paid.", "A merchant learns which roads are passable by what arrives late."] },
    drifter: { label: "Drifter", work: ["I take a day's work when someone has it to spare.", "Lately I've been carrying sacks. It pays for a bed."] },
    laborer: { label: "Laborer", work: ["The street takes a beating from the wagon wheels.", "There's always a board needs setting straight somewhere."] },
    townsperson: { label: "Townsperson", work: ["I keep house and lend a hand at planting time.", "There's neighbor's work and one's own. It all gets done somehow."] },
    saloon_patron: { label: "Saloon patron", work: ["I come by for the music when there is any.", "The saloon makes a fine place to hear the day's news."] }
  };
  const STYLES = {
    smooth: { greeting: ["Come in. There's always a little news to be had here.", "Well, a familiar street brings a new face. What can I do for you?"], friendly: "That's kindly said. A little courtesy does good business.", personal: "A person's past is much like a locked drawer. Mine stays shut for now.", refusal: "I'd gladly oblige another time. Today I must keep my counsel.", rumorLead: "Between you and me, this is what I've heard." },
    formal: { greeting: ["Good day. Is there a matter you wish to discuss?", "I am listening. Please state your business."], friendly: "Thank you. I appreciate the consideration.", personal: "I prefer to keep my private affairs separate from my duties.", refusal: "I cannot properly speak on that matter.", rumorLead: "I have heard the following account, though I cannot verify it." },
    terse: { greeting: ["Good day. What do you need?", "I'm here. Speak plainly."], friendly: "Much obliged. That's fair of you.", personal: "Not much to tell. I'd leave it there.", refusal: "No. I can't help with that.", rumorLead: "Here's what I heard." },
    sarcastic: { greeting: ["Another day in paradise. What brings you by?", "Well, you've found me. What news?"], friendly: "A kind word. We'll have to mark the occasion.", personal: "Oh, a splendid tale. Perhaps I'll tell it when it improves.", refusal: "That little mystery can keep until tomorrow.", rumorLead: "The town's great authorities on everything say this." },
    hesitant: { greeting: ["Oh. Good day to you. Did you need something?", "I, uh, didn't hear you come up. What is it?"], friendly: "That's... that's kind of you. Thank you.", personal: "I'd rather not go into all that, if you don't mind.", refusal: "I don't rightly know. Better ask someone else.", rumorLead: "I heard something, though I couldn't say for certain." },
    blunt: { greeting: ["What is it? I've work to do.", "Afternoon or morning, the work won't wait. Speak up."], friendly: "Fair enough. I appreciate it.", personal: "My business is my own. Leave it there.", refusal: "I won't speak on that.", rumorLead: "This is what I heard. Mind, it's only hearsay." },
    folksy: { greeting: ["Well, come on over. How's the road treating you?", "It's a fine place to rest a spell."], friendly: "That's mighty kind. We could use more of that.", personal: "Oh, I've been around a few places. Best leave the long tale for another day.", refusal: "Can't help you there, I'm afraid.", rumorLead: "Word going around is this." }
  };
  const TEMPERAMENTS = {
    friendly: ["It's good to have company on a long day.", "Come stand a while, if you've a mind to."],
    gruff: ["Make it brief. There's work waiting.", "I've heard enough idle talk for one day."],
    nervous: ["You gave me a start. Is something the matter?", "I hope all is well. It is, isn't it?"],
    chatty: ["I have a whole day's news to tell.", "Where shall I begin? There's been plenty going on."],
    shrewd: ["Let's see what we can do for one another.", "A conversation ought to leave us both the wiser."],
    suspicious: ["I don't believe we've settled your business here.", "That depends on who's asking, doesn't it?"],
    reserved: ["I'll listen. Go ahead.", "Good day. You have my attention."],
    proud: ["You'll find my affairs in good order.", "I take my responsibilities seriously."],
    cynical: ["Well, the day hasn't brought enough surprises yet.", "I've heard that promise before."],
    compassionate: ["You look as though you've had a long road.", "I hope the journey's been kind to you."]
  };
  const RUMORS = [
    { id: "wagon_delay", topic: "supplies", originNpcId: "miriam_vale", status: "active", text: "The supply wagon may be late; its driver spoke of a washout west of here." },
    { id: "bridge_wheel", topic: "bridge", originNpcId: "jonah_pike", status: "active", text: "A wagon shed a wheel near the crossing a few days back." },
    { id: "low_water", topic: "river", originNpcId: "ruth_calder", status: "active", text: "The river has been running low along the eastern bank." }
  ];
  const COMMON = [
    { id: "morning_greet", intent: "greeting", conditions: ["morning"], templates: ["Good morning. You're about early."] },
    { id: "afternoon_greet", intent: "greeting", conditions: ["afternoon"], templates: ["Good afternoon. Finding your way around?"] },
    { id: "evening_greet", intent: "greeting", conditions: ["evening"], templates: ["Good evening. The light's going fast."] },
    { id: "night_greet", intent: "greeting", conditions: ["night"], templates: ["You're out late. What brings you here?"] },
    { id: "warm_return", intent: "acknowledgment", conditions: ["friendly"], templates: ["Good to see you again. I remember our last talk.", "We've spoken before. I'm glad you stopped by."] },
    { id: "cool_return", intent: "acknowledgment", conditions: ["unfriendly"], templates: ["I remember how our last conversation ended.", "Let's keep this civil, shall we?"] },
    { id: "place_near", intent: "location", conditions: ["landmark"], templates: ["There's usually something to hear near {landmark}.", "You'll find folks coming and going by {landmark}."] },
    { id: "town_place", intent: "location", conditions: ["zone_town"], templates: ["The street is busiest when the wagons come through.", "There's a little shade under the town porches."] },
    { id: "home_place", intent: "location", conditions: ["zone_residential"], templates: ["The yards take tending, especially in a dry spell.", "It's quieter among the houses. You can hear the wind in the fences."] },
    { id: "prairie_place", intent: "location", conditions: ["zone_outskirts"], templates: ["Out on the prairie, a traveler ought to carry water.", "The open road makes a person feel a long way from home."] },
    { id: "rain_work", intent: "weather", conditions: ["rain"], templates: ["Rain will turn that road to mud before long."] },
    { id: "heat_work", intent: "weather", conditions: ["heat"], templates: ["This heat draws the water out of the soil."] },
    { id: "wind_work", intent: "weather", conditions: ["wind"], templates: ["That wind carries dust into every open door."] },
    { id: "cold_work", intent: "weather", conditions: ["cold"], templates: ["Best keep a little fire going against the cold."] },
    { id: "morning_work", intent: "weather", conditions: ["morning", "no_weather"], templates: ["The day's cooler now. Best get the outside work done early.", "A cool morning is a good start for the day's work."] },
    { id: "afternoon_work", intent: "weather", conditions: ["afternoon", "no_weather"], templates: ["The afternoon heat makes the work slow.", "A little shade goes a long way this afternoon."] },
    { id: "evening_work", intent: "weather", conditions: ["evening", "no_weather"], templates: ["The light's going. Time to put the day's work away.", "It'll cool off once the sun is down."] },
    { id: "night_work", intent: "weather", conditions: ["night", "no_weather"], templates: ["It's quiet work after dark.", "Best keep a lamp near after dark."] },
    { id: "fallback_work", intent: "role_work", templates: ["There's work to be done, as ever.", "Each day brings its own work."] }
  ];
  const TEMPLATES = [];
  function add(id, intent, templates, extra = {}) {
    templates.forEach((text, index) => TEMPLATES.push({ id: id + "_" + index, intent, templates: [text],
      weight: 1, roles: [], styles: [], temperaments: [], relationshipMin: -100, relationshipMax: 100,
      conditions: [], ...extra }));
  }
  for (const [role, data] of Object.entries(ROLES)) add("work_" + role, "role_work", data.work, { roles: [role], weight: 4 });
  for (const [style, data] of Object.entries(STYLES)) {
    add("greet_" + style, "greeting", data.greeting, { styles: [style] });
    add("friendly_" + style, "friendly_chat", [data.friendly], { styles: [style] });
    add("personal_" + style, "personal", [data.personal], { styles: [style] });
    add("refuse_" + style, "refusal", [data.refusal], { styles: [style] });
    add("rumor_" + style, "rumor", [data.rumorLead + " {rumor}"], { styles: [style], conditions: ["known_rumor"] });
  }
  for (const [temperament, greetings] of Object.entries(TEMPERAMENTS))
    add("temperament_" + temperament, "greeting", greetings, { temperaments: [temperament] });
  for (const row of COMMON) add(row.id, row.intent, row.templates, { conditions: row.conditions || [] });
  add("proud_rude", "hostility", ["You'll speak respectfully here, or our business is finished.", "I have no patience for that tone."], { temperaments: ["proud", "gruff", "suspicious"] });
  add("nervous_rude", "hostility", ["Please, I don't want any trouble.", "I'd rather we left it there. Please."], { temperaments: ["nervous", "reserved"] });
  add("plain_rude", "hostility", ["We'll leave the conversation there.", "That will do for now."], { weight: 1 });
  add("reserved_greet", "greeting", ["Good day. I'll hear you out.", "You have my attention."], { temperaments: ["reserved"] });
  add("proud_friendly", "friendly_chat", ["I take care with my work. It's good to have that noticed."], { temperaments: ["proud"] });
  add("nervous_refusal", "refusal", ["I... I would sooner leave that alone."], { temperaments: ["nervous"] });
  add("pleased_reply", "friendly_chat", ["I am glad you said so.", "That means a good deal to me."], { conditions: ["pleased"] });
  add("irritated_reply", "refusal", ["I've little patience left for this today."], { conditions: ["irritated"] });
  add("nervous_reply", "refusal", ["I'd sooner keep that to myself, if you please."], { conditions: ["nervous"] });
  add("remember_news", "acknowledgment", ["You were asking after the news last time we spoke."],
    { conditions: ["flag:asked_news", "friendly"] });
  add("remember_dismissal", "acknowledgment", ["I hope we can keep a civil tongue this time."],
    { conditions: ["flag:dismissed_npc", "unfriendly"] });
  add("farewell", "farewell", ["Take care on the road.", "Good day to you."]);
  const CHOICES = {
    friendly: { id: "courtesy", kind: "friendly", text: "It's good to see you.", nextIntent: "friendly_chat", flags: ["welcomed_npc"] },
    appreciation: { id: "appreciation", kind: "friendly", text: "I admire a person who takes pride in their work.", nextIntent: "role_work", flags: ["showed_interest"] },
    apology: { id: "apology", kind: "friendly", text: "I spoke out of turn. My apologies.", nextIntent: "friendly_chat", flags: ["apologized"] },
    rude: { id: "dismissal", kind: "rude", text: "I haven't time for this nonsense.", nextIntent: "hostility", flags: ["dismissed_npc"] },
    work: { id: "ask_work", kind: "curious", text: "How is your work going?", nextIntent: "role_work", flags: ["asked_work"] },
    rumor: { id: "ask_rumor", kind: "curious", text: "Have you heard any news?", nextIntent: "rumor", flags: ["asked_news"] },
    personal: { id: "ask_personal", kind: "curious", text: "Have you been here long?", nextIntent: "personal", flags: ["asked_personal"] },
    place: { id: "ask_place", kind: "curious", text: "What do you make of this place?", nextIntent: "location", flags: ["asked_place"] },
    weather: { id: "ask_weather", kind: "curious", text: "How is the weather treating the work?", nextIntent: "weather", flags: ["asked_weather"] }
  };
  const WORK_QUESTIONS = {
    bartender: "How has business been at the saloon?", sheriff: "How goes the work of keeping order?",
    deputy: "How are the town records coming along?", storekeeper: "What has been moving off the shelves?",
    blacksmith: "How is the ironwork coming along?", rancher: "How is the herd faring?",
    ranch_hand: "How are the fences holding?", doctor: "Has your practice kept you busy?",
    gambler: "How is the card table treating you?", farmer: "How are the crops coming along?",
    merchant: "How has the road treated your trade?", drifter: "Found any steady work?",
    laborer: "What are you working on these days?", townsperson: "How are things in town?",
    saloon_patron: "Has there been much music lately?"
  };
  window.DustDialogueData = { ROLES, STYLES, TEMPERAMENTS, RUMORS, TEMPLATES, CHOICES, WORK_QUESTIONS };
})();
