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

  const FIELD = { width: 1280, height: 800, startX: 610, startY: 420, speed: 145 };
  const VIEW = { width: 960, height: 540, zoom: 1.5 };
  // Positions are top-left corners. Each footprint is also its solid body.
  const SIZES = {
    house: [148, 112], smallHouse: [136, 104], well: [42, 42],
    crate: [24, 24], cactus: [22, 30], rock: [32, 24],
    fenceH: [90, 12], fenceV: [12, 74]
  };
  const SCENERY = [
    ["house", 365, 245], ["house", 820, 225], ["smallHouse", 135, 370],
    ["house", 880, 560], ["smallHouse", 330, 635], ["house", 1040, 100],
    ["well", 725, 366],
    ["crate", 545, 341], ["crate", 570, 348], ["crate", 785, 484],
    ["crate", 805, 491], ["crate", 286, 495], ["crate", 300, 505],
    ["fenceH", 375, 520], ["fenceV", 375, 526],
    ["fenceH", 465, 520], ["fenceH", 954, 360], ["fenceV", 1032, 360],
    ["fenceH", 650, 645], ["fenceV", 650, 651],
    ["cactus", 325, 280], ["cactus", 310, 312], ["cactus", 530, 236],
    ["cactus", 670, 270], ["cactus", 695, 285], ["cactus", 770, 310],
    ["cactus", 970, 440], ["cactus", 1005, 463], ["cactus", 1100, 510],
    ["cactus", 545, 575], ["cactus", 570, 590], ["cactus", 460, 585],
    ["cactus", 700, 555], ["cactus", 745, 595], ["cactus", 235, 575],
    ["cactus", 90, 285], ["cactus", 105, 305], ["cactus", 170, 680],
    ["cactus", 1120, 680], ["cactus", 1150, 698], ["cactus", 970, 715],
    ["cactus", 580, 110], ["cactus", 605, 125], ["cactus", 810, 85],
    ["rock", 300, 565], ["rock", 605, 550], ["rock", 635, 565],
    ["rock", 790, 560], ["rock", 1005, 520], ["rock", 725, 230],
    ["rock", 85, 510], ["rock", 1080, 305], ["rock", 1100, 320],
    ["rock", 250, 180], ["rock", 270, 190], ["rock", 520, 690]
  ];

  // A seeded generator keeps the hand-dressed terrain identical on restart.
  function randomSource(seed) {
    return function () {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  function canvasOf(width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  function rect(ctx, color, x, y, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function polygon(ctx, color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(function (p, i) {
      if (i === 0) ctx.moveTo(p[0], p[1]);
      else ctx.lineTo(p[0], p[1]);
    });
    ctx.closePath();
    ctx.fill();
  }
  function strokePath(ctx, points, color, width, offset) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    points.forEach(function (p, i) {
      if (i === 0) ctx.moveTo(p[0], p[1] + offset);
      else ctx.lineTo(p[0], p[1] + offset);
    });
    ctx.stroke();
  }
  function terrain() {
    const canvas = canvasOf(FIELD.width, FIELD.height);
    const ctx = canvas.getContext("2d");
    const rand = randomSource(1874);
    rect(ctx, "#b87950", 0, 0, FIELD.width, FIELD.height);

    // Low-contrast patches and grains are painted once, never updated per frame.
    for (let i = 0; i < 1450; i++) {
      const x = Math.floor(rand() * FIELD.width);
      const y = Math.floor(rand() * FIELD.height);
      const colors = ["#b17149", "#bf8054", "#c28558", "#ac704b"];
      rect(ctx, colors[i % colors.length], x, y, 3 + Math.floor(rand() * 15), 1 + Math.floor(rand() * 4));
    }
    const road = [[-30,480],[170,467],[340,441],[480,432],[620,435],[760,469],[920,450],[1100,391],[1310,359]];
    const spur = [[430,436],[430,388],[448,344],[460,302]];
    const east = [[850,461],[860,399],[883,337],[891,284]];
    strokePath(ctx, road, "#a86a45", 102, 0);
    strokePath(ctx, road, "#ce925b", 90, 0);
    strokePath(ctx, road, "#d49a62", 70, 0);
    [spur, east].forEach(function (path) {
      strokePath(ctx, path, "#ae7049", 48, 0);
      strokePath(ctx, path, "#ce925b", 40, 0);
    });
    strokePath(ctx, road, "#c58a56", 2, -22);
    strokePath(ctx, road, "#c58a56", 2, 22);
    for (let i = 0; i < 1100; i++) {
      const n = Math.floor(rand() * (road.length - 1));
      const t = rand();
      const a = road[n], b = road[n + 1];
      const x = Math.round(a[0] + (b[0] - a[0]) * t);
      const y = Math.round(a[1] + (b[1] - a[1]) * t + (rand() - .5) * 67);
      rect(ctx, i % 3 ? "#cd915b" : "#dfaa70", x, y, 2 + Math.floor(rand() * 4), 1);
    }

    // Dry grass, little stones and cracks are non-solid ground details.
    for (let i = 0; i < 460; i++) {
      const x = Math.floor(rand() * FIELD.width);
      const y = Math.floor(rand() * FIELD.height);
      if (i % 3 === 0) {
        rect(ctx, "#8d6040", x, y + 3, 10, 2);
        rect(ctx, "#807447", x + 2, y, 2, 4);
        rect(ctx, "#a19859", x + 5, y - 2, 2, 6);
        rect(ctx, "#8d814c", x + 8, y + 1, 2, 3);
      } else if (i % 3 === 1) {
        rect(ctx, "#956344", x, y + 2, 5, 2);
        rect(ctx, "#d09766", x + 1, y, 3, 2);
      } else {
        rect(ctx, "#a66b46", x, y, 7, 1);
        rect(ctx, "#a66b46", x + 5, y + 1, 1, 3);
        rect(ctx, "#a66b46", x + 6, y + 3, 4, 1);
      }
    }
    SCENERY.forEach(function (item) {
      const size = SIZES[item[0]];
      rect(ctx, "#855537", item[1] + 4, item[2] + 6, size[0], size[1]);
    });
    return canvas;
  }

  function houseArt(ctx, w, h, seed) {
    const rand = randomSource(seed);
    rect(ctx, "#68452e", 0, 0, w, h);
    rect(ctx, "#a96843", 2, 2, w - 4, h - 4);
    rect(ctx, "#db9c63", 4, 4, w - 8, h - 30);
    rect(ctx, "#b97a4e", 9, 9, w - 18, h - 39);
    rect(ctx, "#c98a57", 12, 12, w - 24, h - 45);
    for (let i = 0; i < 115; i++) {
      const x = 13 + Math.floor(rand() * (w - 30));
      const y = 13 + Math.floor(rand() * (h - 49));
      rect(ctx, i % 2 ? "#c08353" : "#d49560", x, y, 2 + Math.floor(rand() * 5), 1);
    }
    // Raised parapet, roof vent and a wooden porch.
    rect(ctx, "#edb478", 4, 4, w - 8, 3);
    rect(ctx, "#e1a36a", 4, 7, 3, h - 33);
    rect(ctx, "#865236", w - 8, 7, 4, h - 33);
    rect(ctx, "#855135", 16, 16, 13, 12);
    rect(ctx, "#e1a66e", 15, 14, 12, 10);
    rect(ctx, "#71472f", 18, 17, 7, 5);
    rect(ctx, "#71462f", 2, h - 27, w - 4, 25);
    for (let x = 4; x < w - 4; x += 8) {
      rect(ctx, "#a97046", x, h - 24, 6, 21);
      rect(ctx, "#c08855", x, h - 24, 1, 20);
    }
    rect(ctx, "#493422", Math.floor(w / 2) - 8, h - 29, 16, 7);
    rect(ctx, "#d6a06a", 2, h - 4, w - 4, 2);
    rect(ctx, "#583a28", 8, h - 23, 4, 21);
    rect(ctx, "#583a28", w - 12, h - 23, 4, 21);
    for (let x = 8; x < w - 8; x += 8) {
      rect(ctx, x % 16 === 8 ? "#477973" : "#d5b67e", x, h - 27, 8, 8);
    }
    rect(ctx, "#54746a", 8, h - 19, w - 16, 2);
  }

  function sceneryArt(kind) {
    const size = SIZES[kind];
    const w = size[0], h = size[1];
    const canvas = canvasOf(w, h);
    const ctx = canvas.getContext("2d");
    if (kind === "house" || kind === "smallHouse") {
      houseArt(ctx, w, h, kind === "house" ? 11 : 29);
    } else if (kind === "well") {
      polygon(ctx, "#604631", [[10,0],[32,0],[42,10],[42,32],[32,42],[10,42],[0,32],[0,10]]);
      polygon(ctx, "#a28a69", [[10,2],[31,2],[39,11],[39,30],[30,38],[11,38],[3,30],[3,11]]);
      polygon(ctx, "#d1b28a", [[11,4],[30,4],[36,11],[36,28],[29,34],[12,34],[6,28],[6,11]]);
      polygon(ctx, "#513c30", [[13,9],[28,9],[32,14],[32,25],[27,29],[14,29],[10,25],[10,14]]);
      rect(ctx, "#486c68", 14, 15, 14, 10);
      rect(ctx, "#73938a", 15, 17, 9, 2);
      rect(ctx, "#79563d", 3, 17, 7, 3);
      rect(ctx, "#79563d", 32, 17, 7, 3);
      rect(ctx, "#79563d", 19, 3, 3, 6);
      rect(ctx, "#79563d", 19, 30, 3, 7);
    } else if (kind === "crate") {
      rect(ctx, "#66432b", 0, 0, w, h);
      rect(ctx, "#b47a43", 2, 2, 20, 20);
      for (let y = 4; y < 22; y += 5) rect(ctx, "#8b5933", 3, y, 18, 1);
      for (let x = 4; x < 20; x++) rect(ctx, "#d59a56", x, 20 - x, 3, 3);
      rect(ctx, "#e0a660", 2, 2, 20, 2);
      rect(ctx, "#784c2c", 2, 20, 20, 2);
    } else if (kind === "cactus") {
      rect(ctx, "#745638", 7, 25, 10, 4);
      rect(ctx, "#4e6640", 8, 3, 8, 24);
      rect(ctx, "#6f8650", 7, 5, 7, 20);
      rect(ctx, "#91a268", 8, 5, 2, 18);
      rect(ctx, "#4e6640", 1, 12, 8, 6);
      rect(ctx, "#6f8650", 1, 10, 4, 6);
      rect(ctx, "#4e6640", 15, 16, 6, 5);
      rect(ctx, "#6f8650", 18, 12, 4, 7);
      rect(ctx, "#b8a263", 9, 1, 4, 3);
    } else if (kind === "rock") {
      polygon(ctx, "#79573d", [[0,15],[5,5],[14,0],[26,3],[32,12],[29,21],[14,24],[3,21]]);
      polygon(ctx, "#a08364", [[2,13],[7,5],[15,2],[25,5],[29,12],[23,17],[10,19]]);
      polygon(ctx, "#c09b76", [[6,11],[10,5],[17,3],[23,6],[17,10]]);
      rect(ctx, "#8e6e52", 17, 15, 8, 2);
    } else {
      const horizontal = kind === "fenceH";
      if (horizontal) {
        rect(ctx, "#65452e", 0, 3, w, 7);
        rect(ctx, "#bd8550", 0, 3, w, 3);
        for (let x = 2; x < w - 2; x += 21) {
          rect(ctx, "#734a2c", x, 0, 6, h);
          rect(ctx, "#d59c5e", x, 0, 4, 4);
        }
      } else {
        rect(ctx, "#65452e", 3, 0, 7, h);
        rect(ctx, "#bd8550", 3, 0, 3, h);
        for (let y = 2; y < h - 2; y += 21) {
          rect(ctx, "#734a2c", 0, y, w, 6);
          rect(ctx, "#d59c5e", 0, y, 4, 4);
        }
      }
    }
    return canvas;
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
      if (!this.textures.exists("field-ground")) {
        this.textures.addCanvas("field-ground", terrain());
        Object.keys(SIZES).forEach((kind) => {
          this.textures.addCanvas("scenery-" + kind, sceneryArt(kind));
        });
        ["up", "down", "left", "right"].forEach((direction) => {
          [0, 1].forEach((step) => {
            this.textures.addCanvas("outlaw-" + direction + "-" + step, outlawArt(direction, step));
          });
        });
        // The invisible body retains the original physics and combat coordinates.
        this.textures.addCanvas("player-body", canvasOf(24, 30));
      }
      this.physics.world.setBounds(0, 0, FIELD.width, FIELD.height);
      this.add.image(0, 0, "field-ground").setOrigin(0).setDepth(-1);
      const solids = this.physics.add.staticGroup();
      SCENERY.forEach(function (item) {
        const size = SIZES[item[0]];
        const sprite = solids.create(item[1] + size[0] / 2, item[2] + size[1] / 2, "scenery-" + item[0]);
        sprite.setDepth(item[2] + size[1]);
      });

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

      const obstacles = SCENERY.map(function (item) {
        return { x: item[1], y: item[2], width: SIZES[item[0]][0], height: SIZES[item[0]][1] };
      });
      this.combat = new window.DustCombat.Combat(this, this.player, obstacles, solids, FIELD);

      const canvas = this.game.canvas;
      canvas.tabIndex = 0;
      canvas.setAttribute("aria-label", "Dry Springs game field. Use W A S D to move.");
      const focusField = function () { canvas.focus({ preventScroll: true }); };
      const reset = () => {
        this.scene.restart();
        focusField();
      };
      const clearKeys = () => this.input.keyboard.resetKeys();
      restart.disabled = false;
      restart.addEventListener("click", reset);
      const retry = document.getElementById("retry");
      const playAgain = document.getElementById("play-again");
      retry.addEventListener("click", reset);
      playAgain.addEventListener("click", reset);
      window.addEventListener("blur", clearKeys);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, function () {
        restart.removeEventListener("click", reset);
        retry.removeEventListener("click", reset);
        playAgain.removeEventListener("click", reset);
        document.getElementById("game-over").hidden = true;
        document.getElementById("victory").hidden = true;
        window.removeEventListener("blur", clearKeys);
      });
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

    update(time) {
      if (!this.player) return;
      const x = this.combat.ended ? 0 : Number(this.keys.D.isDown) - Number(this.keys.A.isDown);
      const y = this.combat.ended ? 0 : Number(this.keys.S.isDown) - Number(this.keys.W.isDown);
      const length = Math.hypot(x, y);
      if (length) {
        this.player.setVelocity(x / length * FIELD.speed, y / length * FIELD.speed);
        this.facing = window.CowboyDirectionFor(x, y, this.facing);
      } else {
        this.player.setVelocity(0, 0);
      }
      this.combat.update(time);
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
    new Phaser.Game({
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
  } catch (error) {
    startup.hidden = false;
    startup.textContent = "The field could not start. Reload the page and check the browser console for details.";
    console.error(error);
  }
})();
