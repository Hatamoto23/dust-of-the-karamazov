(function () {
  "use strict";
  const results = [];
  function test(name, fn) {
    try { fn(); results.push("PASS " + name); }
    catch (error) { results.push("FAIL " + name + " — " + error.message); }
  }
  function assert(value, message) { if (!value) throw new Error(message); }

  function setup() {
    const animations = new Map();
    const texture = { setFilter(value) { this.filter = value; } };
    const sprite = {
      frame: { name: 0 }, anims: { isPlaying: false, stop() { this.isPlaying = false; } },
      setOrigin(x, y) { this.origin = [x, y]; return this; },
      setScale(s) { this.scale = s; return this; },
      setPosition(x, y) { this.position = [x, y]; return this; },
      setDepth() { return this; },
      setFrame(frame) { this.frame.name = frame; return this; },
      play(key, ignoreIfPlaying) {
        if (!(ignoreIfPlaying && this.anims.isPlaying && this.key === key)) this.starts = (this.starts || 0) + 1;
        this.key = key; this.anims.isPlaying = true; return this;
      }
    };
    const scene = {
      textures: { get() { return texture; } },
      anims: {
        exists(key) { return animations.has(key); },
        generateFrameNumbers(key, range) { return { key, ...range }; },
        create(config) { animations.set(config.key, config); }
      },
      add: { sprite() { return sprite; } }
    };
    const body = { x: 10, y: 20 };
    const visual = new window.CowboyVisual(scene, body);
    return { visual, sprite, body, scene, animations, texture };
  }

  test("Eight directions and idle fallback", function () {
    const vectors = [[1,0,"east"],[1,1,"south-east"],[0,1,"south"],[-1,1,"south-west"],
      [-1,0,"west"],[-1,-1,"north-west"],[0,-1,"north"],[1,-1,"north-east"]];
    for (const [x, y, direction] of vectors) {
      assert(window.CowboyDirectionFor(x, y) === direction, direction);
    }
    assert(window.CowboyDirectionFor(0, 0, "west") === "west", "last direction");
  });
  test("Frame layout and 10 FPS in every direction", function () {
    const t = setup();
    const directions = ["south","south-east","east","north-east","north","north-west","west","south-west"];
    directions.forEach(function (direction, row) {
      const animation = t.animations.get("player-run-" + direction);
      assert(animation.frameRate === 10 && animation.repeat === -1, "timing");
      assert(animation.frames.start === row * 9 + 1 && animation.frames.end === row * 9 + 8, "frames");
      t.visual.update(1, 0, direction);
      assert(t.sprite.key === animation.key, "run");
      t.visual.update(0, 0, direction);
      assert(!t.sprite.anims.isPlaying && t.sprite.frame.name === row * 9, "idle");
    });
    assert(t.texture.filter === Phaser.Textures.FilterMode.NEAREST, "filter");
  });
  test("Feet stay anchored and repeated updates do not restart animation", function () {
    const t = setup();
    t.visual.update(1, 0, "east");
    t.visual.update(1, 0, "east");
    assert(t.sprite.starts === 1, "restarted");
    t.body.x = 30; t.body.y = 40;
    t.visual.update(0, 0, "east");
    assert(t.sprite.origin[0] === .5 && t.sprite.origin[1] === 1, "origin");
    assert(t.sprite.position[0] === 30 && t.sprite.position[1] === 52, "foot position");
    assert(t.body.x === 30 && t.body.y === 40, "body changed");
    new window.CowboyVisual(t.scene, t.body);
    assert(t.animations.size === 8, "duplicate animations");
  });
  document.getElementById("results").textContent = results.join("\n");
})();
