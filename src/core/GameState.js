import { FlowField } from './FlowField.js';

export class GameState {
  constructor() {
    this.size = 21;
    this.coreMin = 9;
    this.coreMax = 11;
    this.coreHp = 1000;
    this.maxCoreHp = 1000;
    this.wave = 1;
    this.enemies = [];
    this.nextEnemyId = 1;
    this.gridVersion = 1;
    this.events = [];

    // 0: Đất trống, 1: Vật cản/Công trình, 2: Core 3x3
    this.grid = Array.from({ length: this.size }, () => Uint8Array.from({ length: this.size }, () => 0));
    for (let z = this.coreMin; z <= this.coreMax; z++) {
      for (let x = this.coreMin; x <= this.coreMax; x++) {
        this.grid[z][x] = 2;
      }
    }

    this.flowField = new FlowField(this.size);
    this.flowField.compute(this.grid);
  }

  isSpawnZone(gx, gz) {
    return gx === 0 || gx === this.size - 1 || gz === 0 || gz === this.size - 1;
  }

  isCoreZone(gx, gz) {
    return gx >= this.coreMin && gx <= this.coreMax && gz >= this.coreMin && gz <= this.coreMax;
  }

  toggleTestWall(gx, gz) {
    if (this.isSpawnZone(gx, gz)) {
      this.events.push({ type: 'TOAST', msg: '⚠️ Không thể xây trên vùng rìa quái xuất hiện!' });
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
      return true;
    }

    // Không cho đặt đè lên ô đang có quái đứng
    const occupied = this.enemies.some(e => Math.round(e.x) === gx && Math.round(e.z) === gz);
    if (occupied) {
      this.events.push({ type: 'TOAST', msg: '👾 Có quái đang đứng trên ô này!' });
      return false;
    }

    if (!this.flowField.canPlace(this.grid, gx, gz)) {
      this.events.push({ type: 'TOAST', msg: '🚫 Không được bít kín đường đi tới Core!' });
      return false;
    }

    this.grid[gz][gx] = 1;
    this.flowField.compute(this.grid);
    this.gridVersion++;
    return true;
  }

  clearAllWalls() {
    for (let z = 0; z < this.size; z++) {
      for (let x = 0; x < this.size; x++) {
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
