/* One page-wide audio controller, retained across Phaser scene restarts. */
(function () {
  "use strict";
  function zoneAt(zones, point) {
    return zones.find((z) => z.width && point.x >= z.x && point.x < z.x + z.width &&
      point.y >= z.y && point.y < z.y + z.height) || zones[zones.length - 1];
  }
  class AudioSystem {
    constructor() {
      this.settings = new window.DustAudioSettings.AudioSettings();
      this.music = new window.DustMusic.MusicManager(this.settings);
      this.channels = new window.DustAudioChannels.AudioChannels(this.settings);
      this.zone = "outskirts";
      this.zoneState = "town_outskirts";
      this.tense = false;
      this.override = null;
      this.destroyed = false;
      this.suspensions = new Set();
      this.listeners = [];
      const listen = (target, type, fn, options) => {
        target.addEventListener(type, fn, options);
        this.listeners.push(() => target.removeEventListener(type, fn, options));
      };
      const unlock = () => { this.music.unlock(); this.channels.unlock(); };
      for (const event of ["pointerdown", "pointerup", "keydown", "touchend"]) listen(window, event, unlock, true);
      listen(document, "visibilitychange", () => this.setSuspended("visibility", document.hidden));
      listen(window, "pagehide", (event) => event.persisted ? this.setSuspended("page", true) : this.destroy());
      listen(window, "pageshow", () => {
        this.setSuspended("page", false);
        this.setSuspended("visibility", document.hidden);
      });
      this.debug = new URLSearchParams(window.location.search).get("audioDebug") === "1";
      if (this.debug) listen(window, "keydown", (event) => this.debugKey(event));
      if (document.hidden) this.setSuspended("visibility", true);
    }

    setSuspended(reason, value) {
      if (value) this.suspensions.add(reason);
      else this.suspensions.delete(reason);
      const suspended = this.suspensions.size > 0;
      this.music.setSuspended(suspended);
      this.channels.setSuspended(suspended);
    }

    setContext(zone, state, tense) {
      if (this.zone === zone && this.zoneState === state && this.tense === tense && this.music.requested) return;
      this.zone = zone;
      this.zoneState = state;
      this.tense = tense;
      this.selectMusic();
    }
    selectMusic() {
      const state = this.override || (this.tense ? "tense" : this.zoneState);
      this.music.request(state, state === this.zoneState ? null : this.zoneState);
    }
    update(delta) { this.music.update(delta); }

    debugKey(event) {
      if (!event.altKey || !event.shiftKey || event.ctrlKey || event.metaKey || event.repeat ||
        (event.target && event.target.closest && event.target.closest(".audio-settings"))) return;
      const states = ["town_day", "town_outskirts", "tense", "duel"];
      const match = /^Digit([0-4])$/.exec(event.code);
      if (match) {
        this.override = Number(match[1]) ? states[Number(match[1]) - 1] : null;
        this.selectMusic();
      } else if (event.code === "KeyM") {
        this.settings.set({ musicMuted: !this.settings.values.musicMuted });
      } else if (event.code === "KeyX") {
        const available = states.filter((id) => {
          const src = window.DustAudioManifest.music[id].src;
          return window.DustAudioManifest.validAudioPath(src) && !this.music.failed.has(src);
        });
        if (available.length > 1) {
          const current = this.music.active && this.music.active.id || this.override;
          this.override = available[(available.indexOf(current) + 1) % available.length];
          this.selectMusic();
        } else console.info("Crossfade needs two configured music tracks.");
      } else if (event.code === "KeyI") {
        console.info("Audio state", { zone: this.zone, tense: this.tense, override: this.override,
          requested: this.music.requested, active: this.music.active && this.music.active.id,
          settings: { ...this.settings.values } });
      } else return;
      event.preventDefault();
    }
    destroy() {
      if (this.destroyed) return;
      this.destroyed = true;
      for (const remove of this.listeners) remove();
      this.listeners.length = 0;
      this.music.destroy();
      this.channels.destroy();
    }
  }
  window.DustAudioSystem = { AudioSystem, zoneAt };
})();
