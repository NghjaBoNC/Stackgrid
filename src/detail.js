import {
  CHIP_DEFS, CHIP_MAP, CAT_COLORS, MAX_STACK,
  getStarUpgradeCost, getScrapValue, getDominantType
} from './chips.js?v=7';

const BP_LIST = [2, 4, 6, 8, 10];
const CAT_NAMES = { ATK: 'TẤN CÔNG', SUP: 'HỖ TRỢ', CC: 'KHỐNG CHẾ', OMNI: 'TOÀN NĂNG' };
const TOTAL_WEIGHT = CHIP_DEFS.reduce((s, c) => s + c.weight, 0);

function renderBaseStats(ch) {
  const dropRate = ((ch.weight / TOTAL_WEIGHT) * 100).toFixed(1) + '%';
  const dmgTxt = ch.id === 'atom'
    ? `${ch.baseDmg} + ${(ch.pctHp * 100).toFixed(0)}% HP`
    : (ch.baseDmg > 0 ? `${ch.baseDmg}` : 'Buff Nội Tại');
  const cdTxt = ch.cat === 'SUP' ? 'Thụ động' : `${ch.baseCd}s`;
  return `
    <div class="det-grid">
      <div class="det-stat"><span>Sát thương gốc</span><b>${dmgTxt}</b></div>
      <div class="det-stat"><span>Hồi chiêu gốc</span><b>${cdTxt}</b></div>
      <div class="det-stat"><span>Tầm hoạt động</span><b>${ch.range} ô</b></div>
      <div class="det-stat"><span>Tỉ lệ bốc trúng</span><b>${dropRate}</b></div>
    </div>
  `;
}

function renderBreakpoints(ch, activeCount) {
  return BP_LIST.map(m => {
    const ok = activeCount >= m;
    return `<div class="bp-row ${ok ? 'unlocked' : ''}"><b>${ok ? '✅' : '🔒'} Mốc ${m}:</b> ${ch.bp[m]}</div>`;
  }).join('');
}

export function initDetailModal() {
  const modal = document.getElementById('detailModal');
  if (!modal) return;
  modal.addEventListener('pointerdown', e => {
    if (e.target === modal) modal.classList.add('hidden');
  });
}

export function openHandDetail(game, idx) {
  const item = game.hand[idx];
  const modal = document.getElementById('detailModal');
  if (!item || !modal) return;
  const ch = CHIP_MAP[item.typeId];

  document.getElementById('detailHead').innerHTML = `
    <span style="color:${ch.color}">${ch.icon} ${ch.name} — ★${item.star} <small style="color:${CAT_COLORS[ch.cat]}">[${CAT_NAMES[ch.cat]}]</small></span>
    <button id="btnCloseDetail" class="btn-close">✕</button>
  `;

  const upCost = getStarUpgradeCost(item.star);
  const scrapVal = getScrapValue(item.star);
  const canUp = item.star < MAX_STACK && game.sp >= upCost;

  document.getElementById('detailBody').innerHTML = `
    ${renderBaseStats(ch)}
    <div class="det-sec">
      <div class="det-sec-title" style="color:#fde047">
        <span>Bảng Mốc Tiến Hóa (Khi đặt ở ★${item.star})</span>
      </div>
      ${renderBreakpoints(ch, item.star)}
    </div>
    <div class="det-actions">
      <button id="detBtnUp" class="btn-act up" ${canUp ? '' : 'disabled'}>
        ${item.star >= MAX_STACK ? '⬆️ ĐÃ MAX ★10' : `⬆️ Nâng ★${item.star + 1} (${upCost}⚡)`}
      </button>
      <button id="detBtnDel" class="btn-act del">🗑️ Hủy Chip (+${scrapVal}⚡)</button>
    </div>
  `;

  document.getElementById('btnCloseDetail').onclick = () => modal.classList.add('hidden');
  document.getElementById('detBtnUp').onclick = () => {
    game.selectedHandIdx = idx;
    game.upgradeSelected();
    if (game.hand[idx]) openHandDetail(game, idx);
    else modal.classList.add('hidden');
  };
  document.getElementById('detBtnDel').onclick = () => {
    game.selectedHandIdx = idx;
    game.scrapSelected();
    modal.classList.add('hidden');
  };

  modal.classList.remove('hidden');
}

