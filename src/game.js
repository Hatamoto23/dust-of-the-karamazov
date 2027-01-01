/* Field scene. Classic script so the game also runs from file://. */
(function () {
  "use strict";

  const startup = document.getElementById("startup");
  const pauseButton = document.getElementById("pause-button");
  const journalButton = document.getElementById("journal-button");
  const status = document.getElementById("status");
  const coordinates = document.getElementById("coordinates");

  if (!window.Phaser) {
    document.getElementById("game-menu").hidden = true;
    startup.textContent = "Phaser could not be loaded. Check your internet connection and reload the page.";
    return;
  }

  const audio = new window.DustAudioSystem.AudioSystem();
  const audioPanel = new window.DustAudioUI.AudioPanel(audio.settings, document.querySelector(".audio-settings"));
  const FIELD = window.DustWorld.FIELD;
  const VIEW = { width: 960, height: 540, zoom: 1.5 };
  const store = new window.DustSaves.SaveStore();
  // Kept outside the scene so a retry can retain story decisions.
  const missions = window.DustMissions.create();
  const STATES = window.DustMenus.STATES;
  let field = null, pending = null;
  const context = () => field && ({ bounds: FIELD, navigation: field.combat.navigation,
    balance: window.DustCombat.BALANCE, rules: window.DustEncounter.RULES,
    civilians: window.DustWorld.CIVILIANS, zones: window.DustWorld.ZONES });
  const menus = new window.DustMenus.Menus({
    stateChanged(state) {
      if (field) field.applyMenuState(state);
      audio.setDucked(state !== STATES.PLAYING && Boolean(field && !field.titleView));
    },
    canPause: () => Boolean(field && !field.combat.ended),
    journal: () => missions.journal(),
    dialogueKey: (event) => { if (field) field.conversations.key(event); },
    slots: () => context() ? store.list(context()) : [],
    latest: () => context() ? store.latest(context()) : null,
    read: (slot) => context() ? store.read(slot, context()) : { status: "unavailable" },
    prepare(data) {
      if (!field) throw new Error("The field is not ready.");
      window.DustSaves.validate(data, context());
      field.civilians.prepareRestore(data.civilians);
    },
    save(slot) {
      if (!field || field.combat.ended) throw new Error("No active game.");
      store.write(slot, field.capture(), context());
    },
    start(snapshot) {
      missions.restore(snapshot && snapshot.missions);
      pending = { play: true, snapshot }; field.scene.restart();
    },
    title() { pending = { play: false, snapshot: null }; field.scene.restart(); },
    resetAudio: () => audio.settings.set(window.DustAudioSettings.DEFAULTS),
    zoneName: (id) => ({ town: "Dry Springs", residential: "Residential", outskirts: "Outskirts" })[id] || id
  });
  audio.setInputGuard(() => menus.playing && !menus.busy);
  const pause = () => menus.openPause();
  const journal = () => menus.openJournal();
  pauseButton.addEventListener("click", pause);
  journalButton.addEventListener("click", journal);
  function syncMusicContext(scene) {
    const zone = window.DustAudioSystem.zoneAt(window.DustWorld.ZONES, scene.player);
    const state = window.DustAudioSystem.musicStateAt(zone, scene.player, scene.layout.bridge, audio.zoneState);
    audio.setContext(zone.id, state, window.DustAudioSystem.duelActive(scene.combat, window.DustEncounter.RULES.total));
  }

  function drawEncounterZone(scene) {
    const z = window.DustEncounter.TRIGGER_ZONE;
    const marker = scene.add.graphics().setDepth(0);
    marker.fillStyle(0xdca94d, .22).fillRect(z.x, z.y, z.width, z.height);
    marker.lineStyle(2, 0xffd17a, .95).strokeRect(z.x, z.y, z.width, z.height);
    scene.add.text(z.x + z.width / 2, z.y - 3, "OUTLAW TERRITORY", {
      fontFamily: "Arial, sans-serif", fontSize: "10px", fontStyle: "bold",
      color: "#ffe1a0", backgroundColor: "#35251b", padding: { x: 4, y: 2 }
    }).setOrigin(.5, 1).setDepth(1);
  }

  function canvasOf(width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    return canvas;
  }
  function rect(ctx, color, x, y, w, h) {
    ctx.fillStyle = color; ctx.fillRect(x, y, w, h);
  }
  function polygon(ctx, color, points) {
    ctx.fillStyle = color; ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath(); ctx.fill();
  }

  function outlawArt(direction, step) {
    const canvas = canvasOf(24, 30);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#735139";
    ctx.beginPath();
    ctx.ellipse(12, 25, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(12, 14);
    const angle = { down: 0, left: Math.PI / 2, up: Math.PI, right: -Math.PI / 2 }[direction];
    ctx.rotate(angle);
    const stride = step ? 2 : 0;
    rect(ctx, "#49352a", -6, 7 + stride, 5, 5);
    rect(ctx, "#49352a", 1, 7 - stride, 5, 5);
    rect(ctx, "#45404a", -6, 4 + stride, 5, 6);
    rect(ctx, "#45404a", 1, 4 - stride, 5, 6);
    rect(ctx, "#5e3d29", -8, -3, 16, 11);
    rect(ctx, "#70433b", -7, -4, 14, 11);
    rect(ctx, "#98584a", -5, -3, 10, 8);
    rect(ctx, "#8b4e2c", -1, 0, 2, 7);
    rect(ctx, "#e0a367", -10, -1, 3, 5);
    rect(ctx, "#e0a367", 7, -1, 3, 5);
    rect(ctx, "#a43f34", -6, -6, 12, 4);
    rect(ctx, "#d46a4b", -4, -5, 8, 2);
    // Hat brim and crown form the cowboy's top-down silhouette.
    polygon(ctx, "#64452f", [[-10,-9],[-6,-12],[6,-12],[10,-9],[10,-5],[6,-2],[-6,-2],[-10,-5]]);
    polygon(ctx, "#60504a", [[-9,-9],[-5,-11],[5,-11],[9,-8],[8,-5],[4,-3],[-5,-3],[-9,-5]]);
    rect(ctx, "#8a5937", -5, -10, 10, 6);
    rect(ctx, "#827066", -4, -11, 8, 5);
    rect(ctx, "#bb8650", -3, -9, 6, 1);
    ctx.restore();
    return canvas;
  }

  class FieldScene extends Phaser.Scene {
    constructor() {
      super("field");
    }

    preload() {
      if (!this.textures.exists("player-cowboy")) {
        this.load.spritesheet("player-cowboy", window.CowboyAtlas, { frameWidth: 68, frameHeight: 68 });
      }
    }

    create() {
      this.sessionTime = 0;
      this.titleView = true;
      // Textures survive scene restarts, so generate each only once.
      if (!this.textures.exists("world-solid")) {
        this.textures.addCanvas("world-solid", canvasOf(1, 1));
        ["up", "down", "left", "right"].forEach((direction) => {
          [0, 1].forEach((step) => {
            this.textures.addCanvas("outlaw-" + direction + "-" + step, outlawArt(direction, step));
          });
        });
        // The invisible body retains the original physics and combat coordinates.
        this.textures.addCanvas("player-body", canvasOf(24, 30));
      }
      this.physics.world.setBounds(0, 0, FIELD.width, FIELD.height);
      this.layout = window.DustWorld.build();
      this.worldArt = window.DustWorldArt.create(this, this.layout);
      drawEncounterZone(this);
      const solids = this.physics.add.staticGroup();
      for (const r of this.layout.solids) {
        solids.create(r.x + r.width / 2, r.y + r.height / 2, "world-solid")
          .setDisplaySize(r.width, r.height).setVisible(false).refreshBody();
      }

      this.facing = "south";
      this.player = this.physics.add.sprite(FIELD.startX, FIELD.startY, "player-body").setVisible(false);
      this.player.body.setSize(12, 10);
      this.player.body.setOffset(6, 17);
      this.player.setCollideWorldBounds(true);
      this.player.setDepth(FIELD.startY + 15);
      this.playerVisual = new window.CowboyVisual(this, this.player);
      this.lastPointer = { x: this.input.activePointer.x, y: this.input.activePointer.y };
      this.physics.add.collider(this.player, solids);
      this.keys = this.input.keyboard.addKeys("W,A,S,D");
      this.lastReadout = 0;

      const camera = this.cameras.main;
      camera.setBounds(0, 0, FIELD.width, FIELD.height);
      camera.setZoom(VIEW.zoom);
      camera.startFollow(this.player, true, 1, 1);

      this.combat = new window.DustCombat.Combat(this, this.player, this.layout.occluders, solids,
        FIELD, Math.random, this.layout.solids);
      this.npcProfiles = new window.DustNpcProfiles.ProfileManager(window.DustWorld.CIVILIANS.map((p) => p.npcId));
      this.civilians = new window.DustCivilians.Civilians(this, window.DustWorld.CIVILIANS,
        this.combat.navigation, solids, this.player);
      this.conversations = new window.DustDialogue.Conversation(this.npcProfiles, () => menus.closeDialogue(),
        window.DustDialogue.UI_CONFIG);
      this.combat.onNoise = (point, now) => this.civilians.react(point, now);
      this.combat.onMissionDefeat = (id) => missions.defeat(id);
      this.missionMarker = this.add.graphics().setDepth(2);
      this.missionPrompt = document.getElementById("mission-prompt");
      this.missionNextTry = 0;
      this.missionMarkerKey = "";
      this.questUI = new window.DustQuestUI.QuestUI(missions, window.DustWorld, this.layout);
      this.resolveMissionNpc = (id) => this.civilians.get(id)?.sprite || null;
      this.pickupVisuals = new window.DustPickupVisuals.AmmoPickupVisuals(this);
      field = this;
      const request = pending;
      pending = null;
      if (request && request.play) {
        this.titleView = false;
        if (request.snapshot) {
          const saved = request.snapshot;
          this.player.setPosition(saved.player.x, saved.player.y);
          this.player.body.reset(saved.player.x, saved.player.y);
          this.facing = saved.player.facing;
          this.combat.restore(saved.combat, this.sessionTime);
          this.npcProfiles.restore(saved.npcDialogue);
          this.civilians.restore(saved.civilians, this.sessionTime);
        } else if (request.retry) {
          this.npcProfiles.restore(request.npcDialogue);
        }
        menus.transition(STATES.PLAYING);
        if (request.snapshot) menus.notify("Game Loaded");
      } else {
        this.applyMenuState(STATES.TITLE);
      }
      syncMusicContext(this);

      const canvas = this.game.canvas;
      canvas.tabIndex = 0;
      canvas.setAttribute("aria-label", "Dry Springs game field. Use W A S D to move.");
      const focusField = function () { canvas.focus({ preventScroll: true }); };
      const reset = () => {
        if (menus.busy) return;
        menus.busy = true;
        missions.retry();
        pending = { play: true, retry: true, npcDialogue: this.npcProfiles.snapshot() };
        this.scene.restart();
      };
      const clearKeys = () => this.input.keyboard.resetKeys();
      const pauseAudio = () => audio.setSuspended("scene", true);
      const resumeAudio = () => audio.setSuspended("scene", false);
      this.events.on(Phaser.Scenes.Events.PAUSE, pauseAudio);
      this.events.on(Phaser.Scenes.Events.RESUME, resumeAudio);
      const retry = document.getElementById("retry");
      retry.addEventListener("click", reset);
      window.addEventListener("blur", clearKeys);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, function () {
        this.events.off(Phaser.Scenes.Events.PAUSE, pauseAudio);
        this.events.off(Phaser.Scenes.Events.RESUME, resumeAudio);
        resumeAudio();
        this.civilians.destroy();
        this.conversations.destroy();
        this.worldArt.destroy();
        this.pickupVisuals.destroy();
        this.questUI.destroy();
        retry.removeEventListener("click", reset);
        document.getElementById("game-over").hidden = true;
        window.removeEventListener("blur", clearKeys);
        if (field === this) field = null;
      }, this);
      startup.hidden = true;
      status.textContent = "On foot";
      this.writeCoordinates();
      menus.ready();
      if (menus.playing) focusField();
    }

    canPlay() { return menus.playing && !menus.busy; }

    capture() {
      const zone = window.DustAudioSystem.zoneAt(window.DustWorld.ZONES, this.player);
      return { player: { x: this.player.x, y: this.player.y, facing: this.facing }, zone: zone.id,
        combat: this.combat.snapshot(this.sessionTime), missions: missions.save(), civilians: this.civilians.snapshot(this.sessionTime),
        npcDialogue: this.npcProfiles.snapshot() };
    }

    missionResult(result) {
      if (!result) return;
      for (const effect of result.effects) this.npcProfiles.storyEffect(effect, result.effectKey);
      menus.notify(result.message);
    }

    updateMission(now) {
      let c = missions.current();
      if (!this.combat.ended && c && c.step.type === "go" &&
        Math.hypot(this.player.x - c.step.x, this.player.y - c.step.y) <= c.step.r) {
        this.missionResult(missions.complete("go")); c = missions.current();
      }
      if (!this.combat.ended && c && c.step.type === "fight") {
        const encounter = missions.state.encounter;
        if (encounter && encounter.defeated.length === encounter.ids.length) {
          this.combat.removeMission(encounter.ids);
          this.missionResult(missions.complete("fight")); c = missions.current();
        } else if (!encounter && now >= this.missionNextTry &&
          Math.hypot(this.player.x - c.step.x, this.player.y - c.step.y) <= 110) {
          const ids = missions.plannedIds();
          const occupied = this.civilians.people.map((p) => p.sprite);
          if (this.combat.spawnMission(ids, c.step, occupied)) {
            missions.startFight(ids);
            menus.notify("Encounter started");
          } else this.missionNextTry = now + 500;
        }
      }
      const step = c && c.step;
      const located = !this.combat.ended && step && ["go", "inspect", "fight"].includes(step.type) &&
        !(step.type === "fight" && missions.state.encounter);
      const markerKey = located ? step.x + "," + step.y : "";
      this.missionMarker.setVisible(Boolean(located));
      if (markerKey !== this.missionMarkerKey) {
        this.missionMarker.clear();
        this.missionMarkerKey = markerKey;
        if (located) {
          this.missionMarker.lineStyle(2, 0xf0c574, .9).strokeCircle(step.x, step.y + 7, 15);
          this.missionMarker.lineStyle(1, 0xf0c574, .45).strokeCircle(step.x, step.y + 7, 22);
        }
      }
      const inspect = located && step.type === "inspect" &&
        Math.hypot(this.player.x - step.x, this.player.y - step.y) <= step.r &&
        this.combat.navigation.clearSegment(this.player, step);
      this.missionPrompt.hidden = !inspect;
      if (inspect) {
        const camera = this.cameras.main;
        const x = (step.x - camera.worldView.x) * camera.zoom / camera.width * 100;
        const y = (step.y - 20 - camera.worldView.y) * camera.zoom / camera.height * 100;
        this.missionPrompt.textContent = "[E] Examine tracks";
        this.missionPrompt.style.left = Math.max(12, Math.min(88, x)) + "%";
        this.missionPrompt.style.top = Math.max(7, Math.min(92, y)) + "%";
      }
      return inspect ? step : null;
    }

    openMissionDialogue(step, target, portrait) {
      const c = missions.current(), token = c && c.mission.id + ":" + missions.state.step;
      if (!c || !menus.openDialogue()) return false;
      const node = { line: missions.line(step), options: step.options };
      const opened = this.conversations.openScripted(target, node, portrait, (answer) => {
        const current = missions.current();
        if (!current || current.mission.id + ":" + missions.state.step !== token) return;
        this.missionResult(step.options ? missions.choose(answer) : missions.complete(step.type));
      });
      if (!opened) menus.closeDialogue();
      return opened;
    }

    applyMenuState(state) {
      const camera = this.cameras.main;
      if (state === STATES.TITLE) this.titleView = true;
      if (state === STATES.PLAYING) this.titleView = false;
      this.playerVisual.sprite.setVisible(!this.titleView);
      for (const person of this.civilians.people) person.sprite.setVisible(!this.titleView);
      this.input.keyboard.resetKeys();
      this.player.setVelocity(0, 0);
      this.missionMarker.setVisible(false);
      this.missionPrompt.hidden = true;
      this.questUI.visible(state === STATES.PLAYING);
      if (state !== STATES.DIALOGUE) this.conversations.close(false);
      if (state === STATES.PLAYING && !this.combat.ended) {
        this.physics.world.resume();
        this.playerVisual.sprite.anims.resume();
        camera.startFollow(this.player, true, 1, 1);
      } else {
        this.physics.world.pause();
        this.playerVisual.sprite.anims.pause();
        this.civilians.clearInteraction();
        this.combat.leave();
        if (this.titleView) { camera.stopFollow(); camera.centerOn(400, 310); }
      }
      pauseButton.disabled = state !== STATES.PLAYING;
      journalButton.disabled = state !== STATES.PLAYING;
      audio.setDucked(state !== STATES.PLAYING && !this.titleView);
      if (state === STATES.PLAYING) this.game.canvas.focus({ preventScroll: true });
    }

    writeCoordinates() {
      const x = String(Math.round(this.player.x)).padStart(4, "0");
      const y = String(Math.round(this.player.y)).padStart(4, "0");
      coordinates.textContent = "X " + x + " / Y " + y;
    }

    update(time, delta) {
      if (!this.player) return;
      audio.update(delta);
      if (menus.state === STATES.DIALOGUE) {
        if (!this.conversations.active) menus.closeDialogue();
        else if (this.conversations.active.id && !this.civilians.get(this.conversations.active.id)) this.conversations.close();
        else this.conversations.update(delta);
        return;
      }
      if (!this.canPlay()) return;
      this.sessionTime += Number.isFinite(delta) ? Math.max(0, delta) : 0;
      const now = this.sessionTime;
      const controlsOff = this.combat.ended;
      const x = controlsOff ? 0 : Number(this.keys.D.isDown) - Number(this.keys.A.isDown);
      const y = controlsOff ? 0 : Number(this.keys.S.isDown) - Number(this.keys.W.isDown);
      const length = Math.hypot(x, y);
      if (length) {
        this.player.setVelocity(x / length * FIELD.speed, y / length * FIELD.speed);
        this.facing = window.CowboyDirectionFor(x, y, this.facing);
      } else {
        this.player.setVelocity(0, 0);
      }
      this.combat.update(now, delta, !missions.active());
      const inspect = this.updateMission(now);
      this.questUI.update(this.player, this.facing, this.resolveMissionNpc, delta);
      syncMusicContext(this);
      const target = this.civilians.update(now, this.player, !this.combat.ended);
      const talk = Phaser.Input.Keyboard.JustDown(this.civilians.talkKey);
      if (inspect && talk && menus.openDialogue()) {
        this.conversations.openScripted({ name: "Wagon tracks", roleLabel: "Investigation", mood: "—" },
          { line: missions.line(inspect) }, null, () => this.missionResult(missions.complete("inspect")));
        return;
      }
      if (target && talk) {
        const portrait = this.textures.get(target.sprite.texture.key).getSourceImage();
        const context = window.DustDialogue.worldContext(this);
        const current = missions.current(), step = current && current.step;
        if (step && step.npc === target.def.npcId) {
          const normal = this.combat.encounter;
          const busyTerritory = normal.activated && (normal.spawned < window.DustEncounter.RULES.total ||
            this.combat.outlaws.some((o) => typeof o.id === "number" && o.health > 0));
          if (step.type === "offer" && busyTerritory) {
            if (menus.openDialogue()) this.conversations.openScripted(this.npcProfiles.get(target.def.npcId),
              { line: "Finish the trouble in the territory first. Then we can speak of the wagon." }, portrait, () => {});
          } else this.openMissionDialogue(step, this.npcProfiles.get(target.def.npcId), portrait);
          return;
        }
        context.storyGreeting = missions.greeting(target.def.npcId);
        if (menus.openDialogue()) {
          if (!this.conversations.open(target.def.npcId, context, portrait)) menus.closeDialogue();
          return;
        }
      }
      this.worldArt.update(now);
      this.pickupVisuals.update(this.combat.ammoDrops.items, now);
      const pointer = this.input.activePointer;
      const pointerMoved = pointer.x !== this.lastPointer.x || pointer.y !== this.lastPointer.y;
      // Movement owns the walk direction. While standing, a moved cursor turns the idle pose.
      if (!length && pointerMoved && this.combat.aim && !this.combat.ended) {
        const dx = this.combat.aim.x - this.player.x;
        const dy = this.combat.aim.y - this.player.y;
        this.facing = window.CowboyDirectionFor(dx, dy, this.facing);
      }
      this.lastPointer.x = pointer.x;
      this.lastPointer.y = pointer.y;
      this.playerVisual.update(x, y, this.facing);
      const label = length ? "Walking" : "On foot";
      if (status.textContent !== label) status.textContent = label;
      if (now - this.lastReadout > 120) {
        this.writeCoordinates();
        this.lastReadout = now;
      }
    }
  }

  try {
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: "game",
      width: VIEW.width,
      height: VIEW.height,
      backgroundColor: "#b87950",
      pixelArt: true,
      roundPixels: true,
      render: { antialias: false, powerPreference: "low-power" },
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      physics: { default: "arcade", arcade: { debug: false } },
      scene: [FieldScene]
    });
    game.events.once(Phaser.Core.Events.DESTROY, () => {
      pauseButton.removeEventListener("click", pause);
      journalButton.removeEventListener("click", journal);
      menus.destroy(); audioPanel.destroy(); audio.destroy();
    });
  } catch (error) {
    pauseButton.removeEventListener("click", pause);
    journalButton.removeEventListener("click", journal);
    menus.destroy();
    document.getElementById("game-menu").hidden = true;
    audioPanel.destroy();
    audio.destroy();
    startup.hidden = false;
    startup.textContent = "The field could not start. Reload the page and check the browser console for details.";
    console.error(error);
  }
})();
