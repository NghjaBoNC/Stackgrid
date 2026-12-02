import { FlowField } from './FlowField.js?v=4';

export class GameState {
  constructor() {
    this.size = 61;       // Toàn bộ chiến trường 61x61 (0..60)
    this.center = 30;     // Tâm bản đồ
    this.buildMin = 20;   // Khu căn cứ 21x21 ở giữa (20..40)
    this.buildMax = 40;
    this.coreMin = 29;    // Lõi Core 3x3 (29..31)
    this.coreMax = 31;

    this.coreHp = 1000;
    this.maxCoreHp = 1000;
    this.wave = 1;
    this.enemies = [];
    this.nextEnemyId = 1;
    this.gridVersion = 1;
    this.events = [];

    // 0: Đất trống, 1: Tường/Công trình, 2: Core 3x3
    this.grid = Array.from({ length: this.size }, () => new Uint8Array(this.size));
    for (let z = this.coreMin; z <= this.coreMax; z++) {
      for (let x = this.coreMin; x <= this.coreMax; x++) {
        this.grid[z][x] = 2;
      }
    }

    this.flowField = new FlowField(this.size, this.buildMin, this.buildMax);
    this.flowField.compute(this.grid);
  }

  isBuildZone(gx, gz) {
    return gx >= this.buildMin && gx <= this.buildMax && gz >= this.buildMin && gz <= this.buildMax;
  }

  isCoreZone(gx, gz) {
    return gx >= this.coreMin && gx <= this.coreMax && gz >= this.coreMin && gz <= this.coreMax;
  }

  toggleTestWall(gx, gz) {
    if (gx < 0 || gx >= this.size || gz < 0 || gz >= this.size) return false;

    if (!this.isBuildZone(gx, gz)) {
      this.events.push({ type: 'TOAST', msg: '⚠️ Ngoài vùng căn cứ! Chỉ được xây trong khung 21×21 ở giữa.' });
      return false;
    }
    if (this.isCoreZone(gx, gz)) {
      this.events.push({ type: 'TOAST', msg: '💠 Đây là khu vực Core trung tâm!' });
      return false;
    }

    if (this.grid[gz][gx] === 1) {
      this.grid[gz][gx] = 0;
      this.flowField.compute(this.grid);
      this.gridVersion++;
      this.events.push({ type: 'TOAST', msg: `🗑️ Đã gỡ tường (${gx - 20}, ${gz - 20})` });
      return true;
    }

    const occupied = this.enemies.some(e => Math.round(e.x) === gx && Math.round(e.z) === gz);
    if (occupied) {
      this.events.push({ type: 'TOAST', msg: '👾 Có quái đang đứng trên ô này!' });
      return false;
    }

    if (!this.flowField.canPlace(this.grid, gx, gz)) {
      this.events.push({ type: 'TOAST', msg: '🚫 Không được bít kín lối vào Core!' });
      return false;
    }

    this.grid[gz][gx] = 1;
    this.flowField.compute(this.grid);
    this.gridVersion++;
    this.events.push({ type: 'TOAST', msg: `🧱 Đã đặt tường (${gx - 20}, ${gz - 20})` });
    return true;
  }

  clearAllWalls() {
    for (let z = this.buildMin; z <= this.buildMax; z++) {
      for (let x = this.buildMin; x <= this.buildMax; x++) {
        if (this.grid[z][x] === 1) this.grid[z][x] = 0;
      }
    }
    this.flowField.compute(this.grid);
    this.gridVersion++;
  }

  resetCoreIfDestroyed() {
    if (this.coreHp <= 0) {
      this.coreHp = this.maxCoreHp;
      this.wave = 1;
      this.enemies = [];
      this.events.push({ type: 'TOAST', msg: '💥 Core đã vỡ! Khởi động lại phòng tuyến...' });
    }
  }
}