export function openSocketDetail(game, key) {
  const sock = game.sockets.get(key);
  const modal = document.getElementById('detailModal');
  if (!sock || !modal) return;
  const domCh = CHIP_MAP[getDominantType(sock.chips)];
  const mods = game.getSocketModifiers(sock);
  const ownerLbl = sock.owner === 1 ? 'BÀN P1' : 'ĐỒNG ĐỘI P2';

  document.getElementById('detailHead').innerHTML = `
    <span style="color:${domCh.color}">${domCh.icon} Ổ CHIP ${ownerLbl} — ★${sock.totalStars}/10</span>
    <button id="btnCloseDetail" class="btn-close">✕</button>
  `;

  const entries = Object.entries(sock.chips).filter(([, cnt]) => cnt > 0);
  const pillsHtml = entries.map(([id, cnt]) => {
    const c = CHIP_MAP[id];
    return `<span class="det-pill" style="border-color:${c.color};color:${c.color}">${c.icon} ${c.name} ×${cnt}</span>`;
  }).join('');

  const bonusNotes = [];
  if (sock.bonusAtk > 0) bonusNotes.push(`+${Math.round(sock.bonusAtk * 100)}% ATK`);
  if (sock.bonusSpd > 0) bonusNotes.push(`+${Math.round(sock.bonusSpd * 100)}% Tốc`);
  if (sock.bonusRange > 0) bonusNotes.push(`+${sock.bonusRange.toFixed(1)} Tầm`);

  const sectionsHtml = entries.map(([id, cnt]) => {
    const c = CHIP_MAP[id];
    return `
      <div class="det-sec">
        <div class="det-sec-title" style="color:${c.color}">
          <span>${c.icon} ${c.name} (Đang có ×${cnt} tầng)</span>
          <span style="font-size:10px;color:${CAT_COLORS[c.cat]}">[${CAT_NAMES[c.cat]}]</span>
        </div>
        ${renderBaseStats(c)}
        ${renderBreakpoints(c, cnt)}
      </div>
    `;
  }).join('');

  let actionsHtml = '';
  if (sock.owner === 1) {
    const upCost = getStarUpgradeCost(sock.totalStars);
    const scrapVal = getScrapValue(sock.totalStars);
    const canUp = sock.totalStars < MAX_STACK && game.sp >= upCost;
    actionsHtml = `
      <div class="det-actions">
        <button id="detBtnUp" class="btn-act up" ${canUp ? '' : 'disabled'}>
          ${sock.totalStars >= MAX_STACK ? '⬆️ ĐÃ MAX ★10' : `⬆️ Nâng ★${sock.totalStars + 1} (${upCost}⚡)`}
        </button>
        <button id="detBtnDel" class="btn-act del">🗑️ Gỡ Ô (+${scrapVal}⚡)</button>
      </div>
    `;
  }

  document.getElementById('detailBody').innerHTML = `
    <div class="det-comp">${pillsHtml}</div>
    <div class="det-grid">
      <div class="det-stat"><span>Hệ số ATK tổng</span><b>×${mods.atkMult.toFixed(2)}</b></div>
      <div class="det-stat"><span>Hệ số Tốc đánh</span><b>×${mods.spdMult.toFixed(2)}</b></div>
      <div class="det-stat"><span>Tỉ lệ Chí Mạng</span><b>${Math.round(mods.critRate * 100)}%</b></div>
      <div class="det-stat"><span>Sát thương Crit</span><b>${Math.round(mods.critDmg * 100)}%</b></div>
    </div>
    ${bonusNotes.length ? `<div style="font-size:10.5px;color:#c084fc">🃏 Nội tại Sao Chép: <b>${bonusNotes.join(' • ')}</b></div>` : ''}
    ${sectionsHtml}
    ${actionsHtml}
  `;

  document.getElementById('btnCloseDetail').onclick = () => modal.classList.add('hidden');
  if (sock.owner === 1) {
    document.getElementById('detBtnUp').onclick = () => {
      game.selectedBoardKey = key;
      game.upgradeSelected();
      if (game.sockets.has(key)) openSocketDetail(game, key);
      else modal.classList.add('hidden');
    };
    document.getElementById('detBtnDel').onclick = () => {
      game.selectedBoardKey = key;
      game.scrapSelected();
      modal.classList.add('hidden');
    };
  }

  modal.classList.remove('hidden');
}
