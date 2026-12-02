window.RARITIES = [
  { id: 'COMMON',    name: 'Thường',      color: '#94a3b8', weight: 45, mult: 1.0 },
  { id: 'RARE',      name: 'Hiếm',        color: '#38bdf8', weight: 30, mult: 1.35 },
  { id: 'EPIC',      name: 'Sử Thi',      color: '#c084fc', weight: 15, mult: 1.8 },
  { id: 'LEGENDARY', name: 'Huyền Thoại', color: '#fbbf24', weight: 7,  mult: 2.4 },
  { id: 'SPECIAL',   name: 'Đặc Biệt',    color: '#f43f5e', weight: 3,  mult: 3.2 }
];

// GÓI 1 (5/75 THẺ) - ĐÃ CÂN BẰNG v0.6
window.CHIP_POOL = [
  { id: 'pulse',    name: 'Đạn Xung',   icon: '🔹', minR: 0, maxR: 4, dmg: 24, shape: 'MULTI',   fxType: 'PULSE',   color: '#38bdf8' },
  { id: 'thermal',  name: 'Pháo Nhiệt', icon: '🔥', minR: 0, maxR: 4, dmg: 25, shape: 'SQUARE',  fxType: 'THERMAL', color: '#fb923c' },
  { id: 'amp',      name: 'Khuếch Đại', icon: '🔺', minR: 0, maxR: 4, dmg: 8,  shape: 'MOD',     fxType: 'AMP',     mult: 1.55, color: '#facc15' },
  { id: 'pierce',   name: 'Tia Xuyên',  icon: '⚡', minR: 1, maxR: 4, dmg: 22, shape: 'PIERCE',  fxType: 'PIERCE',  color: '#c084fc' },
  { id: 'shrapnel', name: 'Mưa Mảnh',   icon: '☄️', minR: 1, maxR: 4, dmg: 34, shape: 'DIAMOND', fxType: 'SHRAPNEL',color: '#f43f5e' }
];

window.SYNTHESIS_BRANCHES = [
  { id: 'railgun',  name: '⚡ RAILGUN',    req: ['pulse', 'pierce'],    bonusMult: 1.4,  forcePierce: true },
  { id: 'hellfire', name: '💥 BÃO NHIỆT',  req: ['thermal', 'shrapnel'],bonusMult: 1.35 },
  { id: 'overlord', name: '👑 QUÁ TẢI',    req: ['amp', 'thermal'],     bonusMult: 1.3 }
];

const TIER_SCALE = [0, 1.0, 0.75, 0.55, 1.0];

window.rollRandomChip = function() {
  const totalW = window.RARITIES.reduce((s, r) => s + r.weight, 0);
  let roll = Math.random() * totalW, rIdx = 0;
  for (let i = 0; i < window.RARITIES.length; i++) {
    roll -= window.RARITIES[i].weight;
    if (roll <= 0) { rIdx = i; break; }
  }
  const rar = window.RARITIES[rIdx];
  const valid = window.CHIP_POOL.filter(c => rIdx >= c.minR && rIdx <= c.maxR);
  const base = valid[Math.floor(Math.random() * valid.length)];
  return {
    ...base,
    rIdx, rarity: rar,
    dmg: base.dmg ? Math.round(base.dmg * rar.mult) : 0,
    mult: base.mult ? +(1 + (base.mult - 1) * (0.85 + rIdx * 0.15)).toFixed(2) : 0
  };
};

window.evalChipStack = function(stack) {
  if (!stack || !stack.length) return null;
  const counts = {};
  stack.forEach(c => { counts[c.id] = (counts[c.id] || 0) + 1; });
  const maxSame = Math.max(...Object.values(counts));
  const breakthrough = maxSame >= 4;

  const ids = Object.keys(counts);
  const branch = window.SYNTHESIS_BRANCHES.find(b => b.req.every(r => ids.includes(r))) || null;

  let rawDmg = 0, mult = 1, shots = 1, pierceCount = 1, sideCols = false;
  let diamondAlpha = 0, squareRadius = -1, hasAmp = false;
  let fxType = 'PULSE', fxColor = '#38bdf8';

  for (const c of stack) {
    const cnt = counts[c.id];
    const scale = TIER_SCALE[Math.min(4, cnt)];
    rawDmg += (c.dmg || 0) * scale;
    if (c.mult) { mult *= c.mult; hasAmp = true; }

    if (c.shape === 'SQUARE') {
      // Pháo Nhiệt: T1=3x3 (r=1), T2=5x5 (r=2), T3=5x6 (r=9), T4=5x6 (r=9)
      const sqMap = [-1, 1, 2, 9, 9];
      squareRadius = Math.max(squareRadius, sqMap[Math.min(4, cnt)]);
      fxType = 'THERMAL'; fxColor = c.color;
    } else if (c.shape === 'DIAMOND') {
      // Mưa Mảnh: T1=1 ô (+), T2=2 ô (Thoi), T3=3 ô (Thoi), T4=3 ô (Thoi - không toàn sân)
      const diaMap = [0, 1, 2, 3, 3];
      diamondAlpha = Math.max(diamondAlpha, diaMap[Math.min(4, cnt)]);
      if (fxType !== 'THERMAL') { fxType = 'SHRAPNEL'; fxColor = c.color; }
    } else if (c.shape === 'PIERCE') {
      pierceCount = Math.max(pierceCount, [1, 2, 4, 6, 99][Math.min(4, cnt)]);
      if (cnt >= 4) sideCols = true;
      if (fxType === 'PULSE') { fxType = 'PIERCE'; fxColor = c.color; }
    } else if (c.shape === 'MULTI') {
      // Đạn Xung: T1=2, T2=4, T3=8, T4=16 phát
      shots = Math.max(shots, [1, 2, 4, 8, 16][Math.min(4, cnt)]);
    }
  }

  if (branch) {
    mult *= branch.bonusMult || 1;
    if (branch.forcePierce) pierceCount = 99;
  }

  const shapes = [];
  if (squareRadius >= 0) shapes.push(squareRadius >= 9 ? '🟦5×6 (Toàn sân)' : `🟦${squareRadius * 2 + 1}×${squareRadius * 2 + 1}`);
  if (diamondAlpha > 0) shapes.push(`💠${diamondAlpha} ô (Thoi)`);
  if (shots > 1) shapes.push(`🔹${shots} phát`);
  if (pierceCount > 1) shapes.push(pierceCount >= 99 ? '⚡Xuyên cột' : `⚡Xuyên ${pierceCount}`);
  if (!shapes.length) shapes.push('🎯Đơn thể');

  return {
    stack, branch, breakthrough, maxSame, hasAmp, fxType, fxColor,
    dmg: Math.max(1, Math.round(rawDmg * mult)),
    shots, pierceCount, sideCols, diamondAlpha, squareRadius,
    rangeLabel: shapes.join(' + ')
  };
};
