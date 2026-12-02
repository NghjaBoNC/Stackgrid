import { CHIP_TYPES, CHIP_MAP, MAX_STACK, MAX_POWER_LV, getUpgradeCost } from './chips.js?v=2';

const GRID_COLS = 6;
const GRID_ROWS = 9;

// 2 nhánh đường đi trên bàn 6x9 tạo thành chữ E cân đối:
// Nhánh 1 (P1): Spawn (5,0) -> trái tới (0,0) -> xuống (0,4) -> phải qua hành lang giữa tới Core (5,4)
const PATH_P1 = [
  { c: 5, r: 0 }, { c: 0, r: 0 }, { c: 0, r: 4 }, { c: 5, r: 4 }
];
// Nhánh 2 (P2): Spawn (5,8) -> trái tới (0,8) -> lên (0,4) -> phải qua hành lang giữa tới Core (5,4)
const PATH_P2 = [
  { c: 5, r: 8 }, { c: 0, r: 8 }, { c: 0, r: 4 }, { c: 5, r: 4 }
];

// Khoang trên (cols 1..5, rows 1..3) = Bàn Chip P1 | Khoang dưới (cols 1..5, rows 5..7) = Bàn Chip P2
function getSlotOwner(c, r) {
  if (c >= 1 && c <= 5 && r >= 1 && r <= 3) return 1;
  if (c >= 1 && c <= 5 && r >= 5 && r <= 7) return 2;
  return 0;
}

class StackgridECoop {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');

    this.sp = 100;
    this.summonCost = 10;
    this.lives = 3;
    this.wave = 1;
    this.waveTimer = 2.0;
    this.spawnQueue = [];
    this.spawnCd = 0;

    this.botEnabled = true;
    this.botTimer = 2.2;

    this.powerLv = { pulse: 1, frost: 1, atom: 1, coregen: 1 };
    this.slots = new Map();
    this.enemies = [];
    this.projectiles = [];
    this.floats = [];
    this.nextEnemyId = 1;

    this.selectedKey = null;
    this.dragState = null;

    this.cellSize = 52;
    this.offsetX = 0;
    this.offsetY = 0;

    this.initDeckUI();
    this.bindEvents();
    this.resize();
    window.addEventListener('resize', () => this.resize());

    this.spawnChipFor(1, 'pulse');
    this.spawnChipFor(2, 'frost');

