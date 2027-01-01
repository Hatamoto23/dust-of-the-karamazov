/* Independent ambient and one-shot SFX channels. No audio is created for missing assets. */
(function () {
  "use strict";
  class AudioChannels {
    constructor(settings, manifest = window.DustAudioManifest, makeAudio = () => new Audio()) {
      this.settings = settings;
      this.manifest = manifest;
      this.makeAudio = makeAudio;
      this.ambient = null;
      this.effects = new Set();
      this.unlocked = false;
      this.suspended = false;
      this.gain = 1;
      this.unsubscribe = settings.subscribe(() => this.applyVolumes());
    }

    create(src, category, loop) {
      if (!this.manifest.validAudioPath(src)) return null;
      try {
        const audio = this.makeAudio();
        const voice = { audio, src, category };
        voice.cleanup = () => this.remove(voice);
        voice.error = () => {
          console.warn("Audio unavailable:", src);
          this.remove(voice);
        };
        audio.addEventListener("error", voice.error);
        if (!loop) audio.addEventListener("ended", voice.cleanup);
        audio.loop = loop;
        audio.volume = this.settings.volume(category) * this.gain;
        audio.src = src;
        return voice;
      } catch (error) {
        console.warn("Could not create audio:", src, error);
        return null;
      }
    }

    play(voice) {
      if (!voice || !this.unlocked || this.suspended) return;
      try {
        Promise.resolve(voice.audio.play()).catch((error) => {
          if (error && error.name === "NotAllowedError") this.unlocked = false;
          else this.remove(voice);
        });
      } catch (_) { this.remove(voice); }
    }

    setAmbient(id) {
      const src = id && this.manifest.ambient[id];
      if (this.ambient && this.ambient.src === src) return;
      if (this.ambient) this.remove(this.ambient);
      if (!src) return;
      this.ambient = this.create(src, "ambient", true);
      this.play(this.ambient);
    }

    playSfx(id) {
      const src = this.manifest.sfx[id];
      if (!this.unlocked || this.suspended || !this.manifest.validAudioPath(src)) return false;
      if (this.effects.size >= 8) this.remove(this.effects.values().next().value);
      const voice = this.create(src, "sfx", false);
      if (!voice) return false;
      this.effects.add(voice);
      this.play(voice);
      return true;
    }

    applyVolumes() {
      for (const voice of [this.ambient, ...this.effects]) {
        if (voice) voice.audio.volume = this.settings.volume(voice.category) * this.gain;
      }
    }
    setGain(gain) { this.gain = gain; this.applyVolumes(); }
    unlock() {
      if (this.unlocked || this.suspended) return;
      this.unlocked = true;
      this.play(this.ambient);
    }
    setSuspended(value) {
      if (this.suspended === value) return;
      this.suspended = value;
      if (value) {
        if (this.ambient) this.ambient.audio.pause();
        for (const voice of [...this.effects]) this.remove(voice);
      } else this.play(this.ambient);
    }
    remove(voice) {
      if (!voice || voice.removed) return;
      voice.removed = true;
      if (this.ambient === voice) this.ambient = null;
      this.effects.delete(voice);
      voice.audio.removeEventListener("error", voice.error);
      voice.audio.removeEventListener("ended", voice.cleanup);
      voice.audio.pause();
      voice.audio.removeAttribute("src");
      voice.audio.load();
    }
    destroy() {
      this.unsubscribe();
      this.remove(this.ambient);
      for (const voice of [...this.effects]) this.remove(voice);
    }
  }
  window.DustAudioChannels = { AudioChannels };
})();
