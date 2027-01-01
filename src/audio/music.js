/* Streaming music with at most two voices and interruptible crossfades. */
(function () {
  "use strict";
  const FADE_MS = window.DustAudioManifest.timing.crossfadeMs;

  class MusicManager {
    constructor(settings, manifest = window.DustAudioManifest, makeAudio = () => new Audio()) {
      this.settings = settings;
      this.manifest = manifest;
      this.makeAudio = makeAudio;
      this.active = null;
      this.incoming = null;
      this.retiring = null;
      this.retireFade = null;
      this.fade = null;
      this.requested = null;
      this.fallback = null;
      this.failed = new Set();
      this.cache = new Map();
      this.unlocked = false;
      this.suspended = false;
      this.destroyed = false;
      this.gain = 1;
      this.duration = FADE_MS;
      this.unsubscribe = settings.subscribe(() => this.applyVolumes());
    }

    resolve() {
      const seen = new Set();
      const visit = (id) => {
        if (!id || seen.has(id)) return null;
        seen.add(id);
        const track = this.manifest.music[id];
        if (!track) return null;
        if (this.manifest.validAudioPath(track.src) && !this.failed.has(track.src)) return { id, ...track };
        if (track.src && !this.manifest.validAudioPath(track.src)) {
          console.warn("Invalid music path for", id);
        }
        return visit(track.fallback);
      };
      return visit(this.requested) || visit(this.fallback);
    }

    request(state, fallback = null, duration = FADE_MS) {
      if (this.destroyed || (state === this.requested && fallback === this.fallback)) return;
      this.requested = state;
      this.fallback = fallback;
      this.duration = Number.isFinite(duration) && duration > 0 ? duration : FADE_MS;
      this.reconcile();
    }

    beginFade() {
      this.fade = { elapsed: 0, duration: this.duration, from: this.active ? this.active.level : 0,
        incomingFrom: this.incoming ? this.incoming.level : 0 };
    }

    reconcile() {
      if (this.destroyed) return;
      if (this.retiring) return; // Finish the short release, then use the latest request.
      if (this.fade && !this.incoming) this.fade = null;
      const track = this.resolve();
      if (!track) {
        if (this.incoming && this.active) {
          this.release(this.incoming); this.incoming = null; this.fade = null;
          this.active.level = 1; this.applyVolumes();
        } else if (this.incoming && !this.fade) { this.release(this.incoming); this.incoming = null; }
        return; // A missing theme never interrupts a valid current track.
      }
      if (this.incoming) {
        if (this.incoming.src === track.src) {
          this.incoming.id = track.id;
          this.incoming.audio.loop = track.loop !== false;
          return;
        }
        if (this.fade && this.active && this.active.src === track.src) {
          const previous = this.active;
          this.active = this.incoming;
          this.incoming = previous;
          this.beginFade();
          return;
        }
        // Release the quieter voice briefly before starting a third track.
        if (this.fade && (!this.active || this.incoming.level > this.active.level)) {
          this.retiring = this.active;
          this.active = this.incoming;
        } else {
          this.retiring = this.incoming;
        }
        this.incoming = null;
        this.fade = null;
        if (this.retiring && this.retiring.level > 0) {
          this.retireFade = { elapsed: 0, from: this.retiring.level };
          return;
        }
        this.release(this.retiring);
        this.retiring = null;
      }
      if (this.active && this.active.src === track.src) {
        this.active.id = track.id;
        this.active.audio.loop = track.loop !== false;
        if (this.active.level < 1 && this.unlocked && !this.suspended) this.beginFade();
        return;
      }
      let voice;
      try {
        voice = this.cache.get(track.src);
        if (voice) {
          voice.id = track.id;
          voice.audio.loop = track.loop !== false;
          this.incoming = voice;
          if (this.unlocked && !this.suspended) this.start(voice);
          return;
        }
        // Keep a small pool of paused tracks for revisits.
        if (this.cache.size >= 4) {
          const spare = [...this.cache.values()].find((v) => v !== this.active && v !== this.incoming);
          if (spare) this.dispose(spare);
        }
        const audio = this.makeAudio();
        voice = { audio, src: track.src, id: track.id, level: 0, pending: false, generation: 0 };
        voice.onError = () => this.fail(voice, "Audio file could not be loaded");
        voice.onEnded = () => this.ended(voice);
        audio.addEventListener("error", voice.onError);
        audio.addEventListener("ended", voice.onEnded);
        audio.preload = "auto";
        audio.loop = track.loop !== false;
        audio.volume = 0;
        this.cache.set(track.src, voice);
        this.incoming = voice;
        audio.src = track.src;
        if (this.unlocked && !this.suspended) this.start(voice);
      } catch (error) {
        if (voice) this.dispose(voice);
        this.incoming = null;
        this.failed.add(track.src);
        console.warn("Could not create music playback for", track.id, error);
        this.reconcile();
      }
    }

    start(voice) {
      if (!voice || voice.pending || !this.unlocked || this.suspended || this.destroyed) return;
      voice.pending = true;
      const generation = voice.generation;
      let play;
      try { play = voice.audio.play(); } catch (error) { play = Promise.reject(error); }
      Promise.resolve(play).then(() => {
        if (voice.generation !== generation) return;
        voice.pending = false;
        if (voice !== this.active && voice !== this.incoming) return;
        if (this.suspended) { voice.audio.pause(); return; }
        if (voice === this.incoming && !this.fade) {
          this.beginFade();
        } else if (voice === this.active && !this.incoming && !this.fade && voice.level < 1) {
          this.beginFade();
        }
      }).catch((error) => {
        if (voice.generation !== generation) return;
        voice.pending = false;
        if (voice !== this.active && voice !== this.incoming) return;
        if (error && error.name === "NotAllowedError") {
          this.unlocked = false; // Retry only on the next user interaction.
        } else if (!this.suspended) {
          this.fail(voice, error && error.message || "Playback failed");
        }
      });
    }

    unlock() {
      if (this.destroyed || this.suspended || this.unlocked) return;
      this.unlocked = true;
      this.start(this.active);
      this.start(this.incoming);
    }

    update(delta) {
      if (this.suspended || !Number.isFinite(delta) || delta <= 0) return;
      if (this.retiring && this.retireFade) {
        const duration = window.DustAudioManifest.timing.retargetMs;
        this.retireFade.elapsed = Math.min(duration, this.retireFade.elapsed + delta);
        this.retiring.level = this.retireFade.from * (1 - this.retireFade.elapsed / duration);
        this.applyVolumes();
        if (this.retireFade.elapsed >= duration) {
          this.release(this.retiring);
          this.retiring = this.retireFade = null;
          this.reconcile();
        }
        return;
      }
      if (!this.fade) return;
      this.fade.elapsed = Math.min(this.fade.duration, this.fade.elapsed + delta);
      const t = this.fade.elapsed / this.fade.duration;
      if (this.active) this.active.level = this.incoming ? this.fade.from * (1 - t) :
        this.fade.from + (1 - this.fade.from) * t;
      if (this.incoming) this.incoming.level = this.fade.incomingFrom + (1 - this.fade.incomingFrom) * t;
      this.applyVolumes();
      if (t >= 1) {
        if (this.incoming) {
          this.release(this.active);
          this.active = this.incoming;
          this.incoming = null;
        }
        this.fade = null;
        this.reconcile();
      }
    }

    applyVolumes() {
      for (const voice of [this.active, this.incoming, this.retiring]) {
        if (voice) voice.audio.volume = Math.max(0, Math.min(1, voice.level * this.settings.volume("music") * this.gain));
      }
    }

    setGain(gain) { this.gain = gain; this.applyVolumes(); }

    setSuspended(value) {
      if (this.suspended === value || this.destroyed) return;
      this.suspended = value;
      if (value) {
        this.pause(this.active);
        this.pause(this.incoming);
        this.pause(this.retiring);
      } else if (this.unlocked) {
        this.start(this.active);
        this.start(this.incoming);
        this.start(this.retiring);
      }
    }

    fail(voice, reason) {
      if (voice === this.retiring) {
        this.failed.add(voice.src);
        console.warn("Music unavailable:", voice.src, reason);
        this.dispose(voice);
        this.retiring = this.retireFade = null;
        this.reconcile();
        return;
      }
      if (voice !== this.active && voice !== this.incoming) {
        this.failed.add(voice.src);
        this.dispose(voice);
        return;
      }
      this.failed.add(voice.src);
      console.warn("Music unavailable:", voice.src, reason);
      if (voice === this.incoming) {
        this.dispose(voice);
        this.incoming = null;
        this.fade = null;
        if (this.active) this.active.level = 1;
      } else {
        this.dispose(voice);
        this.active = null;
        if (this.fade) this.fade.from = 0;
      }
      this.applyVolumes();
      this.reconcile();
    }

    ended(voice) {
      if (voice === this.retiring) {
        this.dispose(voice);
        this.retiring = this.retireFade = null;
        this.reconcile();
        return;
      }
      if (voice === this.active) { this.dispose(voice); this.active = null; }
      else if (voice === this.incoming) {
        this.dispose(voice);
        this.incoming = null;
        this.fade = null;
        if (this.active) this.active.level = 1;
        this.applyVolumes();
      }
    }

    pause(voice) {
      if (!voice) return;
      voice.generation++;
      voice.pending = false;
      voice.audio.pause();
    }

    release(voice) {
      if (!voice) return;
      this.pause(voice);
      voice.level = 0;
      voice.audio.volume = 0;
    }

    dispose(voice) {
      if (!voice) return;
      voice.generation++;
      this.cache.delete(voice.src);
      voice.audio.removeEventListener("error", voice.onError);
      voice.audio.removeEventListener("ended", voice.onEnded);
      voice.audio.pause();
      voice.audio.removeAttribute("src");
      voice.audio.load();
    }

    destroy() {
      this.destroyed = true;
      this.unsubscribe();
      for (const voice of [...this.cache.values()]) this.dispose(voice);
      this.active = this.incoming = this.retiring = this.fade = this.retireFade = null;
    }
  }
  window.DustMusic = { MusicManager, FADE_MS };
})();
