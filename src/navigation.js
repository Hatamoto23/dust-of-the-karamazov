/* Shared, low-resolution navigation for the field. No physics objects are created. */
(function () {
  "use strict";

  const CELL = 32;
  const CLEARANCE = 7;

  class Navigation {
    constructor(bounds, obstacles) {
      this.bounds = bounds;
      this.obstacles = obstacles;
      this.cols = Math.floor(bounds.width / CELL);
      this.rows = Math.floor(bounds.height / CELL);
      this.nodes = [];
      this.edges = [];
      this.targetCell = -1;
      this.targetGrid = null;
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          const point = { x: (x + .5) * CELL, y: (y + .5) * CELL };
          this.nodes.push(this.isFree(point.x, point.y) ? point : null);
          this.edges.push([]);
        }
      }
      for (let i = 0; i < this.nodes.length; i++) {
        if (!this.nodes[i]) continue;
        const x = i % this.cols, y = Math.floor(i / this.cols);
        for (const [nx, ny] of [[x + 1, y], [x, y + 1]]) {
          if (nx >= this.cols || ny >= this.rows) continue;
          const j = ny * this.cols + nx;
          if (this.nodes[j] && this.clearSegment(this.nodes[i], this.nodes[j])) {
            this.edges[i].push(j);
            this.edges[j].push(i);
          }
        }
      }
      this.distance = new Int32Array(this.nodes.length);
      this.distance.fill(-1);
    }

    isFree(x, y, radius = CLEARANCE) {
      if (x < radius || y < radius || x > this.bounds.width - radius || y > this.bounds.height - radius) return false;
      return !this.obstacles.some((o) => x + radius > o.x && x - radius < o.x + o.width &&
        y + radius > o.y && y - radius < o.y + o.height);
    }

    // Test a movement segment against scenery expanded by the actor clearance.
    clearSegment(a, b) {
      const dx = b.x - a.x, dy = b.y - a.y;
      for (const o of this.obstacles) {
        const left = o.x - CLEARANCE, right = o.x + o.width + CLEARANCE;
        const top = o.y - CLEARANCE, bottom = o.y + o.height + CLEARANCE;
        // Actors can touch the expanded margin after physics separation.
        // Permit movement out through the nearest edge of that margin.
        if (a.x > left && a.x < right && a.y > top && a.y < bottom) {
          const exits = [
            [a.x - left, b.x <= left], [right - a.x, b.x >= right],
            [a.y - top, b.y <= top], [bottom - a.y, b.y >= bottom]
          ];
          const nearest = Math.min(...exits.map((e) => e[0]));
          if (exits.some((e) => e[0] <= nearest + .01 && e[1])) continue;
        }
        let near = 0, far = 1;
        for (const [origin, delta, min, max] of [
          [a.x, dx, left, right], [a.y, dy, top, bottom]
        ]) {
          if (Math.abs(delta) < 1e-8) {
            if (origin <= min || origin >= max) { far = -1; break; }
          } else {
            const t1 = (min - origin) / delta, t2 = (max - origin) / delta;
            near = Math.max(near, Math.min(t1, t2));
            far = Math.min(far, Math.max(t1, t2));
          }
        }
        if (near < far && far > 0 && near < 1) return false;
      }
      return true;
    }

    nearestNode(point) {
      const gx = Math.floor(point.x / CELL), gy = Math.floor(point.y / CELL);
      let best = -1, bestDistance = Infinity;
      for (let y = Math.max(0, gy - 2); y <= Math.min(this.rows - 1, gy + 2); y++) {
        for (let x = Math.max(0, gx - 2); x <= Math.min(this.cols - 1, gx + 2); x++) {
          const i = y * this.cols + x, node = this.nodes[i];
          if (!node) continue;
          const d = (node.x - point.x) ** 2 + (node.y - point.y) ** 2;
          if (d < bestDistance && this.clearSegment(point, node)) { best = i; bestDistance = d; }
        }
      }
      return best;
    }

    setTarget(point) {
      const grid = Math.floor(point.x / CELL) + "," + Math.floor(point.y / CELL);
      if (grid === this.targetGrid) return;
      this.targetGrid = grid;
      const target = this.nearestNode(point);
      if (target < 0) this.targetGrid = null;
      if (target === this.targetCell) return;
      this.targetCell = target;
      this.distance.fill(-1);
      if (target < 0) return;
      const queue = [target];
      this.distance[target] = 0;
      for (let head = 0; head < queue.length; head++) {
        const i = queue[head];
        for (const j of this.edges[i]) {
          if (this.distance[j] !== -1) continue;
          this.distance[j] = this.distance[i] + 1;
          queue.push(j);
        }
      }
    }

    waypoint(position, target) {
      if (this.clearSegment(position, target)) return target;
      const i = this.nearestNode(position);
      if (i < 0 || this.distance[i] < 0) return null;
      let best = i;
      for (const j of this.edges[i]) {
        if (this.distance[j] >= 0 && this.distance[j] < this.distance[best] &&
          this.clearSegment(position, this.nodes[j])) best = j;
      }
      return this.nodes[best];
    }

    // Used at load time for fixed civilian patrols. The shared field is rebuilt
    // for the player by the next combat update.
    route(start, goal) {
      if (this.clearSegment(start, goal)) return [goal];
      this.setTarget(goal);
      let i = this.nearestNode(start);
      if (i < 0 || this.distance[i] < 0) return [];
      const nodes = [this.nodes[i]];
      while (this.distance[i] > 0) {
        const next = this.edges[i].find((j) => this.distance[j] === this.distance[i] - 1);
        if (next === undefined) return [];
        i = next;
        nodes.push(this.nodes[i]);
      }
      if (!this.clearSegment(nodes[nodes.length - 1], goal)) return [];
      nodes.push(goal);
      const result = [];
      let anchor = start, cursor = 0;
      while (cursor < nodes.length) {
        let far = nodes.length - 1;
        while (far > cursor && !this.clearSegment(anchor, nodes[far])) far--;
        if (!this.clearSegment(anchor, nodes[far])) return [];
        result.push(nodes[far]);
        anchor = nodes[far]; cursor = far + 1;
      }
      return result;
    }
  }

  window.DustNavigation = { Navigation, CELL };
})();
