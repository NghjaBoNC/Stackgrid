export class WaveDirector {
  constructor(state) {
    this.state = state;
    this.waveTimer = 2.0;
    this.spawnQueue = [];
    this.spawnCooldown = 0;
  }

  triggerWave() {
    const w = this.state.wave;
    const count = 6 + w * 2;
    const hp = 80 + w * 25;
    const speed = Math.min(3.4, 1.85 + w * 0.08);

    // Chọn 2-4 cửa xuất phát ngẫu nhiên ở 4 rìa bản đồ
    const edges = [0, 1, 2, 3].sort(() => Math.random() - 0.5).slice(0, Math.min(4, 2 + Math.floor(w / 2)));
    for (let i = 0; i < count; i++) {
      const edge = edges[i % edges.length];
      const pos = 2 + Math.floor(Math.random() * (this.state.size - 4));
      let x = 0, z = 0;
      if (edge === 0) { x = pos; z = 0; }
      else if (edge === 1) { x = pos; z = this.state.size - 1; }
      else if (edge === 2) { x = 0; z = pos; }
      else { x = this.state.size - 1; z = pos; }

      this.spawnQueue.push({ x, z, hp, maxHp: hp, speed, dmg: 25 });
    }
    this.state.wave++;
  }

  step(dt) {
    const s = this.state;

    if (this.spawnQueue.length === 0) {
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) {
        this.triggerWave();
        this.waveTimer = 11.0;
      }
    } else {
      this.spawnCooldown -= dt;
      if (this.spawnCooldown <= 0) {
        const spec = this.spawnQueue.shift();
        s.enemies.push({
          id: s.nextEnemyId++,
          x: spec.x,
          z: spec.z,
          hp: spec.hp,
          maxHp: spec.maxHp,
          speed: spec.speed,
          dmg: spec.dmg
        });
        this.spawnCooldown = 0.35;
      }
    }

    // Di chuyển quái theo Flow Field
    for (let i = s.enemies.length - 1; i >= 0; i--) {
      const e = s.enemies[i];
      const { vx, vz } = s.flowField.getVector(e.x, e.z);
      e.x += vx * e.speed * dt;
      e.z += vz * e.speed * dt;

      // Kiểm tra chạm vùng Core 3x3 (tâm 10,10 bán kính 1.35)
      if (Math.abs(e.x - 10) <= 1.35 && Math.abs(e.z - 10) <= 1.35) {
        s.coreHp = Math.max(0, s.coreHp - e.dmg);
        s.events.push({ type: 'CORE_HIT', x: e.x, z: e.z });
        s.enemies.splice(i, 1);
      }
    }

    s.resetCoreIfDestroyed();
  }
}
