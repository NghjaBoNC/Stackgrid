class MinHeap {
  constructor() {
    this.data = [];
  }
  push(node) {
    const a = this.data;
    a.push(node);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].d <= node.d) break;
      a[i] = a[p];
      i = p;
    }
    a[i] = node;
  }
  pop() {
    const a = this.data;
    if (a.length === 0) return null;
    const top = a[0];
    const last = a.pop();
    if (a.length > 0) {
      let i = 0;
      const half = a.length >> 1;
      while (i < half) {
        let left = (i << 1) + 1;
        let right = left + 1;
        let best = right < a.length && a[right].d < a[left].d ? right : left;
        if (last.d <= a[best].d) break;
        a[i] = a[best];
        i = best;
      }
      a[i] = last;
    }
    return top;
  }
  get size() {
    return this.data.length;
  }
}

const DIRS = [
  { dx: 1, dz: 0, cost: 1 },
  { dx: -1, dz: 0, cost: 1 },
  { dx: 0, dz: 1, cost: 1 },
  { dx: 0, dz: -1, cost: 1 },
  { dx: 1, dz: 1, cost: 1.4142 },
  { dx: 1, dz: -1, cost: 1.4142 },
  { dx: -1, dz: 1, cost: 1.4142 },
  { dx: -1, dz: -1, cost: 1.4142 }
];

export class FlowField {
  constructor(size = 61, buildMin = 20, buildMax = 40) {
    this.size = size;
    this.buildMin = buildMin;
    this.buildMax = buildMax;
    this.dist = Array.from({ length: size }, () => new Float32Array(size));
    this.vx = Array.from({ length: size }, () => new Float32Array(size));
    this.vz = Array.from({ length: size }, () => new Float32Array(size));
  }

  compute(grid) {
    const N = this.size;
    const heap = new MinHeap();

    for (let z = 0; z < N; z++) {
      this.dist[z].fill(Infinity);
      this.vx[z].fill(0);
      this.vz[z].fill(0);
      for (let x = 0; x < N; x++) {
        if (grid[z][x] === 2) {
          this.dist[z][x] = 0;
          heap.push({ x, z, d: 0 });
        }
      }
    }

    while (heap.size > 0) {
      const cur = heap.pop();
      if (cur.d > this.dist[cur.z][cur.x]) continue;

      for (let i = 0; i < 8; i++) {
        const dir = DIRS[i];
        const nx = cur.x + dir.dx;
        const nz = cur.z + dir.dz;
        if (nx < 0 || nx >= N || nz < 0 || nz >= N || grid[nz][nx] === 1) continue;

        if (dir.dx !== 0 && dir.dz !== 0) {
          if (grid[cur.z][cur.x + dir.dx] === 1 || grid[cur.z + dir.dz][cur.x] === 1) continue;
        }

        const nd = cur.d + dir.cost;
        if (nd < this.dist[nz][nx]) {
          this.dist[nz][nx] = nd;
          heap.push({ x: nx, z: nz, d: nd });
        }
      }
    }

    for (let z = 0; z < N; z++) {
      for (let x = 0; x < N; x++) {
        if (grid[z][x] !== 0 || !Number.isFinite(this.dist[z][x])) continue;
        let bestX = 0, bestZ = 0, minD = this.dist[z][x];

        for (let i = 0; i < 8; i++) {
          const dir = DIRS[i];
          const nx = x + dir.dx;
          const nz = z + dir.dz;
          if (nx < 0 || nx >= N || nz < 0 || nz >= N || grid[nz][nx] === 1) continue;
          if (dir.dx !== 0 && dir.dz !== 0) {
            if (grid[z][x + dir.dx] === 1 || grid[z + dir.dz][x] === 1) continue;
          }
          if (this.dist[nz][nx] < minD) {
            minD = this.dist[nz][nx];
            bestX = dir.dx;
            bestZ = dir.dz;
          }
        }

        const len = Math.hypot(bestX, bestZ);
        if (len > 0) {
          this.vx[z][x] = bestX / len;
          this.vz[z][x] = bestZ / len;
        }
      }
    }
  }

  canPlace(grid, gx, gz) {
    const bMin = this.buildMin;
    const bMax = this.buildMax;
    if (gx < bMin || gx > bMax || gz < bMin || gz > bMax) return false;
    if (grid[gz][gx] !== 0) return false;

    // Kiểm tra nhanh: nếu quanh ô đặt có dưới 2 vật cản/biên vùng xây thì không thể bít đường
    let adjBlocked = 0;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dz === 0) continue;
        const nx = gx + dx, nz = gz + dz;
        if (nx < bMin || nx > bMax || nz < bMin || nz > bMax || grid[nz][nx] === 1) adjBlocked++;
      }
    }
    if (adjBlocked < 2) return true;

    const copy = grid.map(row => row.slice());
    copy[gz][gx] = 1;

    const testField = new FlowField(this.size, bMin, bMax);
    testField.compute(copy);

    // Chỉ cần 4 cạnh của căn cứ 21x21 vẫn thông vào Core là toàn bộ 61x61 đều thông
    for (let i = bMin; i <= bMax; i++) {
      if (!Number.isFinite(testField.dist[bMin][i])) return false;
      if (!Number.isFinite(testField.dist[bMax][i])) return false;
      if (!Number.isFinite(testField.dist[i][bMin])) return false;
      if (!Number.isFinite(testField.dist[i][bMax])) return false;
    }
    return true;
  }

  getVector(x, z) {
    const gx = Math.max(0, Math.min(this.size - 1, Math.round(x)));
    const gz = Math.max(0, Math.min(this.size - 1, Math.round(z)));
    return { vx: this.vx[gz][gx], vz: this.vz[gz][gx] };
  }
}
