/* Streaming music with at most two voices and a queued latest destination. */
(function () {
  "use strict";
  const FADE_MS = 1800;

  class MusicManager {
    constructor(settings, manifest = window.DustAudioManifest, makeAudio = () => new Audio()) {
      this.settings = settings;
      this.manifest = manifest;
      this.makeAudio = makeAudio;
      this.active = null;
      this.incoming = null;
      this.fade = null;
      this.requested = null;
      this.fallback = null;
      this.failed = new Set();
      this.cache = new Map();
      this.unlocked = false;
      this.suspended = false;
      this.destroyed = false;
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

    request(state, fallback = null) {
      if (this.destroyed || (state === this.requested && fallback === this.fallback)) return;
      this.requested = state;
      this.fallback = fallback;
      this.reconcile();
    }

    reconcile() {
      if (this.destroyed) return;
      const track = this.resolve();
      if (!track) {
        if (this.incoming && !this.fade) { this.release(this.incoming); this.incoming = null; }
        return; // A missing theme never interrupts a valid current track.
      }
      if (this.incoming) {
        if (this.fade && this.active && this.active.src === track.src) {
          const previous = this.active;
          this.active = this.incoming;
          this.incoming = previous;
          this.fade = { elapsed: this.incoming.level * FADE_MS, from: 1 };
          return;
        }
        if (this.incoming.src === track.src) {
          this.incoming.id = track.id;
          this.incoming.audio.loop = track.loop !== false;
          return;
        }
        if (this.fade) return;
        this.release(this.incoming);
        this.incoming = null;
      }
      if (this.active && this.active.src === track.src) {
        this.active.id = track.id;
        this.active.audio.loop = track.loop !== false;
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
          this.fade = { elapsed: 0, from: this.active ? this.active.level : 0 };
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
      if (!this.fade || this.suspended || !Number.isFinite(delta) || delta <= 0) return;
      this.fade.elapsed = Math.min(FADE_MS, this.fade.elapsed + delta);
      const t = this.fade.elapsed / FADE_MS;
      if (this.active) this.active.level = this.fade.from * (1 - t);
      if (this.incoming) this.incoming.level = t;
      this.applyVolumes();
      if (t >= 1) {
        this.release(this.active);
        this.active = this.incoming;
        this.incoming = null;
        this.fade = null;
        this.reconcile();
      }
    }

    applyVolumes() {
      for (const voice of [this.active, this.incoming]) {
        if (voice) voice.audio.volume = Math.max(0, Math.min(1, voice.level * this.settings.volume("music")));
      }
    }

    setSuspended(value) {
      if (this.suspended === value || this.destroyed) return;
      this.suspended = value;
      if (value) {
        this.pause(this.active);
        this.pause(this.incoming);
      } else if (this.unlocked) {
        this.start(this.active);
        this.start(this.incoming);
      }
    }

    fail(voice, reason) {
      if (voice !== this.active && voice !== this.incoming) {
        this.failed.add(voice.src);
        this.dispose(voice);
        return;
      }
      this.failed.add(voice.src);
      console.warn("Music unavailable:", voice.id, reason);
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
      this.active = this.incoming = this.fade = null;
    }
  }
  window.DustMusic = { MusicManager, FADE_MS };
})();
