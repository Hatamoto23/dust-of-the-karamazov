/* Pixel-art canvases are generated once and reused across scene restarts. */
(function () {
  "use strict";
  function canvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    return c;
  }
  function rect(c, color, x, y, w, h) {
    c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function line(c, points, color, width) {
    c.strokeStyle = color; c.lineWidth = width; c.lineJoin = "round"; c.lineCap = "round";
    c.beginPath();
    points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    c.stroke();
  }
  function random(seed) {
    return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  }

  function groundChunk(layout, x, y, w, h) {
    const image = canvas(w, h), c = image.getContext("2d");
    c.translate(-x, -y);
    rect(c, "#a77a4e", x, y, w, h);
    // Shared world coordinates keep the subtle terrain patches continuous at chunk edges.
    for (let gy = Math.floor(y / 32) * 32; gy < y + h; gy += 32) {
      for (let gx = Math.floor(x / 32) * 32; gx < x + w; gx += 32) {
        const noise = Math.abs(Math.sin(gx * .017 + gy * .011) + Math.cos(gy * .019 - gx * .006));
        const green = Math.abs(gx - window.DustWorld.riverCenter(gy)) < 240 ||
          (gx < 790 && gy > 640 && gy < 1150);
        const colors = green ? ["#a28754", "#a68a58", "#a98b59"] : ["#a77a4e", "#aa7d50", "#ad8052"];
        rect(c, colors[Math.min(2, Math.floor(noise * 1.5))], gx, gy, 32, 32);
      }
    }
    const rand = random(1874 + x * 17 + y * 31);
    for (let i = 0; i < 420; i++) {
      const px = x + Math.floor(rand() * w), py = y + Math.floor(rand() * h);
      rect(c, ["#a07149", "#b18455", "#9d734d", "#b58b5e"][i % 4], px, py, 3 + Math.floor(rand() * 12), 1 + i % 3);
    }
    for (const road of window.DustWorld.ROADS) {
      line(c, road.points, "#a66c43", road.width + 10);
      line(c, road.points, "#c38b56", road.width);
      line(c, road.points, "#cb9660", road.width - 18);
    }
    for (let i = 0; i < 110; i++) {
      const px = x + Math.floor(rand() * w), py = y + Math.floor(rand() * h);
      if (i % 3 === 0) {
        rect(c, "#786d40", px, py, 8, 2);
        rect(c, "#9a9455", px + 2, py - 3, 2, 5);
        rect(c, "#827f48", px + 5, py - 2, 2, 4);
      } else rect(c, i % 2 ? "#94623f" : "#bc8e5c", px, py, 4 + i % 5, 1 + i % 2);
    }
    for (const bank of layout.banks) {
      const mid = bank.x + bank.width / 2;
      rect(c, "#808151", bank.x - 5, bank.y, bank.width + 10, bank.height);
      rect(c, "#ba9a66", bank.x, bank.y, bank.width, bank.height);
      rect(c, "#97784e", mid - 86, bank.y, 172, bank.height);
      rect(c, "#527c78", mid - 76, bank.y, 152, bank.height);
      rect(c, "#5e8980", mid - 70, bank.y, 140, bank.height);
      for (let j = 0; j < 5; j++) {
        rect(c, "#73988a", mid - 64 + ((bank.y * 7 + j * 31) % 120), bank.y + 3 + j * 5, 9 + j * 2, 1);
      }
      rect(c, "#78834e", bank.x + 1, bank.y + 7, 3, 5);
      rect(c, "#78834e", bank.x + bank.width - 4, bank.y + 20, 3, 5);
    }
    for (const o of layout.objects) {
      if (!o.foot) continue;
      const f = o.foot;
      rect(c, "#85603e", f.x + 3, f.y + f.height - 2, f.width, 4);
    }
    return image;
  }

  function building(c, kind, w, h) {
    rect(c, "#65442e", 4, 8, w - 8, h - 10);
    rect(c, "#a76943", 7, h - 48, w - 14, 35);
    for (let y = h - 46; y < h - 14; y += 5) rect(c, "#885333", 8, y, w - 16, 1);
    rect(c, "#71472e", 2, h - 16, w - 4, 14);
    for (let x = 5; x < w - 5; x += 8) rect(c, "#b47d4c", x, h - 14, 6, 11);
    rect(c, "#d29a61", 2, h - 3, w - 4, 2);
    const doorX = Math.floor(w / 2) - 8;
    rect(c, "#493324", doorX - 2, h - 42, 20, 27);
    rect(c, kind === "saloon" ? "#8f603a" : "#70472e", doorX, h - 40, 16, 24);
    if (kind === "saloon") {
      rect(c, "#c08b52", doorX, h - 32, 7, 11);
      rect(c, "#c08b52", doorX + 9, h - 32, 7, 11);
      rect(c, "#71472e", doorX + 1, h - 28, 5, 2);
      rect(c, "#71472e", doorX + 10, h - 28, 5, 2);
    }
    for (const x of [15, w - 36]) {
      rect(c, "#593b28", x, h - 39, 21, 17);
      rect(c, "#719187", x + 3, h - 37, 15, 11);
      rect(c, "#cfaa72", x + 10, h - 37, 2, 11);
      rect(c, "#cfaa72", x + 3, h - 32, 15, 2);
    }
    rect(c, "#593c29", 7, h - 21, 4, 19);
    rect(c, "#593c29", w - 11, h - 21, 4, 19);
    // Broad roof and parapet sit on a separate visual layer.
    rect(c, "#724b31", 1, 0, w - 2, h - 42);
    rect(c, "#c68a56", 4, 3, w - 8, h - 50);
    rect(c, "#d79b62", 8, 7, w - 16, h - 59);
    for (let x = 12; x < w - 10; x += 9) rect(c, "#c68b57", x, 9, 1, h - 65);
    rect(c, "#e5aa6e", 4, 3, w - 8, 3);
    rect(c, "#885738", w - 8, 6, 4, h - 51);
    rect(c, "#775039", 15, 13, 12, 10);
    rect(c, "#b78054", 14, 11, 12, 3);
    const names = { saloon: "SALOON", sheriff: "SHERIFF", store: "GENERAL STORE" };
    if (names[kind]) {
      const width = kind === "store" ? 92 : 66, sx = Math.floor((w - width) / 2);
      rect(c, "#67452e", sx, h - 52, width, 15);
      c.fillStyle = "#f3d09a"; c.font = "bold 9px monospace"; c.textAlign = "center";
      c.fillText(names[kind], w / 2, h - 41);
    }
  }

  function objectArt(kind, spec) {
    const image = canvas(spec.w, spec.h), c = image.getContext("2d");
    const r = (color, x, y, w, h) => rect(c, color, x, y, w, h);
    const w = spec.w, h = spec.h;
    if (["saloon", "sheriff", "store", "house", "cabin"].includes(kind)) building(c, kind, w, h);
    else if (kind === "tree") {
      r("#634329", 19, 32, 10, 30); r("#95643d", 21, 35, 5, 24);
      for (const [x, y, size] of [[4,15,32],[13,3,32],[0,26,34],[19,22,29]]) {
        r("#4e5735", x + 3, y, size - 6, size);
        r("#667443", x, y + 5, size, size - 10);
        r("#78854d", x + 3, y + 5, size - 9, size - 15);
      }
    } else if (kind === "wagon") {
      r("#61402a", 5, 16, 48, 15); r("#a26e42", 8, 18, 42, 9);
      r("#cfad7d", 10, 4, 35, 15); r("#e1c192", 14, 1, 27, 8);
      r("#98784f", 10, 15, 35, 3);
      for (const x of [10, 39]) { r("#4e3527", x, 24, 10, 11); r("#ba8854", x + 2, 26, 6, 7); }
      r("#754a2c", 49, 23, 9, 3);
    } else if (kind === "cactus") {
      r("#50633d", 8, 3, 8, 24); r("#778951", 9, 5, 5, 19);
      r("#50633d", 1, 12, 8, 6); r("#778951", 1, 10, 4, 6);
      r("#50633d", 15, 16, 6, 5); r("#778951", 18, 12, 4, 7);
    } else if (kind === "rock") {
      r("#76583f", 3, 12, 26, 10); r("#a48a6a", 5, 7, 23, 12);
      r("#c09e76", 9, 4, 15, 7); r("#8c7053", 14, 16, 13, 3);
    } else if (kind === "garden") {
      r("#785637", 0, 0, w, h); r("#93734a", 2, 2, w - 4, h - 4);
      for (let y = 5; y < h - 3; y += 8) {
        r("#755539", 3, y + 3, w - 6, 2);
        for (let x = 6; x < w - 4; x += 8) r("#77864d", x, y, 4, 3);
      }
    } else {
      r("#63432c", 1, Math.max(2, h - 9), w - 2, 8);
      r("#a87546", 2, Math.max(2, h - 11), w - 4, 6);
      r("#d39b60", 3, Math.max(2, h - 12), w - 6, 2);
      if (kind === "barrel") { r("#805735", 2, 4, 13, 13); r("#665447", 2, 7, 13, 2); }
      if (kind === "crate") {
        r("#68452d", 2, 3, 20, 18); r("#b47e48", 4, 5, 16, 14);
        for (let x = 7; x < 20; x += 5) r("#8c5c37", x, 5, 1, 14);
        for (let x = 5; x < 19; x++) r("#d09a5a", x, 19 - Math.floor((x - 5) * .8), 2, 2);
      }
      if (kind === "trough") { r("#69877c", 4, 5, w - 8, 6); r("#94a995", 6, 6, w - 12, 2); }
      if (kind === "sign") { r("#704a2d", 8, 7, 4, 15); r("#b7804e", 1, 3, 18, 8); }
      if (kind === "hitch" || kind === "bench" || kind === "fenceH") {
        r("#785032", 3, 2, 4, h - 3); r("#785032", w - 7, 2, 4, h - 3);
        r("#be8954", 2, 4, w - 4, 4);
      }
      if (kind === "fenceV") {
        r("#785032", 3, 0, 6, h);
        for (let y = 2; y < h; y += 18) r("#bd8854", 0, y, w, 5);
      }
      if (kind === "hay") { r("#c7a359", 3, 3, w - 6, h - 6); r("#9d783c", 8, 3, 2, h - 6); }
      if (kind === "woodpile") for (let x = 3; x < w - 4; x += 7) r("#c39460", x, 5, 5, 6);
    }
    return image;
  }

  function create(scene, layout) {
    const field = window.DustWorld.FIELD, chunkW = 640, chunkH = 400;
    for (let y = 0; y < field.height; y += chunkH) {
      for (let x = 0; x < field.width; x += chunkW) {
        const key = "world-ground-" + x + "-" + y;
        if (!scene.textures.exists(key)) scene.textures.addCanvas(key, groundChunk(layout, x, y,
          Math.min(chunkW, field.width - x), Math.min(chunkH, field.height - y)));
        scene.add.image(x, y, key).setOrigin(0).setDepth(-100);
      }
    }
    for (const o of layout.objects) {
      const key = "world-object-" + o.kind, spec = o.spec;
      const depth = o.foot ? o.foot.y + o.foot.height : -50;
      if (spec.roof) {
        if (!scene.textures.exists(key + "-roof")) {
          const art = objectArt(o.kind, spec);
          const roof = canvas(spec.w, spec.roof), base = canvas(spec.w, spec.h - spec.roof);
          roof.getContext("2d").drawImage(art, 0, 0, spec.w, spec.roof, 0, 0, spec.w, spec.roof);
          base.getContext("2d").drawImage(art, 0, spec.roof, spec.w, spec.h - spec.roof,
            0, 0, spec.w, spec.h - spec.roof);
          scene.textures.addCanvas(key + "-roof", roof);
          scene.textures.addCanvas(key + "-base", base);
        }
        scene.add.image(o.x, o.y + spec.roof, key + "-base").setOrigin(0).setDepth(depth);
        scene.add.image(o.x, o.y, key + "-roof").setOrigin(0).setDepth(depth + .1);
      } else {
        if (!scene.textures.exists(key)) scene.textures.addCanvas(key, objectArt(o.kind, spec));
        scene.add.image(o.x, o.y, key).setOrigin(0).setDepth(depth);
      }
    }
    const b = layout.bridge, bridgeKey = "world-bridge";
    if (!scene.textures.exists(bridgeKey)) {
      const deck = canvas(b.width, b.height), c = deck.getContext("2d");
      rect(c, "#67452c", 0, 0, b.width, b.height);
      for (let x = 0; x < b.width; x += 9) {
        rect(c, x % 18 ? "#a67245" : "#b47d4a", x + 1, 4, 7, b.height - 8);
        rect(c, "#d09b5f", x + 2, 6, 2, b.height - 12);
      }
      rect(c, "#785031", 0, 0, b.width, 5);
      rect(c, "#785031", 0, b.height - 5, b.width, 5);
      scene.textures.addCanvas(bridgeKey, deck);
      const rail = canvas(b.width, 12), rc = rail.getContext("2d");
      rect(rc, "#69462d", 0, 7, b.width, 5);
      rect(rc, "#b5814e", 0, 7, b.width, 2);
      for (let x = 3; x < b.width - 4; x += 24) {
        rect(rc, "#70482b", x, 1, 5, 11);
        rect(rc, "#c69259", x, 1, 4, 3);
      }
      scene.textures.addCanvas("world-bridge-rail", rail);
    }
    scene.add.image(b.x, b.y, bridgeKey).setOrigin(0).setDepth(-30);
    scene.add.image(b.x, b.y - 7, "world-bridge-rail").setOrigin(0).setDepth(b.y + 5);
    scene.add.image(b.x, b.y + b.height - 12, "world-bridge-rail").setOrigin(0).setDepth(b.y + b.height);
    const ripples = scene.add.graphics().setDepth(-40);
    let last = -Infinity;
    return {
      update(now) {
        if (now - last < 180) return;
        last = now;
        ripples.clear().fillStyle(0x87a797, .7);
        for (let i = 0; i < layout.water.length; i++) {
          const r = layout.water[i], offset = Math.round(Math.sin(now / 900 + i) * 7);
          ripples.fillRect(r.x + 22 + (i * 19 % 88) + offset, r.y + 16, 12, 1);
        }
      },
      destroy() { ripples.destroy(); }
    };
  }
  window.DustWorldArt = { create };
})();
