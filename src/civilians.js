/* Noncombatant patrols and a small, reusable conversation prompt. */
(function () {
  "use strict";
  const DIRECTIONS = ["down", "left", "up", "right"];
  const PALETTES = [
    ["#49666a", "#71918b", "#d4ad77"], ["#60566b", "#8a7892", "#c59761"],
    ["#86613f", "#b48755", "#d7ba88"], ["#666b45", "#939566", "#c69d6e"]
  ];
  function direction(dx, dy) {
    return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
  }
  function texture(scene, palette, dir, step) {
    const key = "civilian-" + palette + "-" + dir + "-" + step;
    if (scene.textures.exists(key)) return key;
    const c = document.createElement("canvas"); c.width = 24; c.height = 30;
    const g = c.getContext("2d"), colors = PALETTES[palette];
    function r(color, x, y, w, h) { g.fillStyle = color; g.fillRect(x, y, w, h); }
    r("#75573c", 3, 25, 18, 3);
    r("#49392e", 6, 23 + step, 5, 5); r("#49392e", 13, 23 - step, 5, 5);
    r("#594537", 6, 18, 12, 7);
    r(colors[0], 5, 12, 14, 11); r(colors[1], 7, 13, 10, 8);
    r("#c3986a", 3, 15 + step, 3, 6); r("#c3986a", 18, 15 - step, 3, 6);
    r("#d7b785", 9, 10, 6, 5);
    r("#59412e", 5, 5, 14, 7); r(colors[2], 4, 6, 16, 4);
    r(colors[2], 7, 3, 10, 5); r("#e0c397", 8, 3, 8, 2);
    if (dir === "up") r("#6a4b34", 8, 10, 8, 4);
    else if (dir === "left" || dir === "right") r("#d6aa79", dir === "left" ? 5 : 17, 10, 2, 3);
    scene.textures.addCanvas(key, c);
    scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    return key;
  }

  class Civilians {
    constructor(scene, definitions, navigation, solids, player) {
      this.scene = scene; this.nav = navigation; this.people = []; this.talking = null;
      this.prompt = document.getElementById("civilian-prompt");
      this.dialog = document.getElementById("civilian-dialogue");
      this.name = document.getElementById("civilian-name");
      this.line = document.getElementById("civilian-line");
      this.closeButton = document.getElementById("civilian-close");
      this.close = () => { this.talking = null; this.dialog.hidden = true; };
      this.closeButton.addEventListener("click", this.close);
      this.talkKey = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E);
      this.escapeKey = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
      this.prompt.hidden = this.dialog.hidden = true;
      definitions.forEach((def, index) => {
        const stops = def.stops.map(([x, y]) => ({ x, y }));
        const routes = stops.map((stop, i) => navigation.route(stop, stops[(i + 1) % stops.length]));
        if (routes.some((r) => !r.length)) { console.warn("Civilian route unavailable:", def.name); return; }
        const sprite = scene.physics.add.sprite(stops[0].x, stops[0].y, texture(scene, def.palette, "down", 0));
        sprite.body.setSize(12, 10); sprite.body.setOffset(6, 17); sprite.body.setImmovable(true);
        sprite.setCollideWorldBounds(true);
        scene.physics.add.collider(sprite, solids);
        scene.physics.add.collider(player, sprite);
        this.people.push({ def, sprite, stops, routes, stop: 0, path: 0, direction: "down",
          state: "idle", until: scene.time.now + 1800 + index * 480, dangerUntil: 0,
          lastX: sprite.x, lastY: sprite.y, progressAt: scene.time.now, nextTurn: scene.time.now + 1300 + index * 350 });
      });
    }

    react(point, now) {
      for (const p of this.people) {
        const dx = point.x - p.sprite.x, dy = point.y - p.sprite.y;
        if (Math.hypot(dx, dy) > 180) continue;
        p.dangerUntil = now + 2400;
        p.direction = direction(dx, dy);
        p.sprite.setVelocity(0, 0);
      }
    }

    update(now, player, allowInteraction) {
      let nearest = null, nearestDistance = 44;
      for (const p of this.people) {
        const s = p.sprite, d = Math.hypot(s.x - player.x, s.y - player.y);
        if (d < nearestDistance) { nearest = p; nearestDistance = d; }
        if (this.talking === p && d > 60) this.close();
        if (this.talking === p || now < p.dangerUntil) {
          s.setVelocity(0, 0);
          if (this.talking === p) p.direction = direction(player.x - s.x, player.y - s.y);
        } else if (p.state === "idle") {
          s.setVelocity(0, 0);
          if (now >= p.until) { p.state = "walking"; p.path = 0; p.progressAt = now; p.lastX = s.x; p.lastY = s.y; }
          else if (now >= p.nextTurn) {
            p.direction = DIRECTIONS[(DIRECTIONS.indexOf(p.direction) + 1) % 4];
            p.nextTurn = now + 2100 + p.def.palette * 270;
          }
        } else {
          const route = p.routes[p.stop];
          let goal = route[p.path];
          while (goal && Math.hypot(goal.x - s.x, goal.y - s.y) < 3) goal = route[++p.path];
          if (!goal) {
            p.stop = (p.stop + 1) % p.stops.length; p.state = "idle";
            p.until = now + p.def.wait[0] + (p.stop * 631 + p.def.palette * 173) % (p.def.wait[1] - p.def.wait[0]);
            s.setVelocity(0, 0);
          } else {
            const dx = goal.x - s.x, dy = goal.y - s.y, length = Math.hypot(dx, dy);
            p.direction = direction(dx, dy);
            s.setVelocity(dx / length * p.def.speed, dy / length * p.def.speed);
            if (Math.hypot(s.x - p.lastX, s.y - p.lastY) > 4) {
              p.lastX = s.x; p.lastY = s.y; p.progressAt = now;
            } else if (now - p.progressAt > 1800) {
              const destination = p.stops[(p.stop + 1) % p.stops.length];
              let next = this.nav.route(s, destination);
              // Step around a nearby player blocking the narrow part of a route.
              if (Math.hypot(s.x - player.x, s.y - player.y) < 30) {
                for (const [ox, oy] of [[24, 0], [-24, 0], [0, 24], [0, -24]]) {
                  const detour = { x: s.x + ox, y: s.y + oy };
                  if (this.nav.isFree(detour.x, detour.y) && this.nav.clearSegment(s, detour) &&
                    Math.hypot(detour.x - player.x, detour.y - player.y) > 30) {
                    const rest = this.nav.route(detour, destination);
                    if (rest.length) { next = [detour, ...rest]; break; }
                  }
                }
              }
              if (next.length) { p.routes[p.stop] = next; p.path = 0; }
              else { p.state = "idle"; p.until = now + 1500; s.setVelocity(0, 0); }
              p.progressAt = now;
            }
          }
        }
        const step = p.state === "walking" && now >= p.dangerUntil && this.talking !== p ?
          Math.floor(now / 220) % 2 : 0;
        const key = texture(this.scene, p.def.palette, p.direction, step);
        if (s.texture.key !== key) s.setTexture(key);
        s.setDepth(Math.round(s.y + 12));
      }
      if (!allowInteraction) { this.close(); this.prompt.hidden = true; return; }
      const talk = Phaser.Input.Keyboard.JustDown(this.talkKey);
      const escape = Phaser.Input.Keyboard.JustDown(this.escapeKey);
      if (escape || (talk && this.talking)) this.close();
      else if (talk && nearest) {
        this.talking = nearest; this.name.textContent = nearest.def.name; this.line.textContent = nearest.def.line;
        this.dialog.hidden = false;
      }
      this.prompt.hidden = !nearest || !!this.talking;
      if (nearest) this.prompt.textContent = "E · Talk to " + nearest.def.name;
    }

    destroy() {
      this.close(); this.prompt.hidden = true;
      this.closeButton.removeEventListener("click", this.close);
      for (const p of this.people) p.sprite.destroy();
      this.people.length = 0;
    }
  }
  window.DustCivilians = { Civilians, direction };
})();