    this.lastTime = performance.now();
    requestAnimationFrame(t => this.loop(t));
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const padX = 8, padY = 8;
    this.cellSize = Math.floor(Math.min((rect.width - padX) / GRID_COLS, (rect.height - padY) / GRID_ROWS));
    this.offsetX = Math.floor((rect.width - this.cellSize * GRID_COLS) / 2);
    this.offsetY = Math.floor((rect.height - this.cellSize * GRID_ROWS) / 2);
  }

  gridToPx(c, r) {
    return {
      x: this.offsetX + (c + 0.5) * this.cellSize,
      y: this.offsetY + (r + 0.5) * this.cellSize
    };
  }

  pxToGrid(px, py) {
    const c = Math.floor((px - this.offsetX) / this.cellSize);
    const r = Math.floor((py - this.offsetY) / this.cellSize);
    if (c < 0 || c >= GRID_COLS || r < 0 || r >= GRID_ROWS) return null;
    return { c, r };
  }

  initDeckUI() {
    const bar = document.getElementById('deckBar');
    bar.innerHTML = CHIP_TYPES.map(ch => `
      <div class="deck-card" id="deck_${ch.id}" data-id="${ch.id}">
        <span class="dc-lv" id="lv_${ch.id}">Lv.1</span>
        <span class="dc-ico">${ch.icon}</span>
        <span class="dc-nm">${ch.name}</span>
        <span class="dc-cost" id="cost_${ch.id}">100⚡</span>
      </div>
    `).join('');

    bar.querySelectorAll('.deck-card').forEach(el => {
      el.onclick = () => this.upgradeChip(el.dataset.id);
    });
  }

  upgradeChip(typeId) {
    const lv = this.powerLv[typeId];
    if (lv >= MAX_POWER_LV) return;
    const cost = getUpgradeCost(lv);
    if (this.sp < cost) {
      this.setTip(`⚠️ Cần <b>${cost} SP</b> để nâng cấp ${CHIP_MAP[typeId].name}!`);
      return;
    }
    this.sp -= cost;
    this.powerLv[typeId] = lv + 1;
    this.setTip(`⬆️ Đã nâng <b>${CHIP_MAP[typeId].name}</b> lên <b>Lv.${lv + 1}</b>!`);
    this.updateHUD();
  }

  setTip(html) {
    document.getElementById('tipTxt').innerHTML = html;
  }

  spawnChipFor(owner, forcedType = null) {
    const empties = [];
    const rStart = owner === 1 ? 1 : 5;
    for (let r = rStart; r < rStart + 3; r++) {
      for (let c = 1; c <= 5; c++) {
        const key = `${c},${r}`;
        if (!this.slots.has(key)) empties.push({ c, r, key });
      }
    }
    if (!empties.length) return false;

    const pick = empties[Math.floor(Math.random() * empties.length)];
    const type = forcedType ? CHIP_MAP[forcedType] : CHIP_TYPES[Math.floor(Math.random() * CHIP_TYPES.length)];
    this.slots.set(pick.key, {
      c: pick.c,
      r: pick.r,
      owner,
      typeId: type.id,
      stack: 1,
      cd: 0.3
    });
    return true;
  }

  tryMergeOrSwap(keyA, keyB) {
    if (keyA === keyB) return;
    const a = this.slots.get(keyA);
    if (!a || a.owner !== 1) return;

    const [cb, rb] = keyB.split(',').map(Number);
    if (getSlotOwner(cb, rb) !== 1) return;

    const b = this.slots.get(keyB);
    if (!b) {
      this.slots.delete(keyA);
      a.c = cb;
      a.r = rb;
      this.slots.set(keyB, a);
      return;
    }

    if (a.typeId === b.typeId && a.stack + b.stack <= MAX_STACK) {
      b.stack += a.stack;
      this.slots.delete(keyA);
      const pos = this.gridToPx(b.c, b.r);
      this.floats.push({ x: pos.x, y: pos.y - 10, txt: `STACK ×${b.stack}!`, color: '#fde047', life: 0.85 });
      this.setTip(`🔥 Đã chồng <b>${CHIP_MAP[b.typeId].name}</b> lên <b>Tầng ×${b.stack}</b>!`);
    } else {
      this.slots.delete(keyA);
      this.slots.delete(keyB);
      const tmpC = a.c, tmpR = a.r;
      a.c = b.c; a.r = b.r;
      b.c = tmpC; b.r = tmpR;
      this.slots.set(keyB, a);
      this.slots.set(keyA, b);
    }
  }

  bindEvents() {
    document.getElementById('btnSummon').onclick = () => {
      if (this.sp < this.summonCost) {
        this.setTip('⚠️ Không đủ SP! Hạ quái trên đường chữ E để nhận SP.');
        return;
      }
      if (!this.spawnChipFor(1)) {
        this.setTip('⚠️ Bàn P1 đã đầy! Hãy chồng các chip cùng loại lại.');
        return;
      }
      this.sp -= this.summonCost;
      this.summonCost += 10;
      this.updateHUD();
    };

    const btnBot = document.getElementById('btnBot');
    btnBot.onclick = () => {
      this.botEnabled = !this.botEnabled;
      btnBot.textContent = `🤖 P2: ${this.botEnabled ? 'ON' : 'OFF'}`;
      btnBot.classList.toggle('active', this.botEnabled);
    };

    this.canvas.addEventListener('pointerdown', e => {
      const rect = this.canvas.getBoundingClientRect();
      const cell = this.pxToGrid(e.clientX - rect.left, e.clientY - rect.top);
      if (!cell) return;
      const key = `${cell.c},${cell.r}`;
      const slot = this.slots.get(key);

      if (slot && slot.owner === 1) {
        this.dragState = {
          fromKey: key,
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          moved: false
        };
      } else if (slot && slot.owner === 2) {
        const ch = CHIP_MAP[slot.typeId];
        this.setTip(`🤝 Đồng đội P2: <b>${ch.name} ×${slot.stack}</b> (${ch.desc})`);
      }
    });

    this.canvas.addEventListener('pointermove', e => {
      if (!this.dragState) return;
      const rect = this.canvas.getBoundingClientRect();
      this.dragState.x = e.clientX - rect.left;
      this.dragState.y = e.clientY - rect.top;
      this.dragState.moved = true;
    });

    const endDrag = e => {
      if (!this.dragState) return;
      const rect = this.canvas.getBoundingClientRect();
      const cell = this.pxToGrid(e.clientX - rect.left, e.clientY - rect.top);
      const fromKey = this.dragState.fromKey;

      if (this.dragState.moved && cell) {
        this.tryMergeOrSwap(fromKey, `${cell.c},${cell.r}`);
        this.selectedKey = null;
      } else {
        if (this.selectedKey && this.selectedKey !== fromKey) {
          this.tryMergeOrSwap(this.selectedKey, fromKey);
          this.selectedKey = null;
        } else {
          this.selectedKey = this.selectedKey === fromKey ? null : fromKey;
          const s = this.slots.get(fromKey);
          if (s) {
            const ch = CHIP_MAP[s.typeId];
            this.setTip(`${ch.icon} <b>${ch.name} (×${s.stack})</b>: ${ch.desc}`);
          }
        }
      }
      this.dragState = null;
    };

    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', () => { this.dragState = null; });
  }

  queueWave() {
    const w = this.wave;
    const isBossWave = w % 5 === 0;
    const count = isBossWave ? 1 : 5 + w * 2;
    const hp = isBossWave ? (650 + w * 320) : (65 + w * 26);
    const speed = isBossWave ? 1.15 : Math.min(2.4, 1.45 + w * 0.04);

    for (let i = 0; i < count; i++) {
      this.spawnQueue.push({ branch: 1, hp, maxHp: hp, speed, isBoss: isBossWave, reward: isBossWave ? 80 : 8 });
      this.spawnQueue.push({ branch: 2, hp, maxHp: hp, speed, isBoss: isBossWave, reward: isBossWave ? 80 : 8 });
    }
    this.wave++;
  }

  stepBot(dt) {
    if (!this.botEnabled) return;
    this.botTimer -= dt;
    if (this.botTimer > 0) return;
    this.botTimer = 2.6;

    const p2Slots = Array.from(this.slots.entries()).filter(([, s]) => s.owner === 2);
    for (let i = 0; i < p2Slots.length; i++) {
      for (let j = i + 1; j < p2Slots.length; j++) {
        const [kA, sA] = p2Slots[i];
        const [kB, sB] = p2Slots[j];
        if (sA.typeId === sB.typeId && sA.stack + sB.stack <= MAX_STACK) {
          sB.stack += sA.stack;
          this.slots.delete(kA);
          const pos = this.gridToPx(sB.c, sB.r);
          this.floats.push({ x: pos.x, y: pos.y - 8, txt: `P2 ×${sB.stack}`, color: '#c084fc', life: 0.7 });
          return;
        }
      }
    }
    if (p2Slots.length < 13) this.spawnChipFor(2);
  }

  step(dt) {
    if (this.spawnQueue.length === 0) {
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) {
        this.queueWave();
        this.waveTimer = 9.0;
      }
    } else {
      this.spawnCd -= dt;
      if (this.spawnCd <= 0) {
        const spec = this.spawnQueue.shift();
        const path = spec.branch === 1 ? PATH_P1 : PATH_P2;
        this.enemies.push({
          id: this.nextEnemyId++,
          path,
          wpIdx: 1,
          c: path[0].c,
          r: path[0].r,
          hp: spec.hp,
          maxHp: spec.maxHp,
          speed: spec.speed,
          isBoss: spec.isBoss,
          reward: spec.reward,
          slowTimer: 0,
          slowFactor: 0
        });
        this.spawnCd = 0.55;
      }
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      const effSpeed = e.speed * (e.slowTimer > 0 ? (1 - e.slowFactor) : 1);

      const target = e.path[e.wpIdx];
      const dx = target.c - e.c;
      const dr = target.r - e.r;
      const dist = Math.hypot(dx, dr);

      if (dist <= effSpeed * dt) {
        e.c = target.c;
        e.r = target.r;
        e.wpIdx++;
        if (e.wpIdx >= e.path.length) {
          this.lives = Math.max(0, this.lives - (e.isBoss ? 2 : 1));
          const pos = this.gridToPx(5, 4);
          this.floats.push({ x: pos.x, y: pos.y, txt: '-1 ❤️', color: '#f43f5e', life: 0.9 });
          this.enemies.splice(i, 1);
          if (this.lives <= 0) {
            this.lives = 3;
            this.wave = 1;
            this.sp = 100;
            this.summonCost = 10;
            this.enemies = [];
            this.slots.clear();
            this.spawnChipFor(1, 'pulse');
            this.spawnChipFor(2, 'frost');
            this.setTip('💥 Cổng Lõi thất thủ! Trận đấu đã được khởi động lại.');
          }
          continue;
        }
      } else {
        e.c += (dx / dist) * effSpeed * dt;
        e.r += (dr / dist) * effSpeed * dt;
      }
    }

    for (const slot of this.slots.values()) {
      const ch = CHIP_MAP[slot.typeId];
      const lv = this.powerLv[slot.typeId];
      slot.cd -= dt;
      if (slot.cd > 0) continue;

      if (ch.id === 'coregen') {
        slot.cd = Math.max(0.6, ch.baseCd - slot.stack * 0.08);
        const gain = ch.spBase * slot.stack + (lv - 1) * 3;
        this.sp += gain;
        const pos = this.gridToPx(slot.c, slot.r);
        this.floats.push({ x: pos.x, y: pos.y - 8, txt: `+${gain}⚡`, color: '#fde047', life: 0.65 });
        continue;
      }

      let bestTarget = null;
      let bestProgress = -1;
      for (const e of this.enemies) {
        const d = Math.hypot(e.c - slot.c, e.r - slot.r);
        if (d <= ch.range) {
          const prog = e.wpIdx * 10 - Math.hypot(e.path[e.wpIdx]?.c - e.c || 0, e.path[e.wpIdx]?.r - e.r || 0);
          if (prog > bestProgress) {
            bestProgress = prog;
            bestTarget = e;
          }
        }
      }

      if (bestTarget) {
        slot.cd = Math.max(0.16, ch.baseCd / (1 + (slot.stack - 1) * 0.35));
        const baseDmg = ch.baseDmg + (lv - 1) * ch.dmgPerLv;
        const totalDmg = Math.round(baseDmg * (1 + (slot.stack - 1) * 0.45));

        const src = this.gridToPx(slot.c, slot.r);
        this.projectiles.push({
          x: src.x,
          y: src.y,
          targetId: bestTarget.id,
          tx: this.gridToPx(bestTarget.c, bestTarget.r).x,
          ty: this.gridToPx(bestTarget.c, bestTarget.r).y,
          color: ch.color,
          dmg: totalDmg,
          typeId: ch.id,
          stack: slot.stack,
          lv,
          speed: 440
        });
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const target = this.enemies.find(e => e.id === p.targetId);
      if (target) {
        const pos = this.gridToPx(target.c, target.r);
        p.tx = pos.x;
        p.ty = pos.y;
      }
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= p.speed * dt) {
        if (target) {
          let finalDmg = p.dmg;
          if (p.typeId === 'atom') {
            const pct = CHIP_MAP.atom.pctHpBase * (1 + (p.stack - 1) * 0.25 + (p.lv - 1) * 0.15);
            finalDmg += Math.round(target.hp * pct);
          } else if (p.typeId === 'frost') {
            target.slowTimer = 2.0;
            target.slowFactor = Math.min(0.65, CHIP_MAP.frost.slowBase + p.stack * 0.06 + p.lv * 0.03);
          }

          target.hp -= finalDmg;
          if (target.hp <= 0) {
            this.sp += target.reward;
            const pos = this.gridToPx(target.c, target.r);
            this.floats.push({ x: pos.x, y: pos.y, txt: `+${target.reward}⚡`, color: '#38bdf8', life: 0.65 });
            this.enemies = this.enemies.filter(e => e.id !== target.id);
          }
        }
        this.projectiles.splice(i, 1);
      } else {
        p.x += (dx / dist) * p.speed * dt;
        p.y += (dy / dist) * p.speed * dt;
      }
    }

    for (let i = this.floats.length - 1; i >= 0; i--) {
      this.floats[i].y -= 24 * dt;
      this.floats[i].life -= dt;
      if (this.floats[i].life <= 0) this.floats.splice(i, 1);
    }

    this.stepBot(dt);
    this.updateHUD();
  }

  updateHUD() {
    document.getElementById('waveLbl').textContent = `🌊 WAVE ${this.wave - 1}`;
    document.getElementById('hpLbl').textContent = `❤️ ${this.lives}/3`;
    document.getElementById('spLbl').textContent = `⚡ ${this.sp} SP`;
    document.getElementById('summonCostLbl').textContent = `${this.summonCost} SP`;
    document.getElementById('btnSummon').disabled = this.sp < this.summonCost;

    for (const ch of CHIP_TYPES) {
      const lv = this.powerLv[ch.id];
      const cost = getUpgradeCost(lv);
      const card = document.getElementById(`deck_${ch.id}`);
      document.getElementById(`lv_${ch.id}`).textContent = lv >= MAX_POWER_LV ? 'MAX' : `Lv.${lv}`;
      document.getElementById(`cost_${ch.id}`).textContent = lv >= MAX_POWER_LV ? 'MAX' : `${cost}⚡`;
      card.classList.toggle('can-up', lv < MAX_POWER_LV && this.sp >= cost);
    }
  }

  drawRoundRect(x, y, w, h, r) {
    this.ctx.beginPath();
    this.ctx.roundRect(x, y, w, h, r);
  }

  traceRoundedPoly(pts, r) {
    const ctx = this.ctx;
    const len = pts.length;
    ctx.beginPath();
    for (let i = 0; i < len; i++) {
      const prev = pts[(i - 1 + len) % len];
      const curr = pts[i];
      const next = pts[(i + 1) % len];
      const d1 = Math.hypot(curr.x - prev.x, curr.y - prev.y);
      const d2 = Math.hypot(next.x - curr.x, next.y - curr.y);
      const rad = Math.min(r, d1 * 0.45, d2 * 0.45);
      const p1x = curr.x - ((curr.x - prev.x) / d1) * rad;
      const p1y = curr.y - ((curr.y - prev.y) / d1) * rad;
      const p2x = curr.x + ((next.x - curr.x) / d2) * rad;
      const p2y = curr.y + ((next.y - curr.y) / d2) * rad;
      if (i === 0) ctx.moveTo(p1x, p1y);
      else ctx.lineTo(p1x, p1y);
      ctx.quadraticCurveTo(curr.x, curr.y, p2x, p2y);
    }
    ctx.closePath();
  }

  drawContinuousETrack() {
    const ctx = this.ctx;
    const ox = this.offsetX;
    const oy = this.offsetY;
    const cs = this.cellSize;
    const m = 2;

    // 12 đỉnh khép kín tạo thành hành lang chữ E liền mạch duy nhất
    const ePts = [
      { x: ox + m,          y: oy + m },
      { x: ox + 6 * cs - m, y: oy + m },
      { x: ox + 6 * cs - m, y: oy + 1 * cs - m },
      { x: ox + 1 * cs - m, y: oy + 1 * cs - m },
      { x: ox + 1 * cs - m, y: oy + 4 * cs + m },
      { x: ox + 6 * cs - m, y: oy + 4 * cs + m },
      { x: ox + 6 * cs - m, y: oy + 5 * cs - m },
      { x: ox + 1 * cs - m, y: oy + 5 * cs - m },
      { x: ox + 1 * cs - m, y: oy + 8 * cs + m },
      { x: ox + 6 * cs - m, y: oy + 8 * cs + m },
      { x: ox + 6 * cs - m, y: oy + 9 * cs - m },
      { x: ox + m,          y: oy + 9 * cs - m }
    ];

    ctx.save();
    this.traceRoundedPoly(ePts, 8);
    ctx.fillStyle = '#0d1527';
    ctx.fill();

    // Tô nhấn nhẹ hành lang hỏa lực chung ở thanh giữa chữ E
    ctx.save();
    ctx.clip();
    const midGrad = ctx.createLinearGradient(ox + cs, 0, ox + 6 * cs, 0);
    midGrad.addColorStop(0, 'rgba(56, 189, 248, 0.04)');
    midGrad.addColorStop(1, 'rgba(168, 85, 247, 0.16)');
    ctx.fillStyle = midGrad;
    ctx.fillRect(ox + cs, oy + 4 * cs + m, 5 * cs, cs - m * 2);

    // Đường ray dẫn hướng mảnh chạy liền dọc lòng chữ E (không chia ô, không mũi tên)
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(ox + 5.5 * cs, oy + 0.5 * cs);
    ctx.lineTo(ox + 0.5 * cs, oy + 0.5 * cs);
    ctx.lineTo(ox + 0.5 * cs, oy + 8.5 * cs);
    ctx.lineTo(ox + 5.5 * cs, oy + 8.5 * cs);
    ctx.moveTo(ox + 0.5 * cs, oy + 4.5 * cs);
    ctx.lineTo(ox + 5.5 * cs, oy + 4.5 * cs);
    ctx.stroke();
    ctx.restore();

    // Viền bao liền mạch quanh toàn bộ chữ E
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Cổng Spawn (Trên-Phải, Dưới-Phải) & Cổng Core (Giữa-Phải)
    const iconFont = `${Math.max(14, Math.floor(cs * 0.42))}px sans-serif`;
    ctx.font = iconFont;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('👾', ox + 5.5 * cs, oy + 0.5 * cs);
    ctx.fillText('👾', ox + 5.5 * cs, oy + 8.5 * cs);
    ctx.fillText('💠', ox + 5.5 * cs, oy + 4.5 * cs);
  }

  render() {
    const ctx = this.ctx;
    const cs = this.cellSize;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // 1. Vẽ hành lang chữ E liền khối
    this.drawContinuousETrack();

    // 2. Vẽ 2 bàn Chip 5x3 của P1 (trên) và P2 (dưới)
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const owner = getSlotOwner(c, r);
        if (owner === 0) continue;

        const x = this.offsetX + c * cs;
        const y = this.offsetY + r * cs;
        const pad = 2.5;

        ctx.fillStyle = owner === 1 ? '#0b1d33' : '#18132e';
        this.drawRoundRect(x + pad, y + pad, cs - pad * 2, cs - pad * 2, 8);
        ctx.fill();

        ctx.strokeStyle = owner === 1 ? 'rgba(56,189,248,0.42)' : 'rgba(168,85,247,0.38)';
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }
    }

    // Watermark P1 / P2 cân đối ngay tâm mỗi bàn 5x3
    ctx.save();
    ctx.font = `900 ${Math.floor(cs * 0.65)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.fillText('P1', this.offsetX + 3.5 * cs, this.offsetY + 2.5 * cs);
    ctx.fillStyle = 'rgba(192, 132, 252, 0.08)';
    ctx.fillText('P2', this.offsetX + 3.5 * cs, this.offsetY + 6.5 * cs);
    ctx.restore();

    // 3. Vẽ các Chip đang đặt trên bàn
    for (const [key, slot] of this.slots.entries()) {
      if (this.dragState && this.dragState.fromKey === key && this.dragState.moved) continue;
      this.drawChip(slot, this.offsetX + slot.c * cs, this.offsetY + slot.r * cs, key === this.selectedKey);
    }

    // 4. Vẽ Quái vật
    for (const e of this.enemies) {
      const pos = this.gridToPx(e.c, e.r);
      const rad = cs * (e.isBoss ? 0.34 : 0.22);

      ctx.fillStyle = e.slowTimer > 0 ? '#38bdf8' : (e.isBoss ? '#f97316' : '#f43f5e');
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, rad, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const bw = rad * 2.1;
      const bh = 3.5;
      const ratio = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = '#090d16';
      ctx.fillRect(pos.x - bw / 2, pos.y - rad - 7, bw, bh);
      ctx.fillStyle = ratio > 0.5 ? '#4ade80' : '#facc15';
      ctx.fillRect(pos.x - bw / 2, pos.y - rad - 7, bw * ratio, bh);
    }

    // 5. Vẽ Đạn bắn
    for (const p of this.projectiles) {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Vẽ Chip đang kéo trên ngón tay
    if (this.dragState && this.dragState.moved) {
      const slot = this.slots.get(this.dragState.fromKey);
      if (slot) {
        this.drawChip(slot, this.dragState.x - cs / 2, this.dragState.y - cs / 2, true);
      }
    }

    // 7. Chữ thông báo bay lên
    for (const f of this.floats) {
      ctx.globalAlpha = Math.min(1, f.life * 1.5);
      ctx.fillStyle = f.color;
      ctx.font = '900 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(f.txt, f.x, f.y);
      ctx.globalAlpha = 1;
    }
  }

  drawChip(slot, x, y, isSelected) {
    const ctx = this.ctx;
    const cs = this.cellSize;
    const ch = CHIP_MAP[slot.typeId];
    const pad = 4.5;

    const layers = Math.min(3, slot.stack - 1);
    for (let i = layers; i >= 1; i--) {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
      this.drawRoundRect(x + pad, y + pad + i * 2.5, cs - pad * 2, cs - pad * 2, 8);
      ctx.fill();
    }

    ctx.fillStyle = '#132238';
    this.drawRoundRect(x + pad, y + pad, cs - pad * 2, cs - pad * 2, 8);
    ctx.fill();

    ctx.strokeStyle = isSelected ? '#fde047' : ch.color;
    ctx.lineWidth = isSelected ? 2.5 : 1.6;
    ctx.stroke();

    ctx.font = `${Math.floor(cs * 0.4)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch.icon, x + cs / 2, y + cs * 0.46);

    ctx.fillStyle = '#090d16';
    this.drawRoundRect(x + cs - 23, y + 4, 19, 13, 4);
    ctx.fill();
    ctx.fillStyle = slot.stack >= 4 ? '#fde047' : '#f8fafc';
    ctx.font = '900 9.5px monospace';
    ctx.fillText(`×${slot.stack}`, x + cs - 13.5, y + 10.5);
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.step(dt);
    this.render();
    requestAnimationFrame(t => this.loop(t));
  }
}

new StackgridECoop();
