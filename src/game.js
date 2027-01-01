/* Field scene. Classic script so the game also runs from file://. */
(function () {
  "use strict";

  const startup = document.getElementById("startup");
  const restart = document.getElementById("restart");
  const status = document.getElementById("status");
  const coordinates = document.getElementById("coordinates");

  if (!window.Phaser) {
    startup.textContent = "Phaser could not be loaded. Check your internet connection and reload the page.";
    return;
  }

  const audio = new window.DustAudioSystem.AudioSystem();
  const audioPanel = new window.DustAudioUI.AudioPanel(audio.settings, document.querySelector(".audio-settings"));
  const FIELD = window.DustWorld.FIELD;
  const VIEW = { width: 960, height: 540, zoom: 1.5 };
  function syncMusicContext(scene) {
    const zone = window.DustAudioSystem.zoneAt(window.DustWorld.ZONES, scene.player);
    const combat = scene.combat;
    const tense = !combat.ended && combat.encounter.activated &&
      (combat.encounter.spawned < window.DustEncounter.RULES.total || combat.outlaws.some((o) => o.health > 0));
    audio.setContext(zone.id, zone.state, tense);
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
      this.civilians = new window.DustCivilians.Civilians(this, window.DustWorld.CIVILIANS,
        this.combat.navigation, solids, this.player);
      this.combat.onNoise = (point, now) => this.civilians.react(point, now);
      this.pickupVisuals = new window.DustPickupVisuals.AmmoPickupVisuals(this);
      syncMusicContext(this);

      const canvas = this.game.canvas;
      canvas.tabIndex = 0;
      canvas.setAttribute("aria-label", "Dry Springs game field. Use W A S D to move.");
      const focusField = function () { canvas.focus({ preventScroll: true }); };
      const reset = () => {
        this.scene.restart();
        focusField();
      };
      const clearKeys = () => this.input.keyboard.resetKeys();
      const pauseAudio = () => audio.setSuspended("scene", true);
      const resumeAudio = () => audio.setSuspended("scene", false);
      this.events.on(Phaser.Scenes.Events.PAUSE, pauseAudio);
      this.events.on(Phaser.Scenes.Events.RESUME, resumeAudio);
      restart.disabled = false;
      restart.addEventListener("click", reset);
      const retry = document.getElementById("retry");
      retry.addEventListener("click", reset);
      window.addEventListener("blur", clearKeys);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, function () {
        this.events.off(Phaser.Scenes.Events.PAUSE, pauseAudio);
        this.events.off(Phaser.Scenes.Events.RESUME, resumeAudio);
        resumeAudio();
        this.civilians.destroy();
        this.worldArt.destroy();
        this.pickupVisuals.destroy();
        restart.removeEventListener("click", reset);
        retry.removeEventListener("click", reset);
        document.getElementById("game-over").hidden = true;
        window.removeEventListener("blur", clearKeys);
      }, this);
      startup.hidden = true;
      status.textContent = "On foot";
      this.writeCoordinates();
      focusField();
    }

    writeCoordinates() {
      const x = String(Math.round(this.player.x)).padStart(4, "0");
      const y = String(Math.round(this.player.y)).padStart(4, "0");
      coordinates.textContent = "X " + x + " / Y " + y;
    }

    update(time, delta) {
      if (!this.player) return;
      const panelFocused = audioPanel.isFocused();
      if (panelFocused) this.input.keyboard.resetKeys();
      const controlsOff = this.combat.ended || panelFocused;
      const x = controlsOff ? 0 : Number(this.keys.D.isDown) - Number(this.keys.A.isDown);
      const y = controlsOff ? 0 : Number(this.keys.S.isDown) - Number(this.keys.W.isDown);
      const length = Math.hypot(x, y);
      if (length) {
        this.player.setVelocity(x / length * FIELD.speed, y / length * FIELD.speed);
        this.facing = window.CowboyDirectionFor(x, y, this.facing);
      } else {
        this.player.setVelocity(0, 0);
      }
      this.combat.update(time, delta);
      this.civilians.update(time, this.player, !this.combat.ended && !panelFocused);
      this.worldArt.update(time);
      syncMusicContext(this);
      audio.update(delta);
      this.pickupVisuals.update(this.combat.ammoDrops.items, time);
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
      if (time - this.lastReadout > 120) {
        this.writeCoordinates();
        this.lastReadout = time;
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
    game.events.once(Phaser.Core.Events.DESTROY, () => { audioPanel.destroy(); audio.destroy(); });
  } catch (error) {
    audioPanel.destroy();
    audio.destroy();
    startup.hidden = false;
    startup.textContent = "The field could not start. Reload the page and check the browser console for details.";
    console.error(error);
  }
})();
