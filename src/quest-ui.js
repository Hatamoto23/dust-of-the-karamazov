/* HUD views derived from the mission tracker and shared world geometry. */
(function () {
  "use strict";
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  function project(point, bounds, width, height) {
    return { x: clamp(point.x, 0, bounds.width) * width / bounds.width,
      y: clamp(point.y, 0, bounds.height) * height / bounds.height };
  }
  const HEADINGS = { east: 0, "south-east": Math.PI / 4, south: Math.PI / 2,
    "south-west": 3 * Math.PI / 4, west: Math.PI, "north-west": -3 * Math.PI / 4,
    north: -Math.PI / 2, "north-east": -Math.PI / 4 };

  function drawWorld(ctx, world, layout, width, height) {
    ctx.save();
    ctx.scale(width / world.FIELD.width, height / world.FIELD.height);
    ctx.fillStyle = "#aa8052"; ctx.fillRect(0, 0, world.FIELD.width, world.FIELD.height);
    ctx.fillStyle = "#87905c";
    for (const bank of layout.banks) ctx.fillRect(bank.x, bank.y, bank.width, bank.height);
    ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.strokeStyle = "#d1a069";
    for (const road of world.ROADS) {
      ctx.lineWidth = road.width; ctx.beginPath();
      road.points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.stroke();
    }
    ctx.fillStyle = "#527e7a";
    for (const water of layout.water) ctx.fillRect(water.x, water.y, water.width, water.height);
    const b = layout.bridge;
    ctx.fillStyle = "#bc9563"; ctx.fillRect(b.x, b.y, b.width, b.height);
    ctx.fillStyle = "#715239";
    for (const r of layout.rails) ctx.fillRect(r.x, r.y, r.width, r.height);
    const buildings = new Set(["saloon", "sheriff", "store", "house", "cabin"]);
    for (const o of layout.objects) {
      if (o.kind === "garden") {
        ctx.fillStyle = "#76804b"; ctx.fillRect(o.x, o.y, o.spec.w, o.spec.h);
      } else if (o.foot) {
        ctx.fillStyle = buildings.has(o.kind) ? "#63452f" : "#75583a";
        const f = o.foot; ctx.fillRect(f.x, f.y, f.width, f.height);
      }
    }
    ctx.restore();
  }

  class MiniMap {
    constructor(canvas, world, layout, makeCanvas = () => document.createElement("canvas")) {
      this.canvas = canvas; this.bounds = world.FIELD;
      this.ctx = canvas.getContext("2d");
      this.base = makeCanvas(); this.base.width = canvas.width; this.base.height = canvas.height;
      drawWorld(this.base.getContext("2d"), world, layout, canvas.width, canvas.height);
      this.elapsed = Infinity;
    }
    update(player, facing, destination, delta) {
      this.elapsed += Number.isFinite(delta) ? Math.max(0, delta) : 0;
      // A changed destination is drawn immediately, even while standing still.
      const key = destination ? destination.key : "";
      if (this.elapsed < 100 && this.destinationKey === key) return;
      this.elapsed = 0; this.destinationKey = key;
      const g = this.ctx, w = this.canvas.width, h = this.canvas.height;
      g.clearRect(0, 0, w, h); g.drawImage(this.base, 0, 0);
      if (destination) {
        const p = project(destination, this.bounds, w, h);
        g.beginPath(); g.moveTo(p.x, p.y - 5); g.lineTo(p.x + 5, p.y);
        g.lineTo(p.x, p.y + 5); g.lineTo(p.x - 5, p.y); g.closePath();
        g.fillStyle = "#ffd079"; g.strokeStyle = "#39291b"; g.lineWidth = 2; g.fill(); g.stroke();
      }
      const p = project(player, this.bounds, w, h);
      g.save(); g.translate(p.x, p.y); g.rotate(HEADINGS[facing] ?? HEADINGS.south);
      g.beginPath(); g.moveTo(6, 0); g.lineTo(-4, -4); g.lineTo(-2, 0); g.lineTo(-4, 4); g.closePath();
      g.fillStyle = "#fff2cf"; g.strokeStyle = "#35271d"; g.lineWidth = 2; g.fill(); g.stroke(); g.restore();
    }
    refresh() { this.elapsed = Infinity; }
  }

  function renderJournal(root, entries) {
    root.replaceChildren();
    if (!entries.length) { root.textContent = "No missions recorded."; return; }
    for (const entry of entries) {
      const card = document.createElement("article"); card.className = "journal-entry";
      const heading = document.createElement("h3"); heading.textContent = entry.title;
      const status = document.createElement("span"); status.className = "journal-status"; status.textContent = entry.status;
      heading.appendChild(status); card.appendChild(heading);
      const description = document.createElement("p"); description.textContent = entry.description; card.appendChild(description);
      const list = document.createElement("ol");
      for (const objective of entry.objectives) {
        const li = document.createElement("li"); li.className = "objective-" + objective.status.toLowerCase();
        li.textContent = objective.status + " · " + objective.goal; list.appendChild(li);
      }
      card.appendChild(list);
      if (entry.consequence) {
        const note = document.createElement("p"); note.className = "journal-consequence";
        note.textContent = entry.consequence; card.appendChild(note);
      }
      root.appendChild(card);
    }
  }

  class QuestUI {
    constructor(tracker, world, layout) {
      this.tracker = tracker; this.bar = document.querySelector(".mission-bar");
      this.mapPanel = document.getElementById("minimap-panel");
      this.map = new MiniMap(document.getElementById("minimap"), world, layout);
      this.title = document.getElementById("mission-title"); this.goal = document.getElementById("mission-goal");
      this.progress = document.getElementById("mission-progress");
      this.list = document.getElementById("mission-objectives");
      this.toggle = document.getElementById("mission-expand");
      this.expanded = false; this.key = "";
      this.click = () => {
        this.expanded = !this.expanded; this.key = "";
        this.toggle.setAttribute("aria-expanded", String(this.expanded));
        this.toggle.textContent = this.expanded ? "Less" : "Objectives";
        this.list.hidden = !this.expanded;
      };
      this.toggle.addEventListener("click", this.click);
      this.stop = (event) => event.stopPropagation();
      this.controls = [this.bar, document.getElementById("journal-button")];
      for (const el of this.controls) for (const type of ["pointerdown", "mousedown", "touchstart"])
        el.addEventListener(type, this.stop);
    }
    visible(value) {
      this.bar.hidden = !value; this.mapPanel.hidden = !value;
      if (value) this.map.refresh();
    }
    update(player, facing, resolveNpc, delta) {
      const state = this.tracker.state;
      const key = [state.mission, state.step, state.accepted,
        state.encounter ? state.encounter.defeated.length : "-", this.expanded].join("|");
      if (key !== this.key) {
        const info = this.tracker.describe();
        this.key = key; this.title.textContent = info.title; this.goal.textContent = info.goal;
        this.progress.textContent = info.status + (info.progress ? " · " + info.progress : "");
        this.list.replaceChildren();
        const current = this.tracker.current();
        if (this.expanded && current) {
          for (const objective of this.tracker.objectives(current.mission, this.tracker.state.mission)) {
            const li = document.createElement("li");
            li.className = "objective-" + objective.status.toLowerCase();
            li.textContent = objective.status + " · " + objective.goal; this.list.appendChild(li);
          }
        }
      }
      this.map.update(player, facing, this.tracker.destination(resolveNpc), delta);
    }
    destroy() {
      this.toggle.removeEventListener("click", this.click);
      for (const el of this.controls) for (const type of ["pointerdown", "mousedown", "touchstart"])
        el.removeEventListener(type, this.stop);
      this.visible(false);
    }
  }
  window.DustQuestUI = { project, drawWorld, MiniMap, QuestUI, renderJournal };
})();
