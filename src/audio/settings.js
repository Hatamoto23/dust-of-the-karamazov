/* Audio preferences use their own storage key, independent of game saves. */
(function () {
  "use strict";
  const KEY = "dust-of-the-karamazovs.audio.v1";
  const DEFAULTS = Object.freeze({ master: .75, music: .4, sfx: .8, ambient: .55, musicMuted: false });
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
      this.storageError = "";
      this.listeners = new Set();
      this.values = { ...DEFAULTS };
      try {
        if (storage === undefined) this.storage = window.localStorage;
        if (!this.storage) throw new Error("Storage unavailable");
        const saved = this.storage && this.storage.getItem(KEY);
        if (saved) this.values = sanitize(JSON.parse(saved));
      } catch (_) { this.storageError = "Audio preferences could not be loaded. Defaults are in use."; }
    }
    set(changes) {
      this.values = sanitize(changes, this.values);
      try {
        if (!this.storage) throw new Error("Storage unavailable");
        this.storage.setItem(KEY, JSON.stringify(this.values));
        this.storageError = "";
      } catch (_) { this.storageError = "Audio preferences could not be saved on this browser."; }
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
