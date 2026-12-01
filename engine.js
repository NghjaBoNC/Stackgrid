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

  function cellRect(r, c) {
    const el = $('board').children[r * COLS + c];
    if (!el) return null;
    return { x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + el.offsetHeight / 2, l: el.offsetLeft, t: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
  }

  function fxBeam(fromCol, toRow, toCol, color) {
    const a = cellRect(DEPLOY_ROW, fromCol), b = cellRect(toRow, toCol);
    if (!a || !b) return;
    const div = document.createElement('div');
    div.className = 'fx-beam';
    const top = Math.min(a.y, b.y), h = Math.max(16, Math.abs(a.y - b.y));
    div.style.cssText = `left:${b.x}px;top:${top}px;height:${h}px;background:linear-gradient(to top,${color},#fff);box-shadow:0 0 12px ${color}`;
    $('fxLayer').appendChild(div);
    setTimeout(() => div.remove(), 360);
  }

  function fxAoe(cells, color) {
    cells.forEach(({ r, c }) => {
      const box = cellRect(r, c);
      if (!box) return;
      const div = document.createElement('div');
      div.className = 'fx-aoe';
      div.style.cssText = `left:${box.l}px;top:${box.t}px;width:${box.w}px;height:${box.h}px;color:${color};background:${color}33;box-shadow:inset 0 0 10px ${color}`;
      $('fxLayer').appendChild(div);
      setTimeout(() => div.remove(), 440);
    });
  }

  function fxFloat(r, c, txt, color = '#fde047') {
    const box = cellRect(r, c);
    if (!box) return;
    const div = document.createElement('div');
    div.className = 'fx-float';
    div.style.cssText = `left:${box.x}px;top:${box.y}px;color:${color}`;
    div.textContent = txt;
    $('fxLayer').appendChild(div);
    setTimeout(() => div.remove(), 660);
  }

  function getDiamondCells(r0, c0, alpha) {
    const out = [];
    for (let r = 0; r < DEPLOY_ROW; r++) {
      for (let c = 0; c < COLS; c++) {
        if (alpha >= 4 || Math.abs(r - r0) + Math.abs(c - c0) <= alpha) out.push({ r, c });
      }
    }
    return out;
  }

  function getSquareCells(r0, c0, sqR) {
    const out = [];
    for (let r = 0; r < DEPLOY_ROW; r++) {
      for (let c = 0; c < COLS; c++) {
        if (sqR >= 9 || Math.max(Math.abs(r - r0), Math.abs(c - c0)) <= sqR) out.push({ r, c });
      }
    }
    return out;
  }

  function spawnEnemies() {
    const count = Math.min(4, 1 + Math.floor((state.wave + 1) / 2));
    const cols = [0, 1, 2, 3, 4].sort(() => Math.random() - 0.5).slice(0, count);
    const baseHp = 42 + state.wave * 22;
    cols.forEach(c => {
      if (!state.board[0][c].enemy) state.board[0][c].enemy = { hp: baseHp, maxHp: baseHp, poison: 0, frozen: 0, fresh: true };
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
    const brk = info.breakthrough ? `<b style="color:#fbbf24">★ĐỘT PHÁ T4</b> ` : '';
    const syn = info.branch ? `<b style="color:#fde047">[${info.branch.name}]</b> ` : '';
    $('stackTxt').innerHTML = `${brk}${syn}${info.rangeLabel} | 💥${info.dmg}×${info.shots * info.repeat}`;
    if (state.sel && state.sel.r === r && state.sel.c === c) scrap.style.display = 'inline-block';
  }

  function render(popPos = null) {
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
        if (info?.breakthrough) cls += ' tier4-cell';
        if (popPos && popPos.r === r && popPos.c === c) cls += ' pop-in';
        div.className = cls;

        if (cell.enemy) {
          const e = cell.enemy;
          const eCls = `enemy ${e.frozen ? 'frozen' : ''} ${e.hit ? 'hit-shake' : ''} ${e.fresh ? 'slide-in' : ''}`;
          e.hit = false; e.fresh = false;
          div.innerHTML = `<div class="${eCls}">
            <div style="font-size:13px">${e.frozen ? '🧊' : '👾'}</div>
            <div class="e-hp">${e.hp}</div>
            ${e.poison ? `<div class="e-psn">🧪${e.poison}</div>` : ''}
          </div>`;
        } else if (cell.stack.length) {
          const top = cell.stack[cell.stack.length - 1];
          const maxCls = cell.stack.length >= MAX_STACK ? 'max' : '';
          div.innerHTML = `<div class="r-bar" style="background:${top.rarity.color}"></div>
            <span class="stk-cnt ${maxCls}">×${cell.stack.length}</span>
            <div class="c-ico">${top.icon}</div>
            <div class="c-nm" style="color:${top.rarity.color}">${top.name}</div>
            ${info.branch ? `<div class="syn-dot">${info.branch.name}</div>` : (info.breakthrough ? `<div class="syn-dot">★TẦNG 4</div>` : '')}`;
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
      log(r === DEPLOY_ROW ? `🚀 Đã nạp đạn lên Hàng Đặt (Cột ${c + 1})!` : `📦 Đã chuyển chồng chip tới H${r + 1}-C${c + 1}`);
    } else if (src.stack.length + target.stack.length <= MAX_STACK) {
      target.stack.push(...src.stack);
      src.stack = [];
      const info = window.evalChipStack(target.stack);
      if (info.breakthrough) {
        log(`🔥 ĐỘT PHÁ TẦNG 4: Xóa bỏ giảm sát thương & mở tối đa phạm vi!`);
        fxFloat(r, c, '★ ĐỘT PHÁ T4!', '#fbbf24');
      } else {
        log(info.branch ? `🌟 HỢP THÀNH: ${info.branch.name}!` : `🔗 Đã ghép tầng ${target.stack.length}/4 (${info.rangeLabel})`);
      }
    } else {
      const tmp = target.stack;
      target.stack = src.stack;
      src.stack = tmp;
      log('🔄 Đã hoán đổi vị trí 2 chồng chip!');
    }
    state.sel = null;
    updateInspector(r, c);
    render({ r, c });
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
    render(slot);
  }

  function dealToCell(r, c, info, isMain, stateRef) {
    const e = state.board[r]?.[c]?.enemy;
    if (!e) return;
    let total = info.dmg + (info.pctHp > 0 ? Math.round(e.maxHp * info.pctHp) : 0);
    if (info.iceBonus && e.frozen) total = Math.round(total * 1.5);
    if (info.detonatePoison && e.poison > 0) total += e.poison * 2;
    e.hp -= total;
    e.hit = true;
    if (info.poison > 0) e.poison += info.poison;
    if (info.freeze) e.frozen = 1;
    fxFloat(r, c, `-${total}`, isMain ? '#fff' : info.fxColor);

    if (e.hp <= 0) {
      state.board[r][c].enemy = null;
      if (info.recycle > 0 && stateRef.recycled < info.recycle) {
        stateRef.recycled++;
        state.ap += 1;
        fxFloat(r, c, '+1⚡', '#34d399');
      }
    } else if (info.knockback > 0) {
      let nr = r;
      for (let step = 0; step < info.knockback; step++) {
        if (nr - 1 >= 0 && !state.board[nr - 1][c].enemy) {
          state.board[nr - 1][c].enemy = e;
          state.board[nr][c].enemy = null;
          nr--;
        } else break;
      }
    }
  }

  function fireSingleVolley(c0, info, stateRef) {
    const cols = info.sideCols ? [c0 - 1, c0, c0 + 1].filter(x => x >= 0 && x < COLS) : [c0];
    cols.forEach(col => {
      const targets = [];
      for (let r = DEPLOY_ROW - 1; r >= 0; r--) {
        if (state.board[r][col].enemy) {
          targets.push({ r, c: col });
          if (targets.length >= info.pierceCount) break;
        }
      }
      if (!targets.length) {
        fxBeam(c0, 0, col, info.fxColor);
        return;
      }
      targets.forEach((pt, idx) => {
        fxBeam(c0, pt.r, pt.c, info.fxColor);
        const aoeMap = new Map();
        aoeMap.set(`${pt.r},${pt.c}`, pt);
        if (info.diamondAlpha > 0) getDiamondCells(pt.r, pt.c, info.diamondAlpha).forEach(x => aoeMap.set(`${x.r},${x.c}`, x));
        if (info.squareRadius >= 0) getSquareCells(pt.r, pt.c, info.squareRadius).forEach(x => aoeMap.set(`${x.r},${x.c}`, x));

        const area = Array.from(aoeMap.values());
        if (area.length > 1) fxAoe(area, info.fxColor);
        area.forEach(cellPt => {
          const isMain = idx === 0 && cellPt.r === pt.r && cellPt.c === pt.c;
          dealToCell(cellPt.r, cellPt.c, info, isMain, stateRef);
        });
      });
    });

    if (info.pullCenter) {
      for (let r = 0; r < DEPLOY_ROW; r++) {
        for (let c = 0; c < COLS; c++) {
          const e = state.board[r][c].enemy;
          if (!e) continue;
          const nr = r + Math.sign(2 - r), nc = c + Math.sign(2 - c);
          if ((nr !== r || nc !== c) && !state.board[nr][nc].enemy) {
            state.board[nr][nc].enemy = e;
            state.board[r][c].enemy = null;
          }
        }
      }
    }
  }

  async function endTurn() {
    if (state.busy || state.over) return;
    state.busy = true; state.sel = null; $('scrapBtn').style.display = 'none'; render();

    let launched = 0;
    for (let c = 0; c < COLS; c++) {
      const cell = state.board[DEPLOY_ROW][c];
      if (!cell.stack.length) continue;
      launched++;
      const info = window.evalChipStack(cell.stack);
      const totalVolleys = info.shots * info.repeat;
      const stateRef = { recycled: 0 };

      for (let v = 0; v < totalVolleys; v++) {
        fireSingleVolley(c, info, stateRef);
        render();
        await sleep(totalVolleys > 1 ? 115 : 190);
      }
      cell.stack = [];
      render();
    }

    for (let r = DEPLOY_ROW - 1; r >= 0; r--) {
      for (let c = 0; c < COLS; c++) {
        const e = state.board[r][c].enemy;
        if (!e) continue;
        if (e.poison > 0) {
          e.hp -= e.poison; e.hit = true;
          fxFloat(r, c, `🧪-${e.poison}`, '#4ade80');
          if (e.hp <= 0) { state.board[r][c].enemy = null; continue; }
        }
        if (e.frozen > 0) { e.frozen = 0; continue; }

        const nr = r + 1;
        if (nr >= DEPLOY_ROW) {
          const dmg = 20;
          state.hp = Math.max(0, state.hp - dmg);
          state.board[r][c].enemy = null;
          fxFloat(DEPLOY_ROW, c, `-${dmg}❤️`, '#f43f5e');
          log(`💥 Quái lọt qua tuyến cuối (-${dmg} ❤️)!`);
        } else if (!state.board[nr][c].enemy) {
          e.fresh = true;
          state.board[nr][c].enemy = e;
          state.board[r][c].enemy = null;
        }
      }
    }
    render();
    await sleep(160);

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
    log(launched ? `🚀 Đã phóng ${launched} chồng chip! Đợt ${state.wave}: +${state.apPerWave}⚡` : `🌊 Đợt ${state.wave}: +${state.apPerWave}⚡ năng lượng!`);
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
