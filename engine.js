(() => {
  const ROWS = 10, COLS = 5, MAX_STACK = 4, DEPLOY_ROW = 6;
  const state = {
    wave: 1, hp: 100, ap: 6, apPerWave: 4,
    board: Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => ({ stack: [], enemy: null }))),
    sel: null, busy: false, over: false
  };

  const $ = id => document.getElementById(id);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const log = txt => { $('logBar').textContent = txt; };

  function spawnEnemies() {
    const count = Math.min(4, 1 + Math.floor((state.wave + 1) / 2));
    const cols = [0, 1, 2, 3, 4].sort(() => Math.random() - 0.5).slice(0, count);
    const baseHp = 36 + state.wave * 18;
    cols.forEach(c => {
      if (!state.board[0][c].enemy) state.board[0][c].enemy = { hp: baseHp, maxHp: baseHp, poison: 0, frozen: 0 };
    });
  }

  function updateInspector(r, c) {
    const scrap = $('scrapBtn');
    scrap.style.display = 'none';
    const cell = state.board[r][c];
    if (cell.enemy) {
      const e = cell.enemy;
      $('stackTxt').innerHTML = `👾 <b>Quái (H${r + 1}-C${c + 1})</b>: ${e.hp}/${e.maxHp} HP${e.poison ? ` • 🧪${e.poison}` : ''}`;
      return;
    }
    const info = window.evalChipStack(cell.stack);
    if (!info) {
      $('stackTxt').textContent = r === DEPLOY_ROW
        ? `🚀 Hàng Đặt (Cột ${c + 1}) — chip ở đây sẽ phóng đi và biến mất khi qua đợt!`
        : (r > DEPLOY_ROW ? `⬜ Ô trống trong kho ghép 3×5.` : `🛣️ Tuyến tiến công của quái (Hàng ${r + 1}).`);
      return;
    }
    const chain = info.stack.map(x => `<span style="color:${x.rarity.color}">${x.icon}${x.name}</span>`).join('➔');
    const syn = info.branch ? `<b style="color:#fde047">[${info.branch.name}]</b> ` : '';
    const warn = r === DEPLOY_ROW ? ' <span style="color:#fb7185">(Dùng 1 lần)</span>' : '';
    $('stackTxt').innerHTML = `${syn}${chain} | 💥${info.dmg}×${info.repeat}${warn}`;
    if (state.sel && state.sel.r === r && state.sel.c === c) scrap.style.display = 'inline-block';
  }

  function render() {
    $('turnLbl').textContent = `ĐỢT ${state.wave}`;
    $('hpLbl').textContent = `❤️ ${state.hp}`;
    $('apLbl').textContent = `⚡ ${state.ap}`;
    $('endBtn').disabled = state.busy || state.over;
    $('summonBtn').disabled = state.busy || state.over || state.ap < 1;

    const bEl = $('board');
    bEl.innerHTML = '';
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = state.board[r][c];
        const div = document.createElement('div');
        let cls = 'cell ';
        if (r === 0) cls += 'spawn-row';
        else if (r < DEPLOY_ROW) cls += 'lane-row';
        else if (r === DEPLOY_ROW) cls += 'deploy-row';
        else cls += 'bench-row';

        if (state.sel && state.sel.r === r && state.sel.c === c) cls += ' sel-cell';
        const info = window.evalChipStack(cell.stack);
        if (info?.branch) cls += ' syn-cell';
        div.className = cls;

        if (cell.enemy) {
          const e = cell.enemy;
          div.innerHTML = `<div class="enemy ${e.frozen ? 'frozen' : ''}">
            <div style="font-size:13px">${e.frozen ? '🧊' : '👾'}</div>
            <div class="e-hp">${e.hp}</div>
            ${e.poison ? `<div class="e-psn">🧪${e.poison}</div>` : ''}
          </div>`;
        } else if (cell.stack.length) {
          const top = cell.stack[cell.stack.length - 1];
          div.innerHTML = `<div class="r-bar" style="background:${top.rarity.color}"></div>
            <span class="stk-cnt">×${cell.stack.length}</span>
            <div class="c-ico">${top.icon}</div>
            <div class="c-nm" style="color:${top.rarity.color}">${top.name}</div>
            ${info.branch ? `<div class="syn-dot">${info.branch.name}</div>` : ''}`;
        } else if (r === 0) {
          div.innerHTML = `<span style="font-size:8px;color:#881337">SPAWN</span>`;
        } else if (r === DEPLOY_ROW) {
          div.innerHTML = `<span style="font-size:8px;color:#0369a1">PHÓNG C${c + 1}</span>`;
        }
        div.onclick = () => onCellTap(r, c);
        bEl.appendChild(div);
      }
    }
  }

  function onCellTap(r, c) {
    if (state.busy || state.over) return;
    if (r < DEPLOY_ROW) { state.sel = null; updateInspector(r, c); render(); return; }

    const target = state.board[r][c];
    if (!state.sel) {
      if (target.stack.length) state.sel = { r, c };
      updateInspector(r, c);
      render();
      return;
    }

    const src = state.board[state.sel.r][state.sel.c];
    if (state.sel.r === r && state.sel.c === c) {
      state.sel = null;
      updateInspector(r, c);
      render();
      return;
    }

    if (!target.stack.length) {
      target.stack = src.stack;
      src.stack = [];
      log(r === DEPLOY_ROW ? `🚀 Đã nạp đạn lên Hàng Đặt (Cột ${c + 1})!` : `📦 Đã chuyển chồng chip tới Hàng ${r + 1}, Cột ${c + 1}`);
    } else if (src.stack.length + target.stack.length <= MAX_STACK) {
      target.stack.push(...src.stack);
      src.stack = [];
      const info = window.evalChipStack(target.stack);
      log(info.branch ? `🌟 HỢP THÀNH NHÁNH: ${info.branch.name}!` : `🔗 Đã xếp chồng lên ${target.stack.length}/4 tầng!`);
    } else {
      const tmp = target.stack;
      target.stack = src.stack;
      src.stack = tmp;
      log('🔄 Đã hoán đổi vị trí 2 chồng chip!');
    }
    state.sel = null;
    updateInspector(r, c);
    render();
  }

  function summonChip() {
    if (state.busy || state.over || state.ap < 1) return;
    const empties = [];
    for (let r = DEPLOY_ROW + 1; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) if (!state.board[r][c].stack.length) empties.push({ r, c });
    }
    if (!empties.length) { log('⚠️ Kho 3×5 đã đầy! Hãy xếp chồng hoặc rã bớt chip.'); return; }

    state.ap -= 1;
    const slot = empties[Math.floor(Math.random() * empties.length)];
    const chip = window.rollRandomChip();
    state.board[slot.r][slot.c].stack.push(chip);
    log(`🎲 Tạo được [${chip.name} • ${chip.rarity.name}]!`);
    state.sel = { r: slot.r, c: slot.c };
    updateInspector(slot.r, slot.c);
    render();
  }

  function applyHit(r, col, info, isSplash) {
    const e = state.board[r]?.[col]?.enemy;
    if (!e) return;
    const mult = isSplash ? 0.6 : 1;
    const total = Math.round((info.dmg + (info.pctHp > 0 ? e.maxHp * info.pctHp : 0)) * mult);
    if (total > 0) e.hp -= total;
    if (!isSplash && info.poison > 0) e.poison += info.poison;
    if (!isSplash && info.freeze) e.frozen = 1;
    if (e.hp <= 0) state.board[r][col].enemy = null;
  }

  function hitColumn(col, info) {
    for (let r = DEPLOY_ROW - 1; r >= 0; r--) {
      if (!state.board[r][col].enemy) continue;
      applyHit(r, col, info, false);
      if (info.splash) {
        if (col - 1 >= 0) applyHit(r, col - 1, info, true);
        if (col + 1 < COLS) applyHit(r, col + 1, info, true);
      }
      if (!info.pierce) break;
    }
  }

  async function endTurn() {
    if (state.busy || state.over) return;
    state.busy = true; state.sel = null; $('scrapBtn').style.display = 'none'; render();

    // 1. Phóng toàn bộ chồng chip trên Hàng Đặt rồi tiêu hủy (dùng 1 lần)
    let launched = 0;
    for (let c = 0; c < COLS; c++) {
      const cell = state.board[DEPLOY_ROW][c];
      if (!cell.stack.length) continue;
      launched++;
      const info = window.evalChipStack(cell.stack);
      $('board').children[DEPLOY_ROW * COLS + c]?.classList.add('launch-fx');
      for (let rep = 0; rep < info.repeat; rep++) {
        const cols = info.spread ? [c - 1, c, c + 1].filter(x => x >= 0 && x < COLS) : [c];
        cols.forEach(tc => hitColumn(tc, info));
      }
      await sleep(180);
      cell.stack = []; // Bay màu chồng chip sau khi phóng
      render();
    }

    // 2. Độc & Quái tiến quân từ Hàng 6 ngược lên Hàng 1
    for (let r = DEPLOY_ROW - 1; r >= 0; r--) {
      for (let c = 0; c < COLS; c++) {
        const e = state.board[r][c].enemy;
        if (!e) continue;
        if (e.poison > 0) { e.hp -= e.poison; if (e.hp <= 0) { state.board[r][c].enemy = null; continue; } }
        if (e.frozen > 0) { e.frozen = 0; continue; }

        const nr = r + 1;
        if (nr >= DEPLOY_ROW) {
          const dmg = 20;
          state.hp = Math.max(0, state.hp - dmg);
          state.board[r][c].enemy = null;
          log(`💥 Quái tràn qua tuyến cuối (-${dmg} ❤️)!`);
        } else if (!state.board[nr][c].enemy) {
          state.board[nr][c].enemy = e;
          state.board[r][c].enemy = null;
        }
      }
    }

    if (state.hp <= 0) {
      state.over = true;
      log(`💀 THẤT BẠI Ở ĐỢT ${state.wave}! Tải lại trang để chơi lại.`);
      render();
      return;
    }

    state.wave++;
    state.ap += state.apPerWave;
    spawnEnemies();
    state.busy = false;
    log(launched ? `🚀 Đã phóng & tiêu hao ${launched} chồng chip! Đợt ${state.wave}: +${state.apPerWave}⚡` : `🌊 Đợt ${state.wave}: +${state.apPerWave}⚡ năng lượng!`);
    render();
  }

  $('scrapBtn').onclick = () => {
    if (!state.sel) return;
    const cell = state.board[state.sel.r][state.sel.c];
    if (!cell.stack.length) return;
    const rm = cell.stack.pop();
    state.ap += 1;
    log(`♻️ Đã rã [${rm.name}], nhận lại +1⚡!`);
    if (!cell.stack.length) state.sel = null;
    updateInspector(state.sel ? state.sel.r : DEPLOY_ROW, state.sel ? state.sel.c : 0);
    render();
  };

  $('summonBtn').onclick = summonChip;
  $('endBtn').onclick = endTurn;
  spawnEnemies();
  render();
})();
