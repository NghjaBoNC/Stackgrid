import {
  CHIP_DEFS, CHIP_MAP, CAT_COLORS, MAX_STACK, MAX_HAND, SPAWN_INTERVAL,
  getStarUpgradeCost, getScrapValue, rollRandomChipId, getDominantType, getActiveBreakpoints
} from './chips.js?v=5';

const GRID_COLS = 6;
const GRID_ROWS = 9;
const PATH_P1 = [{ c: 5, r: 0 }, { c: 0, r: 0 }, { c: 0, r: 4 }, { c: 5, r: 4 }];
const PATH_P2 = [{ c: 5, r: 8 }, { c: 0, r: 8 }, { c: 0, r: 4 }, { c: 5, r: 4 }];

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
    this.lives = 3;
    this.wave = 1;
    this.waveTimer = 2.0;
    this.spawnQueue = [];
    this.spawnCd = 0;

    this.hand = [];
    this.selectedHandIdx = -1;
    this.handTimer = SPAWN_INTERVAL;
    this.nextUid = 1;

    this.botEnabled = true;
    this.botTimer = 2.8;

    this.sockets = new Map();
    this.selectedBoardKey = null;
    this.dragState = null;

    this.enemies = [];
    this.projectiles = [];
    this.rings = [];
    this.floats = [];
    this.nextEnemyId = 1;

    this.cellSize = 52;
    this.offsetX = 0;
    this.offsetY = 0;

    this.initGhost();
    this.initWiki();
    this.bindEvents();
    this.resize();
    window.addEventListener('resize', () => this.resize());

    ['pulse', 'laser', 'orbital', 'cryo', 'amp'].forEach(id => this.addChipToHand(id, 1));
    this.placeNewSocket(3, 5, 2, 'pulse', 1);

    this.renderHandTray();
    this.lastTime = performance.now();
    requestAnimationFrame(t => this.loop(t));
  }

  initGhost() {
    this.ghostEl = document.createElement('div');
    this.ghostEl.className = 'drag-ghost hidden';
    this.ghostEl.innerHTML = `<span class="dg-ico"></span><span class="dg-st"></span>`;
    document.body.appendChild(this.ghostEl);
  }

  showGhost(icon, label, x, y) {
    this.ghostEl.querySelector('.dg-ico').textContent = icon;
    this.ghostEl.querySelector('.dg-st').textContent = label;
    this.ghostEl.style.left = `${x}px`;
    this.ghostEl.style.top = `${y}px`;
    this.ghostEl.classList.remove('hidden');
  }

  hideGhost() {
    this.ghostEl.classList.add('hidden');
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.cellSize = Math.floor(Math.min((rect.width - 8) / GRID_COLS, (rect.height - 8) / GRID_ROWS));
    this.offsetX = Math.floor((rect.width - this.cellSize * GRID_COLS) / 2);
    this.offsetY = Math.floor((rect.height - this.cellSize * GRID_ROWS) / 2);
  }

  gridToPx(c, r) {
    return { x: this.offsetX + (c + 0.5) * this.cellSize, y: this.offsetY + (r + 0.5) * this.cellSize };
  }

  pxToGrid(px, py) {
    const c = Math.floor((px - this.offsetX) / this.cellSize);
    const r = Math.floor((py - this.offsetY) / this.cellSize);
    return (c < 0 || c >= GRID_COLS || r < 0 || r >= GRID_ROWS) ? null : { c, r };
  }

  initWiki() {
    document.getElementById('wikiBody').innerHTML = CHIP_DEFS.map(ch => `
      <div class="wiki-item">
        <div class="wiki-title" style="color:${ch.color}">
          <span>${ch.icon} ${ch.name}</span>
          <span style="font-size:10px;color:${CAT_COLORS[ch.cat]}">[${ch.cat}]</span>
        </div>
        <div class="wiki-bp">${[2, 4, 6, 8, 10].map(m => `<div><b>Mốc ${m}:</b> ${ch.bp[m]}</div>`).join('')}</div>
      </div>
    `).join('');
    document.getElementById('btnWiki').onclick = () => document.getElementById('wikiModal').classList.remove('hidden');
    document.getElementById('btnCloseWiki').onclick = () => document.getElementById('wikiModal').classList.add('hidden');
  }

  setInspector(html) {
    document.getElementById('inspectorBar').innerHTML = html;
  }

  addChipToHand(typeId = null, star = 1) {
    if (this.hand.length >= MAX_HAND) return false;
    this.hand.push({ uid: this.nextUid++, typeId: typeId || rollRandomChipId(), star });
    this.renderHandTray();
    return true;
  }

  renderHandTray() {
    const tray = document.getElementById('handTray');
    document.getElementById('trayCountLbl').textContent = `🎒 KHAY CHIP (${this.hand.length}/${MAX_HAND})`;
    let html = '';
    for (let i = 0; i < MAX_HAND; i++) {
      const item = this.hand[i];
      if (!item) { html += `<div class="hand-slot empty"></div>`; continue; }
      const ch = CHIP_MAP[item.typeId];
      const sel = i === this.selectedHandIdx ? 'selected' : '';
      html += `
        <div class="hand-slot ${sel}" data-idx="${i}" style="border-color:${ch.color}">
          <span class="hs-cat" style="background:${CAT_COLORS[ch.cat]}"></span>
          <span class="hs-star">★${item.star}</span>
          <span class="hs-ico">${ch.icon}</span>
          <span class="hs-nm">${ch.name}</span>
        </div>`;
    }
    tray.innerHTML = html;

    tray.querySelectorAll('.hand-slot:not(.empty)').forEach(el => {
      const idx = Number(el.dataset.idx);
      el.onpointerdown = e => {
        e.preventDefault();
        const item = this.hand[idx];
        if (!item) return;
        const ch = CHIP_MAP[item.typeId];
        this.selectedHandIdx = idx;
        this.selectedBoardKey = null;
        this.dragState = {
          source: 'hand', handIdx: idx, icon: ch.icon, label: `★${item.star}`,
          x: e.clientX, y: e.clientY, active: false
        };
        this.renderHandTray();
        this.inspectHandChip(idx);
      };
    });
    this.updateTrayButtons();
  }

  inspectHandChip(idx) {
    const item = this.hand[idx];
    if (!item) return;
    const ch = CHIP_MAP[item.typeId];
    const desc = ch.id === 'mimic'
      ? `Kéo đè lên ô bất kỳ để copy <b>${item.star} tầng</b> chip đó!`
      : `Kéo lên <b>ô trống</b> (đặt ★${item.star}) hoặc chồng lên <b>ô ★${item.star}</b> (lên ★${item.star + 1}).`;
    this.setInspector(`${ch.icon} <b>${ch.name} (★${item.star})</b>: ${desc}`);
  }

  inspectSocket(sock) {
    const parts = Object.entries(sock.chips).filter(([, v]) => v > 0).map(([id, cnt]) => {
      const ch = CHIP_MAP[id];
      const bps = getActiveBreakpoints(cnt);
      return `${ch.icon} <b>${ch.name} ×${cnt}</b>${bps.length ? ` <span style="color:#fde047">[Mốc ${bps.join(',')}]</span>` : ''}`;
    });
    this.setInspector(`${sock.owner === 1 ? 'P1' : '🤝 P2'} <b>(★${sock.totalStars}/10)</b>: ${parts.join(' + ')}`);
  }

  updateTrayButtons() {
    const btnUp = document.getElementById('btnUpgrade');
    const btnDel = document.getElementById('btnScrap');
    const item = this.hand[this.selectedHandIdx];
    const boardSock = this.selectedBoardKey ? this.sockets.get(this.selectedBoardKey) : null;

    if (item) {
      if (item.star >= MAX_STACK) {
        btnUp.disabled = true; btnUp.textContent = '⬆️ MAX ★10';
      } else {
        const cost = getStarUpgradeCost(item.star);
        btnUp.disabled = this.sp < cost;
        btnUp.textContent = `⬆️ Lên ★${item.star + 1} (${cost}⚡)`;
      }
      btnDel.disabled = false;
      btnDel.textContent = `🗑️ Hủy (+${getScrapValue(item.star)}⚡)`;
    } else if (boardSock && boardSock.owner === 1) {
      if (boardSock.totalStars >= MAX_STACK) {
        btnUp.disabled = true; btnUp.textContent = '⬆️ MAX ★10';
      } else {
        const cost = getStarUpgradeCost(boardSock.totalStars);
        btnUp.disabled = this.sp < cost;
        btnUp.textContent = `⬆️ Lên ★${boardSock.totalStars + 1} (${cost}⚡)`;
      }
      btnDel.disabled = false;
      btnDel.textContent = `🗑️ Gỡ Ô (+${getScrapValue(boardSock.totalStars)}⚡)`;
    } else {
      btnUp.disabled = true; btnUp.textContent = '⬆️ Nâng Sao';
      btnDel.disabled = true; btnDel.textContent = '🗑️ Hủy';
    }
  }
  placeNewSocket(c, r, owner, typeId, count = 1) {
    this.sockets.set(`${c},${r}`, {
      c, r, owner, chips: { [typeId]: count }, totalStars: count,
      bonusAtk: 0, bonusSpd: 0, bonusRange: 0, cds: {}, hitCounters: {},
      orbAngle: 0, laserBeams: []
    });
  }

  applyMimicEffect(mStar, targetSock) {
    const targetType = getDominantType(targetSock.chips);
    if (!targetType || targetType === 'mimic') return false;
    const pos = this.gridToPx(targetSock.c, targetSock.r);

    if (mStar >= 10) {
      targetSock.chips = { [targetType]: 10 };
      targetSock.totalStars = 10;
      this.sp += 75;
      this.floats.push({ x: pos.x, y: pos.y - 10, txt: 'APEX ★10!', color: '#c084fc', life: 1.0 });
    } else {
      const addable = Math.min(mStar, MAX_STACK - targetSock.totalStars);
      if (addable <= 0) return false;
      targetSock.chips[targetType] = (targetSock.chips[targetType] || 0) + addable;
      targetSock.totalStars += addable;
      if (mStar >= 2) targetSock.bonusRange += 0.10;
      if (mStar >= 4) targetSock.bonusAtk += 0.15;
      if (mStar >= 6) this.addChipToHand(targetType, 1);
      if (mStar >= 8) targetSock.bonusSpd += 0.20;
      this.floats.push({ x: pos.x, y: pos.y - 10, txt: `COPY +${addable}!`, color: '#c084fc', life: 0.9 });
    }
    return true;
  }

  interactBoardSockets(fromKey, toC, toR) {
    if (getSlotOwner(toC, toR) !== 1) return false;
    const toKey = `${toC},${toR}`;
    if (fromKey === toKey) return false;
    const sockA = this.sockets.get(fromKey);
    if (!sockA || sockA.owner !== 1) return false;

    const sockB = this.sockets.get(toKey);
    // 1. Kéo sang ô trống -> Di chuyển
    if (!sockB) {
      this.sockets.delete(fromKey);
      sockA.c = toC;
      sockA.r = toR;
      this.sockets.set(toKey, sockA);
      this.selectedBoardKey = toKey;
      this.updateTrayButtons();
      this.setInspector(`↔️ Đã di chuyển chip sang ô mới.`);
      return true;
    }

    const domA = getDominantType(sockA.chips);

    // 2. Kéo ô Sao Chép (Mimic) trên bàn đè lên ô khác -> Copy
    if (domA === 'mimic' && Object.keys(sockA.chips).length === 1) {
      if (!this.applyMimicEffect(sockA.totalStars, sockB)) {
        this.setInspector('⚠️ Không thể sao chép ô này hoặc ô đích đã đầy ★10!');
        return false;
      }
      this.sockets.delete(fromKey);
      this.selectedBoardKey = toKey;
      this.inspectSocket(sockB);
      this.updateTrayButtons();
      return true;
    }

    // 3. Hai ô trên bàn CÙNG CẤP SAO và chưa đầy 10 tầng -> STACK / CHỒNG TẦNG!
    if (sockA.totalStars === sockB.totalStars && sockB.totalStars < MAX_STACK) {
      sockB.chips[domA] = (sockB.chips[domA] || 0) + 1;
      sockB.totalStars += 1;
      sockB.bonusAtk += sockA.bonusAtk;
      sockB.bonusSpd += sockA.bonusSpd;
      sockB.bonusRange += sockA.bonusRange;

      this.sockets.delete(fromKey);
      this.selectedBoardKey = toKey;

      const pos = this.gridToPx(toC, toR);
      const newCnt = sockB.chips[domA];
      const hitBp = [2, 4, 6, 8, 10].includes(newCnt);
      this.floats.push({
        x: pos.x, y: pos.y - 10,
        txt: hitBp ? `MỐC ${newCnt}! ★${sockB.totalStars}` : `STACK ★${sockB.totalStars}`,
        color: hitBp ? '#fde047' : '#4ade80', life: 0.95
      });

      this.inspectSocket(sockB);
      this.updateTrayButtons();
      return true;
    }

    // 4. Khác cấp sao -> Hoán đổi vị trí 2 ổ chip
    this.sockets.delete(fromKey);
    this.sockets.delete(toKey);
    const oldC = sockA.c, oldR = sockA.r;
    sockA.c = sockB.c; sockA.r = sockB.r;
    sockB.c = oldC; sockB.r = oldR;
    this.sockets.set(toKey, sockA);
    this.sockets.set(fromKey, sockB);
    this.selectedBoardKey = toKey;
    this.inspectSocket(sockA);
    this.updateTrayButtons();
    return true;
  }

  applyHandChipToCell(handIdx, c, r) {
    const item = this.hand[handIdx];
    if (!item) return false;
    if (getSlotOwner(c, r) !== 1) {
      this.setInspector('⚠️ Chỉ được đặt chip vào khoang <b>P1 (nửa trên)</b>!');
      return false;
    }

    const key = `${c},${r}`;
    const sock = this.sockets.get(key);
    const ch = CHIP_MAP[item.typeId];

    if (!sock) {
      this.placeNewSocket(c, r, 1, item.typeId, item.star);
      this.hand.splice(handIdx, 1);
      this.selectedHandIdx = -1;
      this.selectedBoardKey = key;
      this.renderHandTray();
      this.inspectSocket(this.sockets.get(key));
      return true;
    }

    if (ch.id === 'mimic') {
      if (!this.applyMimicEffect(item.star, sock)) {
        this.setInspector('⚠️ Không thể sao chép ô chỉ có Sao Chép hoặc ô đã đạt ★10!');
        return false;
      }
      this.hand.splice(handIdx, 1);
      this.selectedHandIdx = -1;
      this.selectedBoardKey = key;
      this.renderHandTray();
      this.inspectSocket(sock);
      return true;
    }

    if (sock.totalStars >= MAX_STACK) {
      this.setInspector('⚠️ Ô này đã đầy tối đa <b>10 tầng (★10)</b>!');
      return false;
    }
    if (item.star !== sock.totalStars) {
      this.setInspector(`⚠️ Ô này đang ở <b>★${sock.totalStars}</b>! Hãy dùng chip <b>★${sock.totalStars}</b> để chồng lên.`);
      return false;
    }

    sock.chips[item.typeId] = (sock.chips[item.typeId] || 0) + 1;
    sock.totalStars += 1;
    const pos = this.gridToPx(c, r);
    const newCnt = sock.chips[item.typeId];
    const hitBp = [2, 4, 6, 8, 10].includes(newCnt);
    this.floats.push({
      x: pos.x, y: pos.y - 10,
      txt: hitBp ? `MỐC ${newCnt}! ★${sock.totalStars}` : `★${sock.totalStars}`,
      color: hitBp ? '#fde047' : '#38bdf8', life: 0.9
    });

    this.hand.splice(handIdx, 1);
    this.selectedHandIdx = -1;
    this.selectedBoardKey = key;
    this.renderHandTray();
    this.inspectSocket(sock);
    return true;
  }

  upgradeSelected() {
    // 1. Nâng sao chip đang chọn dưới khay
    const item = this.hand[this.selectedHandIdx];
    if (item && item.star < MAX_STACK) {
      const cost = getStarUpgradeCost(item.star);
      if (this.sp < cost) return;
      this.sp -= cost;
      item.star += 1;
      this.renderHandTray();
      this.inspectHandChip(this.selectedHandIdx);
      return;
    }

    // 2. Nâng sao trực tiếp ô chip đang chọn trên bàn P1
    if (this.selectedBoardKey) {
      const sock = this.sockets.get(this.selectedBoardKey);
      if (!sock || sock.owner !== 1 || sock.totalStars >= MAX_STACK) return;
      const cost = getStarUpgradeCost(sock.totalStars);
      if (this.sp < cost) return;
      this.sp -= cost;

      const domId = getDominantType(sock.chips);
      sock.chips[domId] = (sock.chips[domId] || 0) + 1;
      sock.totalStars += 1;

      const pos = this.gridToPx(sock.c, sock.r);
      const newCnt = sock.chips[domId];
      const hitBp = [2, 4, 6, 8, 10].includes(newCnt);
      this.floats.push({
        x: pos.x, y: pos.y - 10,
        txt: hitBp ? `MỐC ${newCnt}! ★${sock.totalStars}` : `⬆️ ★${sock.totalStars}`,
        color: '#fde047', life: 0.9
      });

      this.inspectSocket(sock);
      this.updateTrayButtons();
    }
  }

  scrapSelected() {
    if (this.selectedHandIdx >= 0) {
      const item = this.hand[this.selectedHandIdx];
      if (!item) return;
      const gain = getScrapValue(item.star);
      this.sp += gain;
      this.hand.splice(this.selectedHandIdx, 1);
      this.selectedHandIdx = -1;
      this.renderHandTray();
      this.setInspector(`🗑️ Đã tiêu hủy chip trên tay và thu hồi <b>+${gain} SP</b>.`);
      return;
    }
    if (this.selectedBoardKey) {
      const sock = this.sockets.get(this.selectedBoardKey);
      if (!sock || sock.owner !== 1) return;
      const gain = getScrapValue(sock.totalStars);
      this.sp += gain;
      this.sockets.delete(this.selectedBoardKey);
      this.selectedBoardKey = null;
      this.updateTrayButtons();
      this.setInspector(`🗑️ Đã gỡ ô chip trên bàn và thu hồi <b>+${gain} SP</b>.`);
    }
  }

  bindEvents() {
    document.getElementById('btnUpgrade').onclick = () => this.upgradeSelected();
    document.getElementById('btnScrap').onclick = () => this.scrapSelected();

    const btnBot = document.getElementById('btnBot');
    btnBot.onclick = () => {
      this.botEnabled = !this.botEnabled;
      btnBot.classList.toggle('active', this.botEnabled);
    };

    this.canvas.addEventListener('pointerdown', e => {
      const rect = this.canvas.getBoundingClientRect();
      const cell = this.pxToGrid(e.clientX - rect.left, e.clientY - rect.top);
      if (!cell) return;
      const key = `${cell.c},${cell.r}`;
      const sock = this.sockets.get(key);

      if (sock && sock.owner === 1) {
        // Nếu đang chọn sẵn 1 ô khác trên bàn và chạm vào ô cùng cấp sao -> Stack luôn (hỗ trợ cả chạm lẫn kéo)
        if (this.selectedBoardKey && this.selectedBoardKey !== key) {
          const prevSock = this.sockets.get(this.selectedBoardKey);
          if (prevSock && prevSock.totalStars === sock.totalStars && sock.totalStars < MAX_STACK) {
            this.interactBoardSockets(this.selectedBoardKey, cell.c, cell.r);
            return;
          }
        }
        const ch = CHIP_MAP[getDominantType(sock.chips)];
        this.selectedBoardKey = key;
        this.selectedHandIdx = -1;
        this.renderHandTray();
        this.inspectSocket(sock);
        this.dragState = {
          source: 'board', fromKey: key, icon: ch.icon, label: `★${sock.totalStars}`,
          x: e.clientX, y: e.clientY, active: false
        };
      } else if (this.selectedHandIdx >= 0 && getSlotOwner(cell.c, cell.r) === 1) {
        this.applyHandChipToCell(this.selectedHandIdx, cell.c, cell.r);
      } else {
        this.selectedBoardKey = sock ? key : null;
        this.updateTrayButtons();
        if (sock) this.inspectSocket(sock);
      }
    });

    window.addEventListener('pointermove', e => {
      if (!this.dragState) return;
      if (Math.hypot(e.clientX - this.dragState.x, e.clientY - this.dragState.y) > 8) {
        this.dragState.active = true;
      }
      this.dragState.x = e.clientX;
      this.dragState.y = e.clientY;
      if (this.dragState.active) {
        this.showGhost(this.dragState.icon, this.dragState.label, e.clientX, e.clientY);
      }
    });

    const endPointer = e => {
      if (!this.dragState) return;
      const ds = this.dragState;
      this.dragState = null;
      this.hideGhost();

      if (!ds.active) return;

      const scrapRect = document.getElementById('btnScrap').getBoundingClientRect();
      if (e.clientX >= scrapRect.left && e.clientX <= scrapRect.right && e.clientY >= scrapRect.top && e.clientY <= scrapRect.bottom) {
        this.scrapSelected();
        return;
      }

      const rect = this.canvas.getBoundingClientRect();
      const cell = this.pxToGrid(e.clientX - rect.left, e.clientY - rect.top);
      if (!cell) return;

      if (ds.source === 'hand') {
        this.applyHandChipToCell(ds.handIdx, cell.c, cell.r);
      } else if (ds.source === 'board') {
        this.interactBoardSockets(ds.fromKey, cell.c, cell.r);
      }
    };

    window.addEventListener('pointerup', endPointer);
    window.addEventListener('pointercancel', () => { this.dragState = null; this.hideGhost(); });
  }
  getSocketModifiers(sock) {
    let atkMult = 1 + sock.bonusAtk, spdMult = 1 + sock.bonusSpd, rangeAdd = sock.bonusRange;
    let critRate = 0.05, critDmg = 1.5, trueDmgRatio = 0, bossDmgMult = 1;
    let doubleShotChance = 0, critChain = false, critArmorShred = false, critSplashSp = false;

    for (const other of this.sockets.values()) {
      if (other.owner !== sock.owner) continue;
      const dc = Math.abs(other.c - sock.c), dr = Math.abs(other.r - sock.r);
      const isAdj = (dc === 0 && dr === 0) || (dc + dr === 1);
      const isDiag = (dc === 1 && dr === 1);

      const amp = other.chips.amp || 0;
      if (amp > 0 && (isAdj || (amp >= 6 && isDiag))) {
        atkMult += amp >= 10 ? 1.4 : (amp >= 8 ? 0.95 : (amp >= 6 ? 0.65 : (amp >= 4 ? 0.4 : (amp >= 2 ? 0.2 : 0.1))));
        if (amp >= 10) trueDmgRatio = Math.max(trueDmgRatio, 0.25);
        if (amp >= 4) bossDmgMult += 0.15;
      }
      const ovd = other.chips.overdrive || 0;
      if (ovd > 0 && isAdj) {
        spdMult += ovd >= 10 ? 1.15 : (ovd >= 8 ? 0.8 : (ovd >= 6 ? 0.55 : (ovd >= 4 ? 0.35 : (ovd >= 2 ? 0.18 : 0.09))));
        if (ovd >= 6) doubleShotChance = Math.max(doubleShotChance, 0.15);
      }
      const pri = other.chips.prism || 0;
      if (pri > 0 && isAdj) {
        if (pri >= 10) { critRate += 0.75; critDmg += 2.2; critSplashSp = true; }
        else if (pri >= 8) { critRate += 0.58; critDmg += 1.5; }
        else if (pri >= 6) { critRate += 0.42; critDmg += 1.0; critArmorShred = true; }
        else if (pri >= 4) { critRate += 0.28; critDmg += 0.6; critChain = true; }
        else if (pri >= 2) { critRate += 0.15; critDmg += 0.3; }
        else { critRate += 0.08; critDmg += 0.15; }
      }
    }
    return { atkMult, spdMult, rangeAdd, critRate, critDmg, trueDmgRatio, bossDmgMult, doubleShotChance, critChain, critArmorShred, critSplashSp };
  }

  dealDamage(target, rawDmg, mods, opts = {}) {
    if (!target || target.hp <= 0) return;
    let dmg = rawDmg * mods.atkMult * (target.isBoss ? mods.bossDmgMult : 1);
    if (target.vulnTimer > 0) dmg *= 1.15;
    if (target.meltTimer > 0) dmg *= 1.20;
    let isCrit = Math.random() < mods.critRate;
    if (isCrit) dmg *= (mods.critRate > 1.0 && Math.random() < mods.critRate - 1.0) ? mods.critDmg * 1.5 : mods.critDmg;

    const armor = opts.trueDmg ? 0 : Math.max(0, target.armor * (1 - (opts.armorPen || 0)) * (target.shredTimer > 0 ? 0.9 : 1));
    const effective = dmg * (1 - Math.min(0.65, armor * (1 - mods.trueDmgRatio)));
    target.hp -= Math.max(1, Math.round(effective));

    if (isCrit) {
      if (mods.critArmorShred) target.shredTimer = 2.0;
      if (mods.critChain) {
        const near = this.enemies.find(e => e.id !== target.id && Math.hypot(e.c - target.c, e.r - target.r) <= 1.2);
        if (near) near.hp -= Math.round(effective * 0.35);
      }
      if (mods.critSplashSp && Math.random() < 0.25) this.sp += 1;
    }
    if (opts.shatterExecute && !target.isBoss && target.freezeTimer > 0 && target.hp > 0 && target.hp / target.maxHp <= 0.15) target.hp = 0;
    if (target.hp <= 0) this.onEnemyKilled(target);
  }

  onEnemyKilled(target) {
    if (target.dead) return;
    target.dead = true;
    this.sp += target.reward;
    const pos = this.gridToPx(target.c, target.r);
    this.floats.push({ x: pos.x, y: pos.y, txt: `+${target.reward}⚡`, color: '#38bdf8', life: 0.65 });
    if (target.radSpread && target.radStacks > 0) {
      for (const e of this.enemies) if (!e.dead && e.id !== target.id && Math.hypot(e.c - target.c, e.r - target.r) <= 1.3) {
        e.radStacks = Math.min(5, (e.radStacks || 0) + target.radStacks); e.radTimer = 3.0;
      }
    }
    this.enemies = this.enemies.filter(e => !e.dead);
  }

  queueWave() {
    const w = this.wave, isBoss = w % 5 === 0, count = isBoss ? 1 : 5 + w * 2;
    const hp = isBoss ? (850 + w * 420) : (75 + w * 32);
    const speed = isBoss ? 1.1 : Math.min(2.35, 1.45 + w * 0.04);
    const armor = Math.min(0.45, Math.max(0, (w - 2) * 0.025));
    for (let i = 0; i < count; i++) {
      this.spawnQueue.push({ branch: 1, hp, maxHp: hp, speed, armor, isBoss, reward: isBoss ? 90 : 9 });
      this.spawnQueue.push({ branch: 2, hp, maxHp: hp, speed, armor, isBoss, reward: isBoss ? 90 : 9 });
    }
    this.wave++;
  }

  stepBot(dt) {
    if (!this.botEnabled || (this.botTimer -= dt) > 0) return;
    this.botTimer = 3.2;
    const p2Socks = Array.from(this.sockets.values()).filter(s => s.owner === 2);
    const upgradable = p2Socks.filter(s => s.totalStars < MAX_STACK);
    if (upgradable.length > 0 && (p2Socks.length >= 9 || Math.random() < 0.65)) {
      const t = upgradable[Math.floor(Math.random() * upgradable.length)];
      const addType = Math.random() < 0.75 ? getDominantType(t.chips) : rollRandomChipId();
      if (addType !== 'mimic') {
        t.chips[addType] = (t.chips[addType] || 0) + 1;
        t.totalStars += 1;
        const pos = this.gridToPx(t.c, t.r);
        this.floats.push({ x: pos.x, y: pos.y - 8, txt: `P2 ★${t.totalStars}`, color: '#c084fc', life: 0.7 });
        return;
      }
    }
    if (p2Socks.length < 13) {
      const empties = [];
      for (let r = 5; r <= 7; r++) for (let c = 1; c <= 5; c++) if (!this.sockets.has(`${c},${r}`)) empties.push({ c, r });
      if (empties.length) {
        const pick = empties[Math.floor(Math.random() * empties.length)];
        const id = rollRandomChipId();
        this.placeNewSocket(pick.c, pick.r, 2, id === 'mimic' ? 'pulse' : id, 1);
      }
    }
  }

  step(dt) {
    if (this.hand.length < MAX_HAND) {
      if ((this.handTimer -= dt) <= 0) { this.addChipToHand(null, 1); this.handTimer = SPAWN_INTERVAL; }
    } else this.handTimer = SPAWN_INTERVAL;

    if (this.spawnQueue.length === 0) {
      if ((this.waveTimer -= dt) <= 0) { this.queueWave(); this.waveTimer = 9.0; }
    } else if ((this.spawnCd -= dt) <= 0) {
      const sp = this.spawnQueue.shift();
      const path = sp.branch === 1 ? PATH_P1 : PATH_P2;
      this.enemies.push({
        id: this.nextEnemyId++, path, wpIdx: 1, c: path[0].c, r: path[0].r,
        hp: sp.hp, maxHp: sp.maxHp, speed: sp.speed, armor: sp.armor, isBoss: sp.isBoss, reward: sp.reward,
        slowTimer: 0, slowFactor: 0, freezeTimer: 0, stunTimer: 0, vulnTimer: 0, meltTimer: 0, shredTimer: 0,
        burnTimer: 0, burnDps: 0, radTimer: 0, radStacks: 0, radTrue: false, radSpread: false, tickAccum: 0
      });
      this.spawnCd = 0.55;
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) continue;
      e.slowTimer = Math.max(0, e.slowTimer - dt); e.freezeTimer = Math.max(0, e.freezeTimer - dt);
      e.stunTimer = Math.max(0, e.stunTimer - dt); e.vulnTimer = Math.max(0, e.vulnTimer - dt);
      e.meltTimer = Math.max(0, e.meltTimer - dt); e.shredTimer = Math.max(0, e.shredTimer - dt);

      if ((e.tickAccum += dt) >= 0.5) {
        e.tickAccum -= 0.5;
        if (e.burnTimer > 0) { e.burnTimer -= 0.5; e.hp -= Math.round(e.burnDps * 0.5); }
        if (e.radTimer > 0 && e.radStacks > 0) {
          e.radTimer -= 0.5;
          e.hp -= Math.max(1, Math.round(e.hp * 0.015 * e.radStacks * 0.5 * (e.radTrue ? 1 : 1 - e.armor)));
        }
        if (e.hp <= 0) { this.onEnemyKilled(e); continue; }
      }
      if (e.freezeTimer > 0 || e.stunTimer > 0) continue;

      const effSpd = e.speed * (e.slowTimer > 0 ? 1 - e.slowFactor : 1);
      const target = e.path[e.wpIdx], dx = target.c - e.c, dr = target.r - e.r, dist = Math.hypot(dx, dr);
      if (dist <= effSpd * dt) {
        e.c = target.c; e.r = target.r;
        if (++e.wpIdx >= e.path.length) {
          this.lives = Math.max(0, this.lives - (e.isBoss ? 2 : 1));
          const pos = this.gridToPx(5, 4);
          this.floats.push({ x: pos.x, y: pos.y, txt: '-1 ❤️', color: '#f43f5e', life: 0.9 });
          this.enemies.splice(i, 1);
          if (this.lives <= 0) {
            this.lives = 3; this.wave = 1; this.sp = 100; this.enemies = []; this.sockets.clear(); this.hand = [];
            ['pulse', 'laser', 'orbital', 'cryo', 'amp'].forEach(id => this.addChipToHand(id, 1));
            this.placeNewSocket(3, 5, 2, 'pulse', 1);
            this.renderHandTray();
            this.setInspector('💥 Cổng Lõi thất thủ! Trận đấu đã khởi động lại.');
          }
          continue;
        }
      } else { e.c += (dx / dist) * effSpd * dt; e.r += (dr / dist) * effSpd * dt; }
    }

    for (const sock of this.sockets.values()) this.stepSocketCombat(sock, this.getSocketModifiers(sock), dt);

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const t = this.enemies.find(e => !e.dead && e.id === p.targetId);
      if (t) { const pos = this.gridToPx(t.c, t.r); p.tx = pos.x; p.ty = pos.y; }
      const dx = p.tx - p.x, dy = p.ty - p.y, dist = Math.hypot(dx, dy);
      if (dist <= p.speed * dt) { if (t) this.onProjectileHit(p, t); this.projectiles.splice(i, 1); }
      else { p.x += (dx / dist) * p.speed * dt; p.y += (dy / dist) * p.speed * dt; }
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      this.rings[i].r += this.rings[i].maxR * 2.5 * dt;
      if ((this.rings[i].life -= dt) <= 0) this.rings.splice(i, 1);
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      this.floats[i].y -= 22 * dt;
      if ((this.floats[i].life -= dt) <= 0) this.floats.splice(i, 1);
    }
    this.stepBot(dt);
    this.updateHUD();
  }

  findTargetsInRange(sock, range, limit = 1) {
    const list = [];
    for (const e of this.enemies) {
      if (!e.dead && Math.hypot(e.c - sock.c, e.r - sock.r) <= range) {
        const prog = e.wpIdx * 10 - Math.hypot((e.path[e.wpIdx]?.c ?? e.c) - e.c, (e.path[e.wpIdx]?.r ?? e.r) - e.r);
        list.push({ e, prog });
      }
    }
    list.sort((a, b) => b.prog - a.prog);
    return list.slice(0, limit).map(x => x.e);
  }

  stepSocketCombat(sock, mods, dt) {
    const src = this.gridToPx(sock.c, sock.r);
    const pulseCnt = sock.chips.pulse || 0;
    if (pulseCnt > 0 && (sock.cds.pulse = (sock.cds.pulse || 0) - dt * mods.spdMult) <= 0) {
      const targets = this.findTargetsInRange(sock, CHIP_MAP.pulse.range + mods.rangeAdd, 1);
      if (targets.length) {
        sock.cds.pulse = Math.max(0.14, CHIP_MAP.pulse.baseCd / (1 + (pulseCnt - 1) * 0.22));
        sock.hitCounters.pulseShot = (sock.hitCounters.pulseShot || 0) + 1;
        const barrels = pulseCnt >= 10 ? 4 : (pulseCnt >= 6 ? 3 : (pulseCnt >= 2 ? 2 : 1));
        const dmg = CHIP_MAP.pulse.baseDmg * (1 + (pulseCnt - 1) * 0.35) * [1, 1, 0.65, 0.55, 0.52][barrels];
        const isPierce = pulseCnt >= 4 && sock.hitCounters.pulseShot % 4 === 0;
        const bounces = pulseCnt >= 10 ? 3 : (pulseCnt >= 6 ? 1 : 0);
        const shots = Math.random() < mods.doubleShotChance ? barrels * 2 : barrels;
        for (let b = 0; b < shots; b++) {
          this.projectiles.push({
            x: src.x + (b - (shots - 1) / 2) * 5, y: src.y, targetId: targets[0].id,
            tx: this.gridToPx(targets[0].c, targets[0].r).x, ty: this.gridToPx(targets[0].c, targets[0].r).y,
            color: isPierce ? '#fde047' : '#38bdf8', typeId: 'pulse', dmg, mods,
            isPierce, bounces, armorPen: pulseCnt >= 10 ? 0.3 : 0, speed: 460
          });
        }
      }
    }

    const laserCnt = sock.chips.laser || 0;
    if (laserCnt > 0) {
      const beams = laserCnt >= 8 ? 5 : (laserCnt >= 6 ? 4 : (laserCnt >= 4 ? 3 : (laserCnt >= 2 ? 2 : 1)));
      const targets = this.findTargetsInRange(sock, CHIP_MAP.laser.range + mods.rangeAdd, beams);
      sock.laserBeams = targets;
      if (targets.length && (sock.cds.laser = (sock.cds.laser || 0) - dt) <= 0) {
        sock.cds.laser = laserCnt >= 10 ? 0.125 : 0.25 / mods.spdMult;
        const tickDmg = CHIP_MAP.laser.baseDmg * (1 + (laserCnt - 1) * 0.38);
        for (const t of targets) {
          if (laserCnt >= 4) t.meltTimer = 1.5;
          const prevHp = t.hp;
          this.dealDamage(t, tickDmg, mods);
          if (laserCnt >= 6) for (const n of this.enemies) if (!n.dead && n.id !== t.id && Math.hypot(n.c - t.c, n.r - t.r) <= 0.75) this.dealDamage(n, tickDmg * 0.4, mods);
          if (laserCnt >= 10 && prevHp > 0 && t.dead) {
            const tp = this.gridToPx(t.c, t.r);
            this.rings.push({ x: tp.x, y: tp.y, r: 4, maxR: this.cellSize * 1.1, color: '#fb7185', life: 0.3 });
          }
        }
      }
    } else sock.laserBeams = [];

    const orbCnt = sock.chips.orbital || 0;
    if (orbCnt > 0) {
      const spinSpd = (2.4 + orbCnt * 0.22) * (orbCnt >= 2 ? 1.2 : 1) * mods.spdMult;
      const prevRot = Math.floor(sock.orbAngle / (Math.PI * 2));
      sock.orbAngle += spinSpd * dt;
      const curRot = Math.floor(sock.orbAngle / (Math.PI * 2));
      const baseR = CHIP_MAP.orbital.range + (orbCnt >= 2 ? 0.45 : 0) + mods.rangeAdd * 0.5;
      if (orbCnt >= 6 && curRot > prevRot && curRot % 3 === 0) {
        this.rings.push({ x: src.x, y: src.y, r: 8, maxR: baseR * this.cellSize * 1.25, color: '#fb923c', life: 0.35 });
        for (const e of this.enemies) if (!e.dead && Math.hypot(e.c - sock.c, e.r - sock.r) <= baseR + 0.6) this.dealDamage(e, CHIP_MAP.orbital.baseDmg * 1.6, mods);
      }
      if ((sock.cds.orbital = (sock.cds.orbital || 0) - dt) <= 0) {
        sock.cds.orbital = 0.22;
        const orbDmg = CHIP_MAP.orbital.baseDmg * (1 + (orbCnt - 1) * 0.32);
        for (let k = 0; k < orbCnt; k++) {
          const isOuter = orbCnt >= 8 && k % 2 === 1;
          const rTiles = isOuter ? baseR + 0.38 : baseR;
          const ang = sock.orbAngle * (isOuter ? -1 : 1) + (k * Math.PI * 2) / orbCnt;
          const oc = sock.c + Math.cos(ang) * rTiles, or = sock.r + Math.sin(ang) * rTiles;
          for (const e of this.enemies) {
            if (!e.dead && Math.hypot(e.c - oc, e.r - or) <= 0.46) {
              this.dealDamage(e, orbDmg, mods);
              if (orbCnt >= 4) { e.burnTimer = 2.0; e.burnDps = 18 + orbCnt * 4; }
              if (orbCnt >= 10 && Math.random() < 0.2) this.sp += 1;
            }
          }
        }
      }
    }

    const atomCnt = sock.chips.atom || 0;
    if (atomCnt > 0 && (sock.cds.atom = (sock.cds.atom || 0) - dt * mods.spdMult) <= 0) {
      const targets = this.findTargetsInRange(sock, CHIP_MAP.atom.range + mods.rangeAdd, 1);
      if (targets.length) {
        sock.cds.atom = Math.max(0.28, CHIP_MAP.atom.baseCd / (1 + (atomCnt - 1) * 0.16));
        this.projectiles.push({
          x: src.x, y: src.y, targetId: targets[0].id,
          tx: this.gridToPx(targets[0].c, targets[0].r).x, ty: this.gridToPx(targets[0].c, targets[0].r).y,
          color: '#a3e635', typeId: 'atom', dmg: CHIP_MAP.atom.baseDmg * (1 + (atomCnt - 1) * 0.3), atomCnt, mods, speed: 380
        });
      }
    }

    const cryoCnt = sock.chips.cryo || 0;
    if (cryoCnt > 0) {
      const range = CHIP_MAP.cryo.range + mods.rangeAdd;
      if (cryoCnt >= 8) {
        for (const e of this.enemies) if (!e.dead && Math.hypot(e.c - sock.c, e.r - sock.r) <= range) {
          e.slowTimer = 0.5; e.slowFactor = Math.max(e.slowFactor, cryoCnt >= 10 ? 0.65 : 0.5); e.vulnTimer = 0.5;
        }
      }
      if ((sock.cds.cryo = (sock.cds.cryo || 0) - dt * mods.spdMult) <= 0) {
        const targets = this.findTargetsInRange(sock, range, 1);
        if (targets.length) {
          sock.cds.cryo = Math.max(0.35, CHIP_MAP.cryo.baseCd / (1 + (cryoCnt - 1) * 0.15));
          sock.hitCounters.cryo = (sock.hitCounters.cryo || 0) + 1;
          const t = targets[0], tp = this.gridToPx(t.c, t.r);
          this.rings.push({ x: tp.x, y: tp.y, r: 4, maxR: this.cellSize * 1.35, color: '#67e8f9', life: 0.3 });
          const slowPct = cryoCnt >= 10 ? 0.65 : (cryoCnt >= 6 ? 0.5 : (cryoCnt >= 4 ? 0.38 : (cryoCnt >= 2 ? 0.25 : 0.16)));
          const isFreeze = cryoCnt >= 6 && sock.hitCounters.cryo % 4 === 0;
          for (const e of this.enemies) {
            if (!e.dead && Math.hypot(e.c - t.c, e.r - t.r) <= 1.5) {
              e.slowTimer = 2.0; e.slowFactor = Math.max(e.slowFactor, slowPct);
              if (cryoCnt >= 4) e.vulnTimer = 2.0;
              if (isFreeze) e.freezeTimer = Math.max(e.freezeTimer, 0.8);
              this.dealDamage(e, CHIP_MAP.cryo.baseDmg * (1 + (cryoCnt - 1) * 0.25), mods, { shatterExecute: cryoCnt >= 10 });
            }
          }
        }
      }
    }

    const empCnt = sock.chips.emp || 0;
    if (empCnt > 0 && (sock.cds.emp = (sock.cds.emp || 0) - dt * mods.spdMult) <= 0) {
      const range = CHIP_MAP.emp.range + mods.rangeAdd;
      const targets = this.findTargetsInRange(sock, range, empCnt >= 10 ? 6 : (empCnt >= 4 ? 3 : 1));
      if (targets.length) {
        sock.cds.emp = empCnt >= 8 ? 1.4 : Math.max(1.2, CHIP_MAP.emp.baseCd - empCnt * 0.1);
        const stunDur = empCnt >= 10 ? 0.8 : (empCnt >= 4 ? 0.5 : 0.4);
        if (empCnt >= 10) this.rings.push({ x: src.x, y: src.y, r: 6, maxR: range * this.cellSize, color: '#818cf8', life: 0.4 });
        for (const t of targets) {
          t.stunTimer = Math.max(t.stunTimer, stunDur);
          if (empCnt >= 8) t.shredTimer = 2.0;
          if (empCnt >= 6 && t.wpIdx > 0) {
            const prev = t.path[t.wpIdx - 1], dx = prev.c - t.c, dr = prev.r - t.r, d = Math.hypot(dx, dr);
            if (d > 0.05) { t.c += (dx / d) * Math.min(0.3, d); t.r += (dr / d) * Math.min(0.3, d); }
          }
          this.dealDamage(t, CHIP_MAP.emp.baseDmg * (1 + (empCnt - 1) * 0.3), mods);
        }
      }
    }
  }

  onProjectileHit(p, target) {
    if (p.typeId === 'pulse') {
      this.dealDamage(target, p.dmg, p.mods, { armorPen: p.armorPen });
      if (p.isPierce) {
        let ex = 0;
        for (const e of this.enemies) if (!e.dead && e.id !== target.id && Math.hypot(e.c - target.c, e.r - target.r) <= 1.1) { this.dealDamage(e, p.dmg * 0.8, p.mods, { armorPen: p.armorPen }); if (++ex >= 2) break; }
      }
      if (p.bounces > 0) {
        let bc = 0;
        for (const e of this.enemies) if (!e.dead && e.id !== target.id && Math.hypot(e.c - target.c, e.r - target.r) <= 1.6) { this.dealDamage(e, p.dmg * 0.5, p.mods, { armorPen: p.armorPen }); if (++bc >= p.bounces) break; }
      }
    } else if (p.typeId === 'atom') {
      const c = p.atomCnt, pctBurst = target.hp * CHIP_MAP.atom.pctHp * (1 + (c - 1) * 0.15);
      for (const e of this.enemies) {
        if (!e.dead && Math.hypot(e.c - target.c, e.r - target.r) <= (c >= 2 ? 0.85 : 0.1)) {
          this.dealDamage(e, p.dmg + pctBurst, p.mods, { trueDmg: c >= 8 });
          if (c >= 2 && !e.dead) {
            e.radStacks = Math.min(c >= 4 ? 5 : 1, (e.radStacks || 0) + 1);
            e.radTimer = 3.0; e.radTrue = c >= 8; e.radSpread = c >= 6;
            if (c >= 10 && e.radStacks >= 5) { e.radStacks = 0; this.dealDamage(e, Math.min(1500, e.maxHp * 0.12), p.mods, { trueDmg: true }); }
          }
        }
      }
    }
  }

  updateHUD() {
    document.getElementById('waveLbl').textContent = `🌊 W${this.wave - 1}`;
    document.getElementById('hpLbl').textContent = `❤️ ${this.lives}/3`;
    document.getElementById('spLbl').textContent = `⚡ ${this.sp}`;
    document.getElementById('spawnTimerLbl').textContent = this.hand.length >= MAX_HAND ? '⏱️ ĐẦY' : `⏱️ ${this.handTimer.toFixed(1)}s`;
    this.updateTrayButtons();
  }

  render() {
    const ctx = this.ctx, ox = this.offsetX, oy = this.offsetY, cs = this.cellSize, m = 2;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    const ePts = [
      { x: ox + m, y: oy + m }, { x: ox + 6 * cs - m, y: oy + m }, { x: ox + 6 * cs - m, y: oy + cs - m },
      { x: ox + cs - m, y: oy + cs - m }, { x: ox + cs - m, y: oy + 4 * cs + m }, { x: ox + 6 * cs - m, y: oy + 4 * cs + m },
      { x: ox + 6 * cs - m, y: oy + 5 * cs - m }, { x: ox + cs - m, y: oy + 5 * cs - m }, { x: ox + cs - m, y: oy + 8 * cs + m },
      { x: ox + 6 * cs - m, y: oy + 8 * cs + m }, { x: ox + 6 * cs - m, y: oy + 9 * cs - m }, { x: ox + m, y: oy + 9 * cs - m }
    ];
    ctx.beginPath();
    ePts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.closePath();
    ctx.fillStyle = '#0d1527'; ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)'; ctx.lineWidth = 1.5; ctx.stroke();

    ctx.font = `${Math.max(14, Math.floor(cs * 0.42))}px sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('👾', ox + 5.5 * cs, oy + 0.5 * cs);
    ctx.fillText('👾', ox + 5.5 * cs, oy + 8.5 * cs);
    ctx.fillText('💠', ox + 5.5 * cs, oy + 4.5 * cs);

    const selHand = this.hand[this.selectedHandIdx];
    const selBoard = this.selectedBoardKey ? this.sockets.get(this.selectedBoardKey) : null;

    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const owner = getSlotOwner(c, r);
        if (!owner) continue;
        const key = `${c},${r}`;
        const sock = this.sockets.get(key);
        const canStackFromHand = owner === 1 && selHand && sock && sock.totalStars < MAX_STACK && (selHand.typeId === 'mimic' || sock.totalStars === selHand.star);
        const canStackFromBoard = owner === 1 && selBoard && sock && key !== this.selectedBoardKey && sock.totalStars < MAX_STACK && (selBoard.totalStars === sock.totalStars || (getDominantType(selBoard.chips) === 'mimic' && Object.keys(selBoard.chips).length === 1));
        const canEmpty = owner === 1 && selHand && !sock;

        ctx.fillStyle = owner === 1 ? '#0b1d33' : '#18132e';
        ctx.beginPath(); ctx.roundRect(ox + c * cs + 2.5, oy + r * cs + 2.5, cs - 5, cs - 5, 8); ctx.fill();
        ctx.strokeStyle = (canStackFromHand || canStackFromBoard) ? '#4ade80' : (canEmpty ? 'rgba(74,222,128,0.48)' : (owner === 1 ? 'rgba(56,189,248,0.4)' : 'rgba(168,85,247,0.36)'));
        ctx.lineWidth = (canStackFromHand || canStackFromBoard) ? 2.3 : 1.2; ctx.stroke();
      }
    }

    for (const [key, sock] of this.sockets.entries()) {
      const x = ox + sock.c * cs, y = oy + sock.r * cs, ch = CHIP_MAP[getDominantType(sock.chips)];
      ctx.fillStyle = '#132238';
      ctx.beginPath(); ctx.roundRect(x + 4.5, y + 4.5, cs - 9, cs - 9, 8); ctx.fill();
      ctx.strokeStyle = (key === this.selectedBoardKey || sock.totalStars >= 10) ? '#fde047' : ch.color;
      ctx.lineWidth = (key === this.selectedBoardKey || sock.totalStars >= 10) ? 2.4 : 1.6; ctx.stroke();
      ctx.font = `${Math.floor(cs * 0.38)}px sans-serif`;
      ctx.fillText(ch.icon, x + cs / 2, y + cs * 0.45);
      ctx.fillStyle = '#090d16'; ctx.fillRect(x + cs - 25, y + 3.5, 21, 13);
      ctx.fillStyle = sock.totalStars >= 10 ? '#fde047' : '#f8fafc';
      ctx.font = '900 9px monospace';
      ctx.fillText(`★${sock.totalStars}`, x + cs - 14.5, y + 10);

      const src = this.gridToPx(sock.c, sock.r);
      if (sock.laserBeams?.length) {
        ctx.strokeStyle = (sock.chips.laser || 0) >= 10 ? '#fde047' : '#fb7185';
        ctx.lineWidth = (sock.chips.laser || 0) >= 10 ? 3.5 : 2.2;
        for (const t of sock.laserBeams) { const tp = this.gridToPx(t.c, t.r); ctx.beginPath(); ctx.moveTo(src.x, src.y); ctx.lineTo(tp.x, tp.y); ctx.stroke(); }
      }
      const orbCnt = sock.chips.orbital || 0;
      if (orbCnt > 0) {
        const baseR = CHIP_MAP.orbital.range + (orbCnt >= 2 ? 0.45 : 0);
        for (let k = 0; k < orbCnt; k++) {
          const isOuter = orbCnt >= 8 && k % 2 === 1;
          const rPx = (isOuter ? baseR + 0.38 : baseR) * cs;
          const ang = sock.orbAngle * (isOuter ? -1 : 1) + (k * Math.PI * 2) / orbCnt;
          ctx.fillStyle = orbCnt >= 10 ? '#fde047' : '#fb923c';
          ctx.beginPath(); ctx.arc(src.x + Math.cos(ang) * rPx, src.y + Math.sin(ang) * rPx, 4.2, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    for (const e of this.enemies) {
      const pos = this.gridToPx(e.c, e.r), rad = cs * (e.isBoss ? 0.34 : 0.22);
      ctx.fillStyle = e.freezeTimer > 0 ? '#67e8f9' : (e.stunTimer > 0 ? '#818cf8' : (e.slowTimer > 0 ? '#38bdf8' : (e.isBoss ? '#f97316' : '#f43f5e')));
      ctx.beginPath(); ctx.arc(pos.x, pos.y, rad, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke();
      const bw = rad * 2.1;
      ctx.fillStyle = '#090d16'; ctx.fillRect(pos.x - bw / 2, pos.y - rad - 7, bw, 3.5);
      ctx.fillStyle = e.hp / e.maxHp > 0.5 ? '#4ade80' : '#facc15';
      ctx.fillRect(pos.x - bw / 2, pos.y - rad - 7, bw * Math.max(0, e.hp / e.maxHp), 3.5);
    }

    for (const p of this.projectiles) { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill(); }
    for (const rg of this.rings) { ctx.globalAlpha = Math.max(0, rg.life * 2.2); ctx.strokeStyle = rg.color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
    for (const f of this.floats) { ctx.globalAlpha = Math.min(1, f.life * 1.4); ctx.fillStyle = f.color; ctx.font = '900 10.5px monospace'; ctx.fillText(f.txt, f.x, f.y); ctx.globalAlpha = 1; }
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
