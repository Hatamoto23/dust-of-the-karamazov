/* Deterministic checks with fake audio elements and isolated storage. */
(async function () {
  "use strict";
  const results = [];
  function assert(value, message) { if (!value) throw new Error(message); }
  async function test(name, fn) {
    try { await fn(); results.push("PASS " + name); }
    catch (error) { results.push("FAIL " + name + " — " + error.message); }
  }
  function storage() {
    const data = {};
    return { getItem(key) { return data[key] || null; }, setItem(key, value) { data[key] = value; } };
  }
  class FakeAudio {
    constructor() { this.events = {}; this.plays = 0; this.pauses = 0; this.volume = 1; }
    addEventListener(name, fn) { this.events[name] = fn; }
    removeEventListener(name) { delete this.events[name]; }
    play() { this.plays++; return Promise.resolve(); }
    pause() { this.pauses++; }
    removeAttribute(name) { if (name === "src") this.src = ""; }
    load() {}
    emit(name) { if (this.events[name]) this.events[name](); }
  }
  const manifest = {
    validAudioPath: window.DustAudioManifest.validAudioPath,
    music: {
      town_day: { src: "assets/audio/music/day.ogg", loop: true },
      town_outskirts: { src: "assets/audio/music/out.ogg", loop: false, fallback: "town_day" },
      tense: { src: null }, duel: { src: null }
    },
    ambient: { wind: "assets/audio/ambient/wind.ogg" },
    sfx: { click: "assets/audio/sfx/click.wav" }
  };
  const flush = async () => { await Promise.resolve(); await Promise.resolve(); };

  await test("Settings persist, clamp and tolerate malformed storage", () => {
    const store = storage();
    const first = new window.DustAudioSettings.AudioSettings(store);
    first.set({ master: 2, music: -.5, sfx: .4, musicMuted: true });
    const next = new window.DustAudioSettings.AudioSettings(store);
    assert(next.values.master === 1 && next.values.music === 0 && next.values.sfx === .4 &&
      next.values.musicMuted, "saved values");
    store.setItem(window.DustAudioSettings.KEY, "{bad");
    assert(new window.DustAudioSettings.AudioSettings(store).values.master === .75, "malformed fallback");
    const blocked = new window.DustAudioSettings.AudioSettings({
      getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); }
    });
    blocked.set({ ambient: .2 });
    assert(blocked.values.ambient === .2, "storage unavailable");
  });
  await test("Missing and invalid tracks stay silent", () => {
    const settings = new window.DustAudioSettings.AudioSettings(storage());
    let created = 0;
    const silent = { validAudioPath: window.DustAudioManifest.validAudioPath, music: { duel: { src: null }, town_day: { src: null } } };
    const music = new window.DustMusic.MusicManager(settings, silent, () => { created++; return new FakeAudio(); });
    music.request("duel", "town_day"); music.unlock(); music.update(5000);
    assert(created === 0 && !music.active, "no audio created");
    assert(!manifest.validAudioPath("../song.mp3") && !manifest.validAudioPath("https://example.com/song.mp3"), "invalid paths");
    music.destroy();
  });
  await test("Unlock, crossfade, reversal and repeated requests reuse voices", async () => {
    const settings = new window.DustAudioSettings.AudioSettings(storage()), voices = [];
    const music = new window.DustMusic.MusicManager(settings, manifest, () => {
      const audio = new FakeAudio(); voices.push(audio); return audio;
    });
    music.request("town_day");
    assert(voices.length === 1 && voices[0].plays === 0, "queued before gesture");
    music.unlock(); await flush(); music.update(2000);
    assert(music.active.id === "town_day" && voices[0].plays === 1, "first playback");
    music.request("town_day"); music.request("duel", "town_day");
    assert(voices.length === 1, "same or missing track reused");
    music.request("town_outskirts"); await flush(); music.update(1000);
    assert(voices.length === 2 && music.incoming.audio.loop === false &&
      Math.abs(music.active.level - .5) < 1e-8, "crossfade");
    music.request("town_day"); music.update(2000);
    assert(music.active.id === "town_day" && voices.length === 2, "reverse without restart");
    music.request("town_outskirts"); await flush(); music.update(2000);
    music.request("town_day"); await flush(); music.update(2000);
    assert(music.active.id === "town_day" && voices.length === 2, "revisit reuses loaded audio");
    music.destroy();
  });
  await test("Failed load keeps current music and uses fallback", async () => {
    const settings = new window.DustAudioSettings.AudioSettings(storage()), voices = [];
    const music = new window.DustMusic.MusicManager(settings, manifest, () => {
      const audio = new FakeAudio(); voices.push(audio); return audio;
    });
    music.request("town_day"); music.unlock(); await flush(); music.update(2000);
    music.request("town_outskirts");
    voices[1].emit("error");
    await flush();
    assert(music.active.id === "town_day" && !music.incoming && music.failed.has(manifest.music.town_outskirts.src), "fallback");
    music.destroy();
  });
  await test("Playback permission rejection waits for another gesture", async () => {
    const settings = new window.DustAudioSettings.AudioSettings(storage());
    const voice = new FakeAudio();
    voice.play = function () {
      this.plays++;
      return this.plays === 1 ? Promise.reject({ name: "NotAllowedError" }) : Promise.resolve();
    };
    const music = new window.DustMusic.MusicManager(settings, manifest, () => voice);
    music.request("town_day"); music.unlock(); await flush(); await flush();
    assert(!music.unlocked && voice.plays === 1, "blocked once");
    music.update(5000);
    assert(voice.plays === 1, "no automatic retries");
    music.unlock(); await flush(); music.update(2000);
    assert(music.active && voice.plays === 2, "gesture retry");
    music.destroy();
  });
  await test("Suspension pauses playback and freezes fades", async () => {
    const settings = new window.DustAudioSettings.AudioSettings(storage()), voices = [];
    const music = new window.DustMusic.MusicManager(settings, manifest, () => {
      const voice = new FakeAudio(); voices.push(voice); return voice;
    });
    music.request("town_day"); music.unlock(); await flush(); music.update(2000);
    music.request("town_outskirts"); await flush(); music.update(450);
    music.setSuspended(true); music.update(1000);
    assert(music.fade.elapsed === 450 && voices.every((v) => v.pauses === 1), "paused");
    music.setSuspended(false); await flush(); music.update(1550);
    assert(music.active.id === "town_outskirts", "resumed");
    music.destroy();
  });
  await test("Volumes and mute are independent across channels", async () => {
    const settings = new window.DustAudioSettings.AudioSettings(storage()), voices = [];
    const make = () => { const audio = new FakeAudio(); voices.push(audio); return audio; };
    const music = new window.DustMusic.MusicManager(settings, manifest, make);
    const channels = new window.DustAudioChannels.AudioChannels(settings, manifest, make);
    music.request("town_day"); music.unlock(); channels.unlock(); await flush(); music.update(2000);
    channels.setAmbient("wind"); channels.playSfx("click");
    settings.set({ master: .5, musicMuted: true, ambient: .4, sfx: .6 });
    assert(voices[0].volume === 0 && voices[1].volume === .2 && voices[2].volume === .3, "category volumes");
    settings.set({ master: 1, musicMuted: false, music: .7 });
    assert(voices[0].volume === .7 && voices[1].volume === .4 && voices[2].volume === .6, "master and unmute");
    music.destroy(); channels.destroy();
  });
  await test("Zone and duel contexts restore the zone after combat", () => {
    const audio = new window.DustAudioSystem.AudioSystem({ makeAudio: () => new FakeAudio() });
    audio.setContext("town", "town_day", false);
    assert(audio.music.requested === "town_day", "town");
    audio.setContext("town", "town_day", true);
    assert(audio.music.requested === "duel" && audio.music.fallback === "town_day" &&
      audio.music.duration === 4000, "duel priority");
    audio.setContext("outskirts", "town_outskirts", false);
    assert(audio.music.requested === "town_outskirts" && audio.music.duration === 3000, "outskirts restored");
    const zones = [{ id: "town", x: 10, y: 10, width: 20, height: 20 }, { id: "outskirts" }];
    assert(window.DustAudioSystem.zoneAt(zones, { x: 10, y: 10 }).id === "town" &&
      window.DustAudioSystem.zoneAt(zones, { x: 30, y: 10 }).id === "outskirts", "zone boundaries");
    audio.setSuspended("scene", true); audio.setSuspended("visibility", true);
    audio.setSuspended("scene", false);
    assert(audio.music.suspended, "other suspension remains");
    audio.setSuspended("visibility", false);
    assert(!audio.music.suspended, "resumed");
    audio.destroy();
  });
  await test("Ducking changes volume without restarting playback or preferences", () => {
    const audio = new window.DustAudioSystem.AudioSystem({ makeAudio: () => new FakeAudio() });
    audio.setDucked(true); audio.update(400);
    assert(Math.abs(audio.gain - .55) < 1e-8 && audio.music.gain === audio.gain &&
      audio.channels.gain === audio.gain, "duck");
    const settings = { ...audio.settings.values };
    audio.setDucked(false); audio.update(400);
    assert(audio.gain === 1 && audio.settings.values.master === settings.master &&
      audio.settings.values.musicMuted === settings.musicMuted, "restore");
    audio.destroy();
  });
  await test("All five soundtrack states map to distinct local looping MP3s", () => {
    const m = window.DustAudioManifest;
    const expected = {
      town_day: "tunetank-american-western-country-350098.mp3",
      residential_day: "monume-american-western-country-576992.mp3",
      town_outskirts: "monume-american-western-country-636460.mp3",
      river_crossing: "positive_sound-spaghetti-western-491538.mp3",
      duel: "tunetank-western-cowboy-duel-background-350113.mp3"
    };
    for (const [state, file] of Object.entries(expected)) {
      const track = m.music[state];
      assert(track.src === "assets/audio/music/" + file && track.loop && m.validAudioPath(track.src), state);
    }
    assert(new Set(Object.values(m.music).map((t) => t.src)).size === 5, "distinct tracks");
  });
  await test("Marker activation, spawns and final defeat govern duel priority", async () => {
    const audio = new window.DustAudioSystem.AudioSystem({ makeAudio: () => new FakeAudio() });
    const e = new window.DustEncounter.Encounter(), total = window.DustEncounter.RULES.total;
    const combat = { encounter: e, outlaws: [], ended: false };
    const sync = (state) => audio.setContext("zone", state, window.DustAudioSystem.duelActive(combat, total));
    sync("town_day"); audio.music.unlock(); await flush(); audio.update(2000);
    combat.outlaws.push({ health: 1 }); sync("town_day");
    assert(audio.music.requested === "town_day", "outlaw alone does not trigger");
    assert(e.activate(0), "marker activation"); sync("town_day");
    const duelVoice = audio.music.incoming;
    assert(audio.music.requested === "duel" && audio.music.duration === 4000, "duel begins");
    await flush(); audio.update(1000);
    for (let i = 1; i <= total; i++) {
      e.tick(i * window.DustEncounter.RULES.intervalMs, () => true);
      sync("town_outskirts");
      assert(audio.music.requested === "duel" && (audio.music.incoming === duelVoice ||
        audio.music.active === duelVoice), "spawn does not restart duel");
    }
    combat.outlaws[0].health = 0;
    sync("river_crossing");
    assert(audio.music.requested === "river_crossing" && audio.music.duration === 3000, "return to current region");
    audio.destroy();
  });
  await test("Normal boundaries settle and interrupted fades keep only two voices", async () => {
    const voices = [], audio = new window.DustAudioSystem.AudioSystem({
      makeAudio: () => { const v = new FakeAudio(); voices.push(v); return v; }
    });
    audio.setContext("town", "town_day", false); audio.music.unlock(); await flush(); audio.update(2000);
    audio.setContext("residential", "residential_day", false); audio.update(200);
    audio.setContext("town", "town_day", false); audio.update(350);
    assert(audio.music.requested === "town_day", "boundary did not switch");
    audio.setContext("residential", "residential_day", false); audio.update(350); await flush(); audio.update(800);
    audio.setContext("residential", "residential_day", true); await flush();
    assert(audio.music.retiring && !audio.music.incoming, "short release before third track");
    audio.update(120); await flush();
    assert(audio.music.requested === "duel" && audio.music.duration === 4000 &&
      audio.music.active && audio.music.incoming && audio.music.incoming.id === "duel", "superseded fade");
    audio.update(4000);
    assert(audio.music.active.id === "duel" && !audio.music.incoming &&
      voices.filter((v) => v.volume > 0).length === 1, "one final voice");
    audio.destroy();
  });
  await test("Mute shortcut ignores controls, menus and repeats; ducking is absolute", () => {
    const audio = new window.DustAudioSystem.AudioSystem({ makeAudio: () => new FakeAudio() });
    audio.settings.storage = storage();
    audio.settings.set({ master: .5, music: .4, musicMuted: false });
    let prevented = 0, allowed = false;
    audio.setInputGuard(() => allowed);
    const key = (extra = {}) => audio.handleMuteKey({ code: "KeyM", preventDefault() { prevented++; }, ...extra });
    key(); allowed = true; key({ repeat: true }); key({ target: { closest() { return {}; } } });
    assert(!audio.settings.values.musicMuted && prevented === 0, "ignored");
    key(); assert(audio.settings.values.musicMuted && prevented === 1, "mute");
    key(); audio.setDucked(true); audio.update(400); audio.setDucked(true); audio.update(400);
    assert(Math.abs(audio.gain - .55) < 1e-8 && audio.settings.volume("music") === .2, "duck once");
    audio.setDucked(false); audio.update(400); assert(audio.gain === 1, "restore");
    audio.destroy();
  });
  await test("Crossing music uses a wider exit boundary and missing assets fall back", () => {
    const bridge = { x: 100, y: 100, width: 100, height: 50 }, zone = { state: "town_outskirts" };
    assert(window.DustAudioSystem.musicStateAt(zone, { x: 100, y: 100 }, bridge, null) === "river_crossing", "enter");
    assert(window.DustAudioSystem.musicStateAt(zone, { x: 15, y: 100 }, bridge, "river_crossing") === "river_crossing" &&
      window.DustAudioSystem.musicStateAt(zone, { x: 15, y: 100 }, bridge, null) === "town_outskirts", "hysteresis");
    const music = new window.DustMusic.MusicManager(new window.DustAudioSettings.AudioSettings(storage()),
      manifest, () => new FakeAudio());
    music.request("duel", "town_day");
    assert(music.incoming.id === "town_day", "fallback");
    music.destroy();
  });
  document.getElementById("results").textContent = results.join("\n");
})();
