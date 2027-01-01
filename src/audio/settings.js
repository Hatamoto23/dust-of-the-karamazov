/* Audio preferences use their own storage key, independent of game saves. */
(function () {
  "use strict";
  const KEY = "dust-of-the-karamazovs.audio.v1";
  const DEFAULTS = Object.freeze({ master: .75, music: .65, sfx: .8, ambient: .55, musicMuted: false });
  const VOLUMES = ["master", "music", "sfx", "ambient"];

  function sanitize(input, base = DEFAULTS) {
    const result = { ...base };
    if (!input || typeof input !== "object") return result;
    for (const key of VOLUMES) {
      if (Number.isFinite(input[key])) result[key] = Math.max(0, Math.min(1, input[key]));
    }
    if (typeof input.musicMuted === "boolean") result.musicMuted = input.musicMuted;
    return result;
  }

  class AudioSettings {
    constructor(storage) {
      this.storage = storage;
      this.listeners = new Set();
      this.values = { ...DEFAULTS };
      try {
        if (storage === undefined) this.storage = window.localStorage;
        const saved = this.storage && this.storage.getItem(KEY);
        if (saved) this.values = sanitize(JSON.parse(saved));
      } catch (_) { /* Storage can be unavailable for local files or private browsing. */ }
    }
    set(changes) {
      this.values = sanitize(changes, this.values);
      try { if (this.storage) this.storage.setItem(KEY, JSON.stringify(this.values)); } catch (_) {}
      for (const listener of this.listeners) listener(this.values);
    }
    subscribe(listener) {
      this.listeners.add(listener);
      return () => this.listeners.delete(listener);
    }
    volume(category) {
      if (category === "music" && this.values.musicMuted) return 0;
      return this.values.master * (VOLUMES.includes(category) && category !== "master" ? this.values[category] : 1);
    }
  }
  window.DustAudioSettings = { AudioSettings, DEFAULTS, KEY, sanitize };
})();
