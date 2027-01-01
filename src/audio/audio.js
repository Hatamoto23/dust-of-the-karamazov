/* One page-wide audio controller, retained across Phaser scene restarts. */
(function () {
  "use strict";
  function zoneAt(zones, point) {
    return zones.find((z) => z.width && point.x >= z.x && point.x < z.x + z.width &&
      point.y >= z.y && point.y < z.y + z.height) || zones[zones.length - 1];
  }
  function musicStateAt(zone, point, bridge, previousState) {
    // A wider exit boundary keeps the river theme stable near the crossing.
    const margin = previousState === "river_crossing" ? 100 : 70;
    if (bridge && point.x >= bridge.x - margin && point.x < bridge.x + bridge.width + margin &&
      point.y >= bridge.y - margin && point.y < bridge.y + bridge.height + margin) return "river_crossing";
    return zone.state;
  }
  function duelActive(combat, total) {
    if (combat.ended) return false;
    if (combat.outlaws.some((outlaw) => typeof outlaw.id === "string" &&
      outlaw.id.startsWith("mission:") && outlaw.health > 0)) return true;
    // The existing encounter stays in free play after its final defeat.
    return combat.encounter.activated && (combat.encounter.spawned < total ||
      combat.outlaws.some((outlaw) => typeof outlaw.id !== "string" && outlaw.health > 0));
  }
  class AudioSystem {
    constructor({ makeAudio } = {}) {
      this.settings = new window.DustAudioSettings.AudioSettings();
      this.music = new window.DustMusic.MusicManager(this.settings, window.DustAudioManifest, makeAudio);
      this.channels = new window.DustAudioChannels.AudioChannels(this.settings, window.DustAudioManifest, makeAudio);
      this.zone = "outskirts";
      this.zoneState = "town_outskirts";
      this.duel = false;
      this.pendingState = null;
      this.pendingMs = 0;
      this.canToggleMute = () => false;
      this.override = null;
      this.destroyed = false;
      this.ducked = false;
      this.gain = 1;
      this.suspensions = new Set();
      this.listeners = [];
      const listen = (target, type, fn, options) => {
        target.addEventListener(type, fn, options);
        this.listeners.push(() => target.removeEventListener(type, fn, options));
      };
      const unlock = () => { this.music.unlock(); this.channels.unlock(); };
      for (const event of ["pointerdown", "pointerup", "keydown", "touchend"]) listen(window, event, unlock, true);
      listen(window, "keydown", (event) => this.handleMuteKey(event));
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

    setInputGuard(canToggle) { this.canToggleMute = canToggle; }

    handleMuteKey(event) {
      if (event.code !== "KeyM" || event.repeat || event.isComposing || event.altKey || event.shiftKey ||
        event.ctrlKey || event.metaKey || !this.canToggleMute() ||
        (event.target && event.target.closest &&
          event.target.closest("input, textarea, select, button, [contenteditable], [role=dialog]"))) return;
      event.preventDefault();
      this.settings.set({ musicMuted: !this.settings.values.musicMuted });
    }

    setContext(zone, state, duel) {
      duel = Boolean(duel);
      if (this.zone === zone && this.zoneState === state && this.duel === duel && this.music.requested) return;
      const wasDuel = this.duel, previousState = this.zoneState;
      this.zone = zone;
      this.zoneState = state;
      this.duel = duel;
      if (wasDuel !== duel || !this.music.requested) {
        this.pendingState = null;
        this.selectMusic(duel ? window.DustAudioManifest.timing.duelInMs :
          wasDuel ? window.DustAudioManifest.timing.duelOutMs : undefined);
      } else if (!duel && previousState !== state) {
        this.pendingState = state;
        this.pendingMs = 0;
      }
    }
    selectMusic(duration = window.DustAudioManifest.timing.crossfadeMs) {
      const state = this.duel ? "duel" : this.override || this.zoneState;
      this.music.request(state, state === this.zoneState ? null : this.zoneState, duration);
    }
    setDucked(value) { this.ducked = Boolean(value); }
    update(delta) {
      if (!Number.isFinite(delta) || delta <= 0) return;
      const timing = window.DustAudioManifest.timing;
      if (this.pendingState && !this.duel) {
        this.pendingMs += delta;
        if (this.pendingMs >= timing.settleMs) {
          this.pendingState = null;
          this.selectMusic();
        }
      }
      this.music.update(delta);
      const target = this.ducked ? timing.duckGain : 1;
      const next = this.gain + Math.sign(target - this.gain) *
        Math.min(Math.abs(target - this.gain), delta * (1 - timing.duckGain) / timing.duckMs);
      if (next !== this.gain) {
        this.gain = next;
        this.music.setGain(next);
        this.channels.setGain(next);
      }
    }

    debugKey(event) {
      if (!event.altKey || !event.shiftKey || event.ctrlKey || event.metaKey || event.repeat ||
        (event.target && event.target.closest && event.target.closest(".audio-settings"))) return;
      const states = ["town_day", "residential_day", "town_outskirts", "river_crossing", "duel"];
      const match = /^Digit([0-5])$/.exec(event.code);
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
        console.info("Audio state", { zone: this.zone, duel: this.duel, override: this.override,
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
  window.DustAudioSystem = { AudioSystem, zoneAt, musicStateAt, duelActive };
})();
