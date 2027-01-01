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
    const music = new window.DustMusic.MusicManager(settings, window.DustAudioManifest, () => { created++; return new FakeAudio(); });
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
    music.unlock(); await flush(); music.update(1800);
    assert(music.active.id === "town_day" && voices[0].plays === 1, "first playback");
    music.request("town_day"); music.request("duel", "town_day");
    assert(voices.length === 1, "same or missing track reused");
    music.request("town_outskirts"); await flush(); music.update(900);
    assert(voices.length === 2 && music.incoming.audio.loop === false &&
      Math.abs(music.active.level - .5) < 1e-8, "crossfade");
    music.request("town_day"); music.update(900);
    assert(music.active.id === "town_day" && voices.length === 2, "reverse without restart");
    music.request("town_outskirts"); await flush(); music.update(1800);
    music.request("town_day"); await flush(); music.update(1800);
    assert(music.active.id === "town_day" && voices.length === 2, "revisit reuses loaded audio");
    music.destroy();
  });
  await test("Failed load keeps current music and uses fallback", async () => {
    const settings = new window.DustAudioSettings.AudioSettings(storage()), voices = [];
    const music = new window.DustMusic.MusicManager(settings, manifest, () => {
      const audio = new FakeAudio(); voices.push(audio); return audio;
    });
    music.request("town_day"); music.unlock(); await flush(); music.update(1800);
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
    music.unlock(); await flush(); music.update(1800);
    assert(music.active && voice.plays === 2, "gesture retry");
    music.destroy();
  });
  await test("Suspension pauses playback and freezes fades", async () => {
    const settings = new window.DustAudioSettings.AudioSettings(storage()), voices = [];
    const music = new window.DustMusic.MusicManager(settings, manifest, () => {
      const voice = new FakeAudio(); voices.push(voice); return voice;
    });
    music.request("town_day"); music.unlock(); await flush(); music.update(1800);
    music.request("town_outskirts"); await flush(); music.update(450);
    music.setSuspended(true); music.update(1000);
    assert(music.fade.elapsed === 450 && voices.every((v) => v.pauses === 1), "paused");
    music.setSuspended(false); await flush(); music.update(1350);
    assert(music.active.id === "town_outskirts", "resumed");
    music.destroy();
  });
  await test("Volumes and mute are independent across channels", async () => {
    const settings = new window.DustAudioSettings.AudioSettings(storage()), voices = [];
    const make = () => { const audio = new FakeAudio(); voices.push(audio); return audio; };
    const music = new window.DustMusic.MusicManager(settings, manifest, make);
    const channels = new window.DustAudioChannels.AudioChannels(settings, manifest, make);
    music.request("town_day"); music.unlock(); channels.unlock(); await flush(); music.update(1800);
    channels.setAmbient("wind"); channels.playSfx("click");
    settings.set({ master: .5, musicMuted: true, ambient: .4, sfx: .6 });
    assert(voices[0].volume === 0 && voices[1].volume === .2 && voices[2].volume === .3, "category volumes");
    settings.set({ master: 1, musicMuted: false, music: .7 });
    assert(voices[0].volume === .7 && voices[1].volume === .4 && voices[2].volume === .6, "master and unmute");
    music.destroy(); channels.destroy();
  });
  await test("Zone and tense contexts restore the zone after combat", () => {
    const audio = new window.DustAudioSystem.AudioSystem();
    audio.setContext("town", "town_day", false);
    assert(audio.music.requested === "town_day", "town");
    audio.setContext("town", "town_day", true);
    assert(audio.music.requested === "tense" && audio.music.fallback === "town_day", "tense fallback");
    audio.setContext("outskirts", "town_outskirts", false);
    assert(audio.music.requested === "town_outskirts", "outskirts restored");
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
  document.getElementById("results").textContent = results.join("\n");
})();
