/* Player visuals only. The scene keeps the physics body and combat position separate. */
(function () {
  "use strict";
  const DIRECTIONS = ["south", "south-east", "east", "north-east", "north", "north-west", "west", "south-west"];
  const OCTANTS = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"];
  const FRAME_RATE = 10;

  function directionFor(x, y, previous = "south") {
    if (Math.hypot(x, y) < 0.001) return previous;
    const octant = (Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8;
    return OCTANTS[octant];
  }

  class CowboyVisual {
    constructor(scene, body) {
      this.body = body;
      this.direction = "south";
      scene.textures.get("player-cowboy").setFilter(Phaser.Textures.FilterMode.NEAREST);
      DIRECTIONS.forEach(function (direction, row) {
        const key = "player-run-" + direction;
        if (!scene.anims.exists(key)) {
          scene.anims.create({
            key,
            frames: scene.anims.generateFrameNumbers("player-cowboy", { start: row * 9 + 1, end: row * 9 + 8 }),
            frameRate: FRAME_RATE,
            repeat: -1
          });
        }
      });
      this.sprite = scene.add.sprite(body.x, body.y + 12, "player-cowboy", 0)
        .setOrigin(0.5, 1).setScale(2 / 3);
    }

    update(moveX, moveY, facing = this.direction) {
      this.direction = facing;
      const row = DIRECTIONS.indexOf(facing);
      if (moveX || moveY) {
        this.sprite.play("player-run-" + facing, true);
      } else {
        if (this.sprite.anims.isPlaying) this.sprite.anims.stop();
        const idleFrame = Math.max(0, row) * 9;
        if (Number(this.sprite.frame.name) !== idleFrame) this.sprite.setFrame(idleFrame);
      }
      this.sprite.setPosition(this.body.x, this.body.y + 12);
      this.sprite.setDepth(Math.round(this.body.y + 12));
    }
  }

  window.CowboyVisual = CowboyVisual;
  window.CowboyDirectionFor = directionFor;
})();
