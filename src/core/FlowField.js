export class FlowField {
  constructor(size = 21) {
    this.size = size;
    this.dist = Array.from({ length: size }, () => Float32Array.from({ length: size }, () => Infinity));
    this.vx = Array.from({ length: size }, () => Float32Array.from({ length: size }, () => 0));
    this.vz = Array.from({ length: size }, () => Float32Array.from({ length: size }, () => 0));
  }

  inBounds(x, z) {
    return x >= 0 && x < this.size && z >= 0 && z < this.size;
  }

  compute(grid) {
    const N = this.size;
    const queue = [];

    for (let z = 0; z < N; z++) {
      for (let x = 0; x < N; x++) {
        this.dist[z][x] = Infinity;
        this.vx[z][x] = 0;
        this.vz[z][x] = 0;
        if (grid[z][x] === 2) {
          this.dist[z][x] = 0;
          queue.push({ x, z, d: 0 });
        }
      }
    }

    const dirs = [
      { dx: 1, dz: 0, cost: 1 },
      { dx: -1, dz: 0, cost: 1 },
      { dx: 0, dz: 1, cost: 1 },
      { dx: 0, dz: -1, cost: 1 },
      { dx: 1, dz: 1, cost: 1.414 },
      { dx: 1, dz: -1, cost: 1.414 },
      { dx: -1, dz: 1, cost: 1.414 },
      { dx: -1, dz: -1, cost: 1.414 }
    ];

    let head = 0;
    while (head < queue.length) {
      queue.sort((a, b) => a.d - b.d);
      const cur = queue[head++];
      if (cur.d > this.dist[cur.z][cur.x]) continue;

      for (const dir of dirs) {
        const nx = cur.x + dir.dx;
        const nz = cur.z + dir.dz;
        if (!this.inBounds(nx, nz) || grid[nz][nx] === 1) continue;

        // Chống cắt góc tường khi đi chéo
        if (dir.dx !== 0 && dir.dz !== 0) {
          if (grid[cur.z][cur.x + dir.dx] === 1 || grid[cur.z + dir.dz][cur.x] === 1) continue;
        }

        const nd = cur.d + dir.cost;
        if (nd < this.dist[nz][nx]) {
          this.dist[nz][nx] = nd;
          queue.push({ x: nx, z: nz, d: nd });
        }
      }
    }

    // Tạo vector hướng di chuyển mượt từ gradient khoảng cách
    for (let z = 0; z < N; z++) {
      for (let x = 0; x < N; x++) {
        if (grid[z][x] !== 0 || !Number.isFinite(this.dist[z][x])) continue;
        let bestX = 0, bestZ = 0, minD = this.dist[z][x];

        for (const dir of dirs) {
          const nx = x + dir.dx;
          const nz = z + dir.dz;
          if (!this.inBounds(nx, nz) || grid[nz][nx] === 1) continue;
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
    const N = this.size;
    if (gx <= 0 || gx >= N - 1 || gz <= 0 || gz >= N - 1) return false;
    if (grid[gz][gx] !== 0) return false;

    const copy = grid.map(row => row.slice());
    copy[gz][gx] = 1;

    const testField = new FlowField(N);
    testField.compute(copy);

    // Kiểm tra toàn bộ 4 viền Spawn Zone vẫn còn đường về Core
    for (let i = 0; i < N; i++) {
      if (!Number.isFinite(testField.dist[0][i])) return false;
      if (!Number.isFinite(testField.dist[N - 1][i])) return false;
      if (!Number.isFinite(testField.dist[i][0])) return false;
      if (!Number.isFinite(testField.dist[i][N - 1])) return false;
    }
    return true;
  }

  getVector(x, z) {
    const gx = Math.max(0, Math.min(this.size - 1, Math.round(x)));
    const gz = Math.max(0, Math.min(this.size - 1, Math.round(z)));
    return { vx: this.vx[gz][gx], vz: this.vz[gz][gx] };
  }
}
