/* Pixel-art pickup rendering. Gameplay and collection live in pickups.js. */
(function () {
  "use strict";
  const TEXTURE = "field-ammo-pickup";

  function makeTexture(scene) {
    if (scene.textures.exists(TEXTURE)) return;
    const canvas = document.createElement("canvas");
    canvas.width = 22;
    canvas.height = 18;
    const ctx = canvas.getContext("2d");
    function pixel(color, x, y, w, h) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    }
    // Stepped shadow and three small gold-colored bundles.
    pixel("#62412c", 2, 14, 18, 2);
    pixel("#765036", 5, 16, 13, 1);
    for (const [x, y] of [[3, 5], [9, 3], [15, 5]]) {
      pixel("#58351d", x + 1, y, 3, 2);
      pixel("#58351d", x, y + 2, 5, 9);
      pixel("#dc9c3d", x + 1, y + 3, 3, 7);
      pixel("#f6cb68", x + 1, y + 2, 3, 2);
      pixel("#ffe5a0", x + 1, y + 3, 1, 5);
      pixel("#a7652a", x + 1, y + 9, 3, 1);
      pixel("#efb956", x, y + 10, 5, 1);
    }
    pixel("#80502b", 7, 12, 9, 2);
    pixel("#e2ae60", 8, 12, 7, 1);
    scene.textures.addCanvas(TEXTURE, canvas);
    scene.textures.get(TEXTURE).setFilter(Phaser.Textures.FilterMode.NEAREST);
  }

  class AmmoPickupVisuals {
    constructor(scene) {
      this.scene = scene;
      this.sprites = new Map();
      makeTexture(scene);
      this.glint = scene.add.graphics().setDepth(9990);
    }

    update(items, now) {
      const live = new Set(items.map((item) => item.id));
      for (const [id, sprite] of this.sprites) {
        if (!live.has(id)) { sprite.destroy(); this.sprites.delete(id); }
      }
      this.glint.clear();
      for (const item of items) {
        if (!this.sprites.has(item.id)) {
          this.sprites.set(item.id, this.scene.add.image(item.x, item.y, TEXTURE).setDepth(item.y + 1));
        }
        // A brief, small glint, offset between pickups.
        const phase = (now + item.id * 317) % 1900;
        if (phase < 180) {
          const x = Math.round(item.x - 4), y = Math.round(item.y - 5);
          this.glint.fillStyle(0xffe6a0, 1).fillRect(x - 2, y, 5, 1).fillRect(x, y - 2, 1, 5);
        }
      }
    }

    destroy() {
      for (const sprite of this.sprites.values()) sprite.destroy();
      this.sprites.clear();
      this.glint.destroy();
    }
  }
  window.DustPickupVisuals = { AmmoPickupVisuals };
})();
