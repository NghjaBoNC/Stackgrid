window.RARITIES = [
  { id: 'COMMON',    level: 1, name: 'Thường',      color: '#94a3b8', weight: 42, mult: 1.0 },
  { id: 'UNCOMMON',  level: 2, name: 'Ít Gặp',      color: '#22c55e', weight: 28, mult: 1.2 },
  { id: 'RARE',      level: 3, name: 'Hiếm',        color: '#38bdf8', weight: 16, mult: 1.45 },
  { id: 'EPIC',      level: 4, name: 'Sử Thi',      color: '#c084fc', weight: 9,  mult: 1.8 },
  { id: 'LEGENDARY', level: 5, name: 'Huyền Thoại', color: '#fbbf24', weight: 4,  mult: 2.3 },
  { id: 'SPECIAL',   level: 6, name: 'Đặc Biệt',    color: '#f43f5e', weight: 1,  mult: 3.0 }
];

// GÓI 1 (5/75 THẺ) - NỘI TẠI TĂNG THEO 6 BẬC HIẾM (level 1 -> 6)
window.CHIP_POOL = [
  { id: 'pulse',    name: 'Đạn Xung',   icon: '🔹', minR: 0, maxR: 5, dmg: 22, shape: 'MULTI',   fxType: 'PULSE',   color: '#38bdf8' },
  { id: 'thermal',  name: 'Pháo Nhiệt', icon: '🔥', minR: 0, maxR: 5, dmg: 24, shape: 'SQUARE',  fxType: 'THERMAL', color: '#fb923c' },
  { id: 'amp',      name: 'Khuếch Đại', icon: '🔺', minR: 0, maxR: 5, dmg: 8,  shape: 'MOD',     fxType: 'AMP',     mult: 1.45, color: '#facc15' },
  { id: 'pierce',   name: 'Tia Xuyên',  icon: '⚡', minR: 1, maxR: 5, dmg: 22, shape: 'PIERCE',  fxType: 'PIERCE',  color: '#c084fc' },
  { id: 'shrapnel', name: 'Mưa Mảnh',   icon: '☄️', minR: 1, maxR: 5, dmg: 32, shape: 'DIAMOND', fxType: 'SHRAPNEL',color: '#f43f5e' }
];

window.SYNTHESIS_BRANCHES = [
  { id: 'railgun',  name: '⚡ RAILGUN',    req: ['pulse', 'pierce'],    bonusMult: 1.4,  forcePierce: true },
  { id: 'hellfire', name: '💥 BÃO NHIỆT',  req: ['thermal', 'shrapnel'],bonusMult: 1.35 },
  { id: 'overlord', name: '👑 QUÁ TẢI',    req: ['amp', 'thermal'],     bonusMult: 1.3 }
];

const TIER_SCALE = [0, 1.0, 0.75, 0.55, 1.0];
const AMP_REFUND_CHANCE = [0, 0.15, 0.30, 0.50, 0.75, 1.0, 1.0];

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
    mult: base.mult ? +(1 + (base.mult - 1) * (0.85 + rIdx * 0.14)).toFixed(2) : 0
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

  let rawDmg = 0, mult = 1, baseShots = 1, bonusShots = 0;
  let pierceCount = 1, sideCols = false, pierceRamp = 0;
  let diamondAlpha = 0, extraShards = 0;
  let squareRadius = -1, aftershocks = 1;
  let hasAmp = false, refundChance = 0, refundAmount = 1;
  let fxType = 'PULSE', fxColor = '#38bdf8';

  for (const c of stack) {
    const cnt = counts[c.id];
    const rLvl = c.rarity.level;
    const scale = TIER_SCALE[Math.min(4, cnt)];
    rawDmg += (c.dmg || 0) * scale;

    if (c.mult) {
      mult *= c.mult;
      hasAmp = true;
      refundChance = Math.min(1, refundChance + AMP_REFUND_CHANCE[rLvl]);
      if (rLvl >= 6) refundAmount = Math.max(refundAmount, 2);
    }

    if (c.shape === 'MULTI') {
      baseShots = Math.max(baseShots, [1, 2, 4, 8, 16][Math.min(4, cnt)]);
      bonusShots += rLvl; // Common +1, Uncommon +2, ..., Special +6
    } else if (c.shape === 'SQUARE') {
      const sqMap = [-1, 1, 2, 9, 9];
      squareRadius = Math.max(squareRadius, sqMap[Math.min(4, cnt)]);
      aftershocks = Math.max(aftershocks, rLvl); // 1 -> 6 nhịp dư chấn
      fxType = 'THERMAL'; fxColor = c.color;
    } else if (c.shape === 'DIAMOND') {
      const diaMap = [0, 1, 2, 3, 3];
      diamondAlpha = Math.max(diamondAlpha, diaMap[Math.min(4, cnt)]);
      extraShards += rLvl; // +1 -> +6 mảnh đuổi trúng đích
      if (fxType !== 'THERMAL') { fxType = 'SHRAPNEL'; fxColor = c.color; }
    } else if (c.shape === 'PIERCE') {
      pierceCount = Math.max(pierceCount, [1, 2, 4, 6, 99][Math.min(4, cnt)]);
      pierceRamp = Math.max(pierceRamp, 0.15 * rLvl); // +15% -> +90% ST mỗi mục tiêu xuyên qua
      if (cnt >= 4) sideCols = true;
      if (fxType === 'PULSE') { fxType = 'PIERCE'; fxColor = c.color; }
    }
  }

  if (branch) {
    mult *= branch.bonusMult || 1;
    if (branch.forcePierce) pierceCount = 99;
  }

  const shots = baseShots + bonusShots;
  const shapes = [];
  if (squareRadius >= 0) shapes.push(`${squareRadius >= 9 ? '🟦7×6' : `🟦${squareRadius * 2 + 1}×${squareRadius * 2 + 1}`}${aftershocks > 1 ? `(${aftershocks}nhịp)` : ''}`);
  if (diamondAlpha > 0) shapes.push(`💠${diamondAlpha}ô+${extraShards}mảnh`);
  if (shots > 1) shapes.push(`🔹${shots}phát`);
  if (pierceCount > 1) shapes.push(`⚡Xuyên+${Math.round(pierceRamp * 100)}%`);
  if (refundChance > 0) shapes.push(`🔺${Math.round(refundChance * 100)}%⚡`);
  if (!shapes.length) shapes.push('🎯Đơn thể');

  return {
    stack, branch, breakthrough, maxSame, hasAmp, fxType, fxColor,
    dmg: Math.max(1, Math.round(rawDmg * mult)),
    shots, pierceCount, sideCols, pierceRamp,
    diamondAlpha, extraShards, squareRadius, aftershocks,
    refundChance, refundAmount,
    rangeLabel: shapes.join(' ')
  };
};
