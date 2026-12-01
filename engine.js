(() => {
  const MAX_STACK = 4;
  const state = {
    wave: 1, hp: 100, shield: 0, ap: 3, maxAp: 3,
    board: Array.from({ length: 4 }, () => Array.from({ length: 5 }, () => ({ stack: [], enemy: null }))),
    hand: [], selIdx: null, busy: false, over: false
  };
  const $ = id => document.getElementById(id);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const log = txt => { $('logBar').textContent = txt; };
  const rollChip = () => ({ ...window.CHIP_POOL[Math.floor(Math.random() * window.CHIP_POOL.length)], uid: Math.random().toString(36).slice(2, 8) });

  function drawChips(n) {
    for (let i = 0; i < n; i++) if (state.hand.length < 7) state.hand.push(rollChip());
  }

  function spawnEnemies() {
    const count = Math.min(4, 1 + Math.floor((state.wave + 1) / 2));
    const cols = [0, 1, 2, 3, 4].sort(() => Math.random() - 0.5).slice(0, count);
    const baseHp = 35 + state.wave * 18;
    cols.forEach(x => { if (!state.board[0][x].enemy) state.board[0][x].enemy = { hp: baseHp, maxHp: baseHp, poison: 0, frozen: 0 }; });
  }

  function inspectStack(r, c) {
    const cell = state.board[r][c];
    if (cell.enemy) {
      const e = cell.enemy;
      $('stackBar').innerHTML = `👾 <b>Quái (Hàng ${r + 1}, Cột ${c + 1})</b>: ${e.hp}/${e.maxHp} HP${e.poison ? ` • 🧪Độc ${e.poison}` : ''}${e.frozen ? ` • ❄️Đóng băng` : ''}`;
      return;
    }
    const info = window.evalChipStack(cell.stack);
    if (!info) {
      $('stackBar').textContent = r === 0 ? '⚠️ Hàng xâm nhập phía trên — không thể đặt Chip trực tiếp.' : `⬜ Ô trống (Hàng ${r}, Cột ${c + 1}) — chạm Chip ở dưới để đặt.`;
      return;
    }
    const chain = info.stack.map(x => `${x.icon}${x.name}`).join(' ➔ ');
    const syn = info.branch ? `<b style="color:#fde047">[${info.branch.name}]</b> ` : '';
    $('stackBar').innerHTML = `${syn}<span>${chain}</span> &nbsp;|&nbsp; 💥${info.dmg}×${info.repeat}`;
  }

  function render() {
    $('turnLbl').textContent = `VÒNG ${state.wave}`;
    $('hpLbl').textContent = `❤️ ${state.hp}`;
    $('shLbl').textContent = `🛡️ ${state.shield}`;
    $('apLbl').textContent = `⚡ ${state.ap}/${state.maxAp}`;
    $('endBtn').disabled = state.busy || state.over;

    const bEl = $('board');
    bEl.innerHTML = '';
    const selChip = state.selIdx !== null ? state.hand[state.selIdx] : null;

    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 5; c++) {
        const cell = state.board[r][c];
        const div = document.createElement('div');
        div.className = 'cell' + (r === 0 ? ' spawn-row' : '');
        if (cell.stack.length > 1) div.classList.add('stacked');
        if (r >= 1 && !cell.enemy && selChip && cell.stack.length < MAX_STACK && state.ap >= selChip.cost) div.classList.add('targetable');

        if (cell.enemy) {
          const e = cell.enemy;
          div.innerHTML = `<div class="enemy ${e.frozen ? 'frozen' : ''}"><div style="font-size:18px">${e.frozen ? '🧊' : '👾'}</div><div class="e-hp">${e.hp}HP</div><div class="e-st">${e.poison ? `🧪${e.poison}` : ''}</div></div>`;
        } else if (cell.stack.length) {
          const top = cell.stack[cell.stack.length - 1];
          const info = window.evalChipStack(cell.stack);
          div.innerHTML = `<span class="stack-cnt">×${cell.stack.length}</span><div class="c-ico">${top.icon}</div><div class="c-nm">${top.name}</div>${info.branch ? `<div class="syn-tag">${info.branch.name}</div>` : ''}`;
        } else if (r === 0) {
          div.innerHTML = `<span style="font-size:10px;color:#64748b">Cửa ${c + 1}</span>`;
        }
        div.onclick = () => onCellTap(r, c);
        bEl.appendChild(div);
      }
    }

    const hEl = $('hand');
    hEl.innerHTML = '';
    state.hand.forEach((ch, idx) => {
      const card = document.createElement('div');
      card.className = 'h-chip' + (state.selIdx === idx ? ' sel' : '');
      card.innerHTML = `<div class="h-top"><span>${ch.icon} ${ch.name}</span><span>⚡${ch.cost}</span></div><div class="h-desc">${ch.desc}</div>`;
      card.onclick = () => { if (!state.busy && !state.over) { state.selIdx = state.selIdx === idx ? null : idx; render(); } };
      hEl.appendChild(card);
    });
  }

  function onCellTap(r, c) {
    if (state.busy || state.over) return;
    const cell = state.board[r][c];
    if (state.selIdx === null || r === 0 || cell.enemy) { inspectStack(r, c); return; }
    const ch = state.hand[state.selIdx];
    if (!ch || cell.stack.length >= MAX_STACK) { log('⚠️ Ô này đã đạt tối đa 4 Chip!'); return; }
    if (state.ap < ch.cost) { log('⚠️ Không đủ năng lượng ⚡!'); return; }
    state.ap -= ch.cost;
    state.hand.splice(state.selIdx, 1);
    state.selIdx = null;
    cell.stack.push(ch);
    const info = window.evalChipStack(cell.stack);
    log(info.branch ? `🌟 HỢP THÀNH NHÁNH: ${info.branch.name}!` : `📌 Đã xếp [${ch.name}] (Tầng ${cell.stack.length}/4)`);
    inspectStack(r, c);
    render();
  }

  function hitColumn(col, rStart, info) {
    for (let r = rStart - 1; r >= 0; r--) {
      const e = state.board[r][col].enemy;
      if (!e) continue;
      if (info.dmg > 0) e.hp -= info.dmg;
      if (info.poison > 0) e.poison += info.poison;
      if (info.freeze) e.frozen = 1;
      if (e.hp <= 0) state.board[r][col].enemy = null;
      if (!info.pierce) break;
    }
  }

  async function endTurn() {
    if (state.busy || state.over) return;
    state.busy = true; state.selIdx = null; render();
    for (let r = 1; r <= 3; r++) {
      for (let c = 0; c < 5; c++) {
        const cell = state.board[r][c];
        if (!cell.stack.length) continue;
        const info = window.evalChipStack(cell.stack);
        if (info.shield > 0) state.shield += info.shield;
        $('board').children[r * 5 + c]?.classList.add('fire-fx');
        for (let rep = 0; rep < info.repeat; rep++) {
          const cols = info.spread ? [c - 1, c, c + 1].filter(x => x >= 0 && x < 5) : [c];
          cols.forEach(tc => hitColumn(tc, r, info));
        }
        render();
        await sleep(140);
      }
    }
    for (let r = 3; r >= 0; r--) {
      for (let c = 0; c < 5; c++) {
        const e = state.board[r][c].enemy;
        if (!e) continue;
        if (e.poison > 0) { e.hp -= e.poison; if (e.hp <= 0) { state.board[r][c].enemy = null; continue; } }
        if (e.frozen > 0) { e.frozen = 0; continue; }
        const nr = r + 1;
        if (nr > 3) {
          const dmg = 20, abs = Math.min(state.shield, dmg);
          state.shield -= abs; state.hp = Math.max(0, state.hp - (dmg - abs));
          state.board[r][c].enemy = null;
          log(`💥 Quái lọt qua tuyến phòng thủ (-${dmg} ST)!`);
        } else {
          const nextCell = state.board[nr][c];
          if (nextCell.stack.length > 0) {
            const broken = nextCell.stack.pop();
            log(`🧱 Quái húc vỡ [${broken.name}] nhưng bị chặn lại!`);
          } else if (!nextCell.enemy) {
            nextCell.enemy = e; state.board[r][c].enemy = null;
          }
        }
      }
    }
    if (state.hp <= 0) { state.over = true; log(`💀 THẤT BẠI Ở VÒNG ${state.wave}! Tải lại trang để chơi lại.`); render(); return; }
    state.wave++; state.ap = state.maxAp; spawnEnemies(); drawChips(2); state.busy = false; render();
  }

  $('endBtn').onclick = endTurn;
  spawnEnemies(); drawChips(4); render();
})();
