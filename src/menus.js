/* One menu controller owns state transitions and routes keyboard input. */
(function () {
  "use strict";
  const STATES = Object.freeze({ TITLE: "TITLE", PLAYING: "PLAYING", PAUSED: "PAUSED",
    SETTINGS: "SETTINGS", SAVE_LOAD: "SAVE_LOAD", DIALOGUE: "DIALOGUE", JOURNAL: "JOURNAL" });
  const $ = (id) => document.getElementById(id);

  class Menus {
    constructor(actions) {
      this.actions = actions;
      this.state = STATES.TITLE; this.parent = STATES.TITLE; this.slotMode = "load";
      this.confirmation = null; this.busy = true; this.toastTimer = null; this.consumed = new Set();
      this.root = $("game-menu"); this.toastElement = $("menu-toast");
      this.pages = ["title", "paused", "settings", "slots", "confirm", "journal"];
      this.click = (event) => {
        const button = event.target.closest("button[data-action]");
        if (!button || button.disabled || this.busy) return;
        this.activate(button.dataset.action, button.dataset.slot);
      };
      this.keydown = (event) => this.handleKey(event);
      this.keyup = (event) => {
        if (this.consumed.delete(event.code) || this.state !== STATES.PLAYING) {
          event.stopImmediatePropagation();
        }
      };
      this.root.addEventListener("click", this.click);
      window.addEventListener("keydown", this.keydown, true);
      window.addEventListener("keyup", this.keyup, true);
      this.render();
    }

    get playing() { return this.state === STATES.PLAYING; }
    transition(state) {
      if (!Object.values(STATES).includes(state)) throw new Error("Unknown menu state.");
      this.state = state; this.confirmation = null;
      this.actions.stateChanged(state);
      this.render();
    }
    ready() { this.busy = false; this.render(); }
    start(snapshot = null) {
      if (this.busy) return;
      this.busy = true;
      this.actions.start(snapshot);
    }
    confirm(message, action) {
      this.confirmation = { message, action };
      this.render();
    }
    openPause() {
      if (this.playing && !this.busy && this.actions.canPause()) this.transition(STATES.PAUSED);
    }
    openDialogue() {
      if (!this.playing || this.busy || !this.actions.canPause()) return false;
      this.transition(STATES.DIALOGUE); return true;
    }
    closeDialogue() {
      if (this.state === STATES.DIALOGUE) this.transition(STATES.PLAYING);
    }
    openJournal() {
      if (!this.playing || this.busy || !this.actions.canPause()) return false;
      this.transition(STATES.JOURNAL); return true;
    }
    closeJournal() {
      if (this.state === STATES.JOURNAL) this.transition(STATES.PLAYING);
    }
    openSettings() {
      this.parent = this.state;
      this.transition(STATES.SETTINGS);
    }
    openSlots(mode) {
      this.parent = this.state; this.slotMode = mode;
      this.transition(STATES.SAVE_LOAD);
    }
    back() {
      if (this.confirmation) { this.confirmation = null; this.render(); return; }
      if (this.state === STATES.SETTINGS || this.state === STATES.SAVE_LOAD) this.transition(this.parent);
      else if (this.state === STATES.PAUSED) this.transition(STATES.PLAYING);
      else if (this.state === STATES.JOURNAL) this.closeJournal();
    }
    activate(action, slotValue) {
      if (this.busy) return;
      if (this.confirmation) {
        if (action === "confirm-yes") {
          const run = this.confirmation.action; this.confirmation = null; run();
        } else if (action === "back") this.back();
        return;
      }
      switch (action) {
        case "new": this.start(); break;
        case "continue": {
          const slot = this.actions.latest();
          if (slot) this.load(slot.slot); else { this.notify("No valid save found"); this.render(); }
          break;
        }
        case "load-menu": this.openSlots("load"); break;
        case "save-menu": if (this.state === STATES.PAUSED) this.openSlots("save"); break;
        case "settings": this.openSettings(); break;
        case "resume": this.back(); break;
        case "journal-close": this.closeJournal(); break;
        case "back": this.back(); break;
        case "reset-audio": this.actions.resetAudio(); this.notify("Audio defaults restored"); break;
        case "title":
          this.confirm("Return to the title? Unsaved progress will be lost.", () => {
            this.transition(STATES.TITLE); this.busy = true; this.actions.title();
          });
          break;
        case "slot": {
          const slot = Number(slotValue);
          if (!Number.isInteger(slot) || slot < 0 || slot > 2) return;
          if (this.slotMode === "load") this.load(slot);
          else this.save(slot);
          break;
        }
      }
    }
    save(slot) {
      if (this.parent !== STATES.PAUSED) return;
      const current = this.actions.slots()[slot];
      const write = () => {
        try {
          this.actions.save(slot);
          this.notify("Game Saved");
        } catch (error) { this.notify("Save Failed · " + error.message); }
        this.render();
      };
      if (current.status !== "empty") this.confirm("Overwrite " + window.DustSaves.slotName(slot) + "?", write);
      else write();
    }
    load(slot) {
      const read = this.actions.read(slot);
      if (read.status !== "valid") { this.notify(read.error || "No Save Found"); this.render(); return; }
      try { this.actions.prepare(read.data); }
      catch (error) { this.notify("Load Failed · " + error.message); return; }
      const run = () => this.start(read.data);
      if (this.state === STATES.SAVE_LOAD && this.parent === STATES.PAUSED) {
        this.confirm("Load this save? Current unsaved progress will be lost.", run);
      } else run();
    }
    notify(message) {
      clearTimeout(this.toastTimer);
      this.toastElement.textContent = message;
      this.toastElement.classList.remove("show");
      // Restart the short CSS transition when replacing a message.
      void this.toastElement.offsetWidth;
      this.toastElement.classList.add("show");
      this.toastTimer = setTimeout(() => this.toastElement.classList.remove("show"), 2600);
    }
    render() {
      const dialogue = this.state === STATES.DIALOGUE;
      this.root.hidden = this.playing || dialogue;
      document.body.classList.toggle("menu-open", !this.playing && !dialogue);
      for (const page of this.pages) $("menu-" + page).hidden = true;
      if (this.playing || dialogue) return;
      const page = this.confirmation ? "confirm" : ({
        TITLE: "title", PAUSED: "paused", SETTINGS: "settings", SAVE_LOAD: "slots", JOURNAL: "journal"
      })[this.state];
      $("menu-" + page).hidden = false;
      if (page === "journal") window.DustQuestUI.renderJournal($("journal-entries"), this.actions.journal());
      if (page === "confirm") $("confirm-message").textContent = this.confirmation.message;
      if (page === "title") {
        $("menu-title").querySelector('[data-action="new"]').disabled = this.busy;
        $("menu-continue").disabled = this.busy || !this.actions.latest();
      }
      if (page === "slots") {
        $("slots-title").textContent = this.slotMode === "save" ? "Save Game" : "Load Game";
        const slots = this.actions.slots();
        for (const slot of slots) {
          const row = $("slot-" + slot.slot), detail = row.querySelector(".slot-detail");
          const button = row.querySelector("button");
          if (slot.status === "valid") {
            const date = new Date(slot.data.timestamp).toLocaleString();
            detail.textContent = date + " · " + this.actions.zoneName(slot.data.zone) + " · HP " + slot.data.combat.health;
          } else detail.textContent = slot.status === "empty" ? "Empty slot" : slot.error || "Invalid save";
          button.textContent = this.slotMode === "save" ? "Save" : "Load";
          button.disabled = slot.status === "unavailable" || (this.slotMode === "load" && slot.status !== "valid");
        }
      }
      const first = $("menu-" + page).querySelector("button:not(:disabled), input:not(:disabled)");
      if (first) first.focus({ preventScroll: true });
    }
    handleKey(event) {
      if (this.state === STATES.DIALOGUE) {
        event.stopImmediatePropagation(); this.consumed.add(event.code);
        this.actions.dialogueKey(event); return;
      }
      if (this.playing) {
        if (event.code === "KeyJ" && !event.repeat && this.actions.canPause()) {
          event.preventDefault(); event.stopImmediatePropagation(); this.consumed.add(event.code); this.openJournal(); return;
        }
        if ((event.code === "Escape" || event.code === "KeyP") && !event.repeat && this.actions.canPause()) {
          event.preventDefault(); event.stopImmediatePropagation(); this.consumed.add(event.code); this.openPause();
        }
        return;
      }
      // Keep Phaser's keyboard listeners from receiving menu keys.
      event.stopImmediatePropagation();
      this.consumed.add(event.code);
      if (this.state === STATES.JOURNAL && event.code === "KeyJ") {
        event.preventDefault(); if (!event.repeat) this.closeJournal(); return;
      }
      if (event.repeat) { if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") event.preventDefault(); return; }
      if (event.key === "Escape" || (event.code === "KeyP" && this.state === STATES.PAUSED)) {
        event.preventDefault(); this.back(); return;
      }
      const target = document.activeElement;
      if (target && target.matches("input[type=range]") && ["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      const items = [...this.root.querySelectorAll("button:not(:disabled), input:not(:disabled)")]
        .filter((el) => !el.closest("[hidden]"));
      if (!items.length) return;
      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        const i = items.indexOf(target), step = event.key === "ArrowDown" ? 1 : -1;
        items[(i + step + items.length) % items.length].focus();
      } else if (event.key === "Enter" && target && target.tagName === "BUTTON") {
        event.preventDefault(); target.click();
      } else if (event.key === "Tab") {
        const i = items.indexOf(target);
        if (event.shiftKey && i <= 0) { event.preventDefault(); items[items.length - 1].focus(); }
        else if (!event.shiftKey && i === items.length - 1) { event.preventDefault(); items[0].focus(); }
      }
    }
    destroy() {
      clearTimeout(this.toastTimer);
      this.root.removeEventListener("click", this.click);
      window.removeEventListener("keydown", this.keydown, true);
      window.removeEventListener("keyup", this.keyup, true);
    }
  }
  window.DustMenus = { Menus, STATES };
})();
