(() => {
  const ROWS = 10, COLS = 7, LANE_ROWS = 6, DEPLOY_ROW = 6, MAX_STACK = 4;

  // Xây đường đi Zíc-Zắc 42 ô trên lưới quái 7x6
  const PATH = [];
  const PATH_MAP = Array.from({ length: LANE_ROWS }, () => Array(COLS).fill(-1));
  for (let r = 0; r < LANE_ROWS; r++) {
    if (r % 2 === 0) {
      for (let c = 0; c < COLS; c++) { PATH_MAP[r][c] = PATH.length; PATH.push({ r, c }); }
    } else {
      for (let c = COLS - 1; c >= 0; c--) { PATH_MAP[r][c] = PATH.length; PATH.push({ r, c }); }
    }
  }

  const state = {
    wave: 1, hp: 100, ap: 6, apPerWave: 4,
    board: Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => ({ stack: [], enemy: null }))),
    sel: null, busy: false, over: false
  };

  const $ = id => document.getElementById(id);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const log = txt => { $('logBar').textContent = txt; };
  const isBenchCell = (r, c) => r > DEPLOY_ROW && c >= 1 && c <= 5;

  function cellRect(r, c) {
    const el = $('board').children[r * COLS + c];
    if (!el) return null;
    return { x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + el.offsetHeight / 2, l: el.offsetLeft, t: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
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
    for (let r = 0; r < LANE_ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (Math.abs(r - r0) + Math.abs(c - c0) <= alpha) out.push({ r, c });
      }
    }
    return out;
  }

  function getSquareCells(r0, c0, sqR) {
    const out = [];
    for (let r = 0; r < LANE_ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (sqR >= 9 || Math.max(Math.abs(r - r0), Math.abs(c - c0)) <= sqR) out.push({ r, c });
      }
    }
    return out;
  }

  function spawnEnemies() {
    const slots = [0];
    if (state.wave >= 3) slots.push(2);
    if (state.wave >= 7) slots.push(4);
    const baseHp = 45 + state.wave * 24;
    slots.forEach(idx => {
      const pt = PATH[idx];
      if (pt && !state.board[pt.r][pt.c].enemy) {
        state.board[pt.r][pt.c].enemy = { hp: baseHp, maxHp: baseHp, pathIdx: idx, fresh: true };
      }
    });
  }

  function getDirArrow(r, c) {
    const idx = PATH_MAP[r][c];
    if (idx === 0) return '🚩';
    if (idx === PATH.length - 1) return '💀';
    const nxt = PATH[idx + 1];
    if (nxt.r > r) return '↓';
    return nxt.c > c ? '→' : '←';
  }

  function updateInspector(r, c) {
    const scrap = $('scrapBtn');
    scrap.style.display = 'none';
    const cell = state.board[r][c];
    if (cell.enemy) {
      const rem = PATH.length - cell.enemy.pathIdx;
      $('stackTxt').innerHTML = `👾 <b>Quái</b>: ${cell.enemy.hp}/${cell.enemy.maxHp} HP • Còn <b>${rem} bước</b> tới đáy`;
      return;
    }
    const info = window.evalChipStack(cell.stack);
    if (!info) {
      $('stackTxt').textContent = r === DEPLOY_ROW
        ? `🚀 Hàng Đặt (Cột ${c + 1}) — bắn dọc cột, biến mất sau khi qua đợt!`
        : (isBenchCell(r, c) ? `⬜ Ô trống trong kho ghép 3×5.` : `🛣️ Đường Zíc-Zắc (${PATH.length - PATH_MAP[r][c]} bước tới đáy).`);
      return;
    }
    const brk = info.breakthrough ? `<b style="color:#fbbf24">★ĐỘT PHÁ T4</b> ` : '';
    const syn = info.branch ? `<b style="color:#fde047">[${info.branch.name}]</b> ` : '';
    $('stackTxt').innerHTML = `${brk}${syn}${info.rangeLabel} | 💥${info.dmg}`;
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
        if (r < LANE_ROWS) {
          cls += 'lane-row';
          if (r === 0 && c === 0) cls += ' spawn-cell';
          if (r === LANE_ROWS - 1 && c === 0) cls += ' exit-cell';
        } else if (r === DEPLOY_ROW) {
          cls += 'deploy-row';
        } else if (isBenchCell(r, c)) {
          cls += 'bench-row';
        } else {
          cls += 'dead-cell';
        }

        if (state.sel && state.sel.r === r && state.sel.c === c) cls += ' sel-cell';
        const info = window.evalChipStack(cell.stack);
        if (info?.breakthrough) cls += ' tier4-cell';
        if (popPos && popPos.r === r && popPos.c === c) cls += ' pop-in';
        div.className = cls;

        if (cell.enemy) {
          const e = cell.enemy;
          const eCls = `enemy ${e.hit ? 'hit-shake' : ''} ${e.fresh ? 'slide-in' : ''}`;
          e.hit = false; e.fresh = false;
          div.innerHTML = `<div class="${eCls}"><div style="font-size:12px">👾</div><div class="e-hp">${e.hp}</div></div>`;
        } else if (cell.stack.length) {
          const top = cell.stack[cell.stack.length - 1];
          const maxCls = cell.stack.length >= MAX_STACK ? 'max' : '';
          div.innerHTML = `<div class="r-bar" style="background:${top.rarity.color}"></div>
            <span class="stk-cnt ${maxCls}">×${cell.stack.length}</span>
            <div class="c-ico">${top.icon}</div>
            <div class="c-nm" style="color:${top.rarity.color}">${top.name}</div>
            ${info.branch ? `<div class="syn-dot">${info.branch.name}</div>` : (info.breakthrough ? `<div class="syn-dot">★TẦNG 4</div>` : '')}`;
        } else if (r < LANE_ROWS) {
          div.innerHTML = `<span class="path-arr">${getDirArrow(r, c)}</span>`;
        } else if (r === DEPLOY_ROW) {
          div.innerHTML = `<span style="font-size:7.5px;color:#0369a1">C${c + 1}</span>`;
        }

        if (r < DEPLOY_ROW || r === DEPLOY_ROW || isBenchCell(r, c)) {
          div.onclick = () => onCellTap(r, c);
        }
        bEl.appendChild(div);
      }
    }
  }

  function onCellTap(r, c) {
    if (state.busy || state.over) return;
    if (r < DEPLOY_ROW) { state.sel = null; updateInspector(r, c); render(); return; }
    if (r > DEPLOY_ROW && !isBenchCell(r, c)) return;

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
      log(r === DEPLOY_ROW ? `🚀 Đã nạp đạn lên Hàng Đặt (Cột ${c + 1})!` : `📦 Đã chuyển chồng chip trong kho`);
    } else if (src.stack.length + target.stack.length <= MAX_STACK) {
      target.stack.push(...src.stack);
      src.stack = [];
      const info = window.evalChipStack(target.stack);
      if (info.breakthrough) {
        log(`🔥 ĐỘT PHÁ TẦNG 4: Xóa bỏ giảm sát thương!`);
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
      for (let c = 1; c <= 5; c++) if (!state.board[r][c].stack.length) empties.push({ r, c });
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

  function dealToCell(r, c, dmg, color, info, killState) {
    const e = state.board[r]?.[c]?.enemy;
    if (!e) return;
    e.hp -= dmg;
    e.hit = true;
    fxFloat(r, c, `-${dmg}`, color);
    if (e.hp <= 0) {
      state.board[r][c].enemy = null;
      if (!killState.refunded && info.refundChance > 0 && Math.random() < info.refundChance) {
        killState.refunded = true;
        state.ap += info.refundAmount;
        fxFloat(r, c, `+${info.refundAmount}⚡`, '#4ade80');
      }
    }
  }

  function fireSingleVolley(c0, info, killState) {
    const srcBox = cellRect(DEPLOY_ROW, c0);
    if (info.hasAmp && srcBox) window.FXEngine.playAmpCharge(srcBox);

    const cols = info.sideCols ? [c0 - 1, c0, c0 + 1].filter(x => x >= 0 && x < COLS) : [c0];
    cols.forEach(col => {
      const targets = [];
      for (let r = LANE_ROWS - 1; r >= 0; r--) {
        if (state.board[r][col].enemy) {
          targets.push({ r, c: col });
          if (targets.length >= info.pierceCount) break;
        }
      }
      const topBox = cellRect(0, col);
      if (!targets.length) {
        if (srcBox && topBox) {
          if (info.fxType === 'PIERCE') window.FXEngine.playPierceLaser(srcBox, topBox, [], 0);
          else window.FXEngine.playPulseShot(srcBox, topBox);
        }
        return;
      }

      if (info.fxType === 'PIERCE' && srcBox) {
        const lastPt = targets[targets.length - 1];
        const endBox = cellRect(info.pierceCount >= 99 ? 0 : lastPt.r, col);
        const hitBoxes = targets.map(pt => cellRect(pt.r, pt.c)).filter(Boolean);
        if (endBox) window.FXEngine.playPierceLaser(srcBox, endBox, hitBoxes, Math.round(info.pierceRamp * 3));
      }

      targets.forEach((pt, idx) => {
        const dstBox = cellRect(pt.r, pt.c);
        const pierceMult = 1 + idx * info.pierceRamp;
        const hitDmg = Math.round(info.dmg * pierceMult);

        const aoeMap = new Map();
        aoeMap.set(`${pt.r},${pt.c}`, pt);
        if (info.diamondAlpha > 0) getDiamondCells(pt.r, pt.c, info.diamondAlpha).forEach(x => aoeMap.set(`${x.r},${x.c}`, x));
        if (info.squareRadius >= 0) getSquareCells(pt.r, pt.c, info.squareRadius).forEach(x => aoeMap.set(`${x.r},${x.c}`, x));

        const area = Array.from(aoeMap.values());
        const areaBoxes = area.map(x => cellRect(x.r, x.c)).filter(Boolean);

        // Tính mảnh đuổi thêm cho Mưa Mảnh theo độ hiếm
        const homingTargets = [];
        const homingBoxes = [];
        if (info.fxType === 'SHRAPNEL' && info.extraShards > 0) {
          const livingInArea = area.filter(x => state.board[x.r]?.[x.c]?.enemy);
          if (livingInArea.length > 0) {
            for (let s = 0; s < info.extraShards; s++) {
              const pick = livingInArea[Math.floor(Math.random() * livingInArea.length)];
              homingTargets.push(pick);
              const b = cellRect(pick.r, pick.c);
              if (b) homingBoxes.push(b);
            }
          }
        }

        if (srcBox && dstBox) {
          if (info.fxType === 'THERMAL') {
            window.FXEngine.playThermalBomb(srcBox, dstBox, areaBoxes, Math.min(4, info.squareRadius + 1), info.aftershocks);
          } else if (info.fxType === 'SHRAPNEL') {
            window.FXEngine.playShrapnelBarrage(srcBox, dstBox, areaBoxes, homingBoxes);
          } else if (info.fxType === 'PULSE') {
            window.FXEngine.playPulseShot(srcBox, dstBox);
          }
        }

        // Sát thương chính + Dư chấn Pháo Nhiệt (nếu có)
        const waves = info.fxType === 'THERMAL' ? info.aftershocks : 1;
        for (let w = 0; w < waves; w++) {
          const waveDmg = Math.max(1, Math.round(hitDmg * Math.pow(0.65, w)));
          area.forEach(cellPt => {
            const isMain = w === 0 && idx === 0 && cellPt.r === pt.r && cellPt.c === pt.c;
            dealToCell(cellPt.r, cellPt.c, waveDmg, isMain ? '#fff' : info.fxColor, info, killState);
          });
        }

        // Sát thương mảnh đuổi thêm của Mưa Mảnh
        homingTargets.forEach(hpPt => {
          dealToCell(hpPt.r, hpPt.c, Math.round(hitDmg * 0.7), '#fde047', info, killState);
        });
      });
    });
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
      const killState = { refunded: false };
      const delay = info.shots >= 10 ? 45 : (info.shots > 1 ? 95 : 220);

      for (let v = 0; v < info.shots; v++) {
        fireSingleVolley(c, info, killState);
        render();
        await sleep(delay);
      }
      cell.stack = [];
      render();
    }

    // Quái hành quân theo đường Zíc-Zắc từ cuối đường ngược lên đầu đường
    const enemies = [];
    for (let r = 0; r < LANE_ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (state.board[r][c].enemy) enemies.push({ r, c, e: state.board[r][c].enemy });
      }
    }
    enemies.sort((a, b) => b.e.pathIdx - a.e.pathIdx);

    for (const item of enemies) {
      const { r, c, e } = item;
      const nextIdx = e.pathIdx + 1;
      if (nextIdx >= PATH.length) {
        const dmg = 20;
        state.hp = Math.max(0, state.hp - dmg);
        state.board[r][c].enemy = null;
        fxFloat(r, c, `-${dmg}❤️`, '#f43f5e');
        log(`💥 Quái thoát khỏi mê cung Zíc-Zắc (-${dmg} ❤️)!`);
      } else {
        const nxt = PATH[nextIdx];
        if (!state.board[nxt.r][nxt.c].enemy) {
          e.pathIdx = nextIdx;
          e.fresh = true;
          state.board[nxt.r][nxt.c].enemy = e;
          state.board[r][c].enemy = null;
        }
      }
    }
    render();
    await sleep(150);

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
