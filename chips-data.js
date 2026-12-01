window.RARITIES = [
  { id: 'COMMON',    name: 'Thường',      color: '#94a3b8', weight: 45, mult: 1.0 },
  { id: 'RARE',      name: 'Hiếm',        color: '#38bdf8', weight: 30, mult: 1.35 },
  { id: 'EPIC',      name: 'Sử Thi',      color: '#c084fc', weight: 15, mult: 1.8 },
  { id: 'LEGENDARY', name: 'Huyền Thoại', color: '#fbbf24', weight: 7,  mult: 2.4 },
  { id: 'SPECIAL',   name: 'Đặc Biệt',    color: '#f43f5e', weight: 3,  mult: 3.2 }
];

window.CHIP_POOL = [
  { id: 'ember',   name: 'Đạn Nổ',     icon: '🔥', minR: 0, maxR: 4, dmg: 24, shape: 'DIAMOND', color: '#fb923c' },
  { id: 'pulse',   name: 'Liên Thanh', icon: '🔹', minR: 0, maxR: 4, dmg: 22, shape: 'MULTI',   color: '#38bdf8' },
  { id: 'amp',     name: 'Khuếch Đại', icon: '🔺', minR: 0, maxR: 4, dmg: 6,  shape: 'MOD', mult: 1.55, color: '#facc15' },
  { id: 'acid',    name: 'Lõi Axit',   icon: '🧪', minR: 1, maxR: 4, dmg: 12, poison: 14, shape: 'DIAMOND', color: '#4ade80' },
  { id: 'frost',   name: 'Lõi Băng',   icon: '❄️', minR: 1, maxR: 4, dmg: 14, freeze: 1,  shape: 'SQUARE',  color: '#67e8f9' },
  { id: 'pierce',  name: 'Tia Xuyên',  icon: '⚡', minR: 1, maxR: 4, dmg: 22, shape: 'PIERCE',  color: '#c084fc' },
  { id: 'shock',   name: 'Xung Lực',   icon: '🧲', minR: 1, maxR: 4, dmg: 14, knockback: 1, shape: 'DIAMOND', color: '#f472b6' },
  { id: 'recycle', name: 'Tái Chế',    icon: '🔋', minR: 1, maxR: 4, dmg: 15, shape: 'MOD', recycle: 1, color: '#34d399' },
  { id: 'echo',    name: 'Mạch Lặp',   icon: '🔁', minR: 2, maxR: 4, dmg: 8,  shape: 'MOD', repeat: 1, color: '#e879f9' },
  { id: 'void',    name: 'Hư Không',   icon: '🌀', minR: 3, maxR: 4, dmg: 18, pctHp: 0.12, shape: 'SQUARE', color: '#f43f5e' }
];

window.SYNTHESIS_BRANCHES = [
  { id: 'railgun',  name: '⚡ RAILGUN',   req: ['pulse', 'pierce'], bonusMult: 1.4, forcePierce: true },
  { id: 'thermo',   name: '♨️ SỐC NHIỆT', req: ['ember', 'frost'],  bonusMult: 1.35, iceBonus: true },
  { id: 'virulent', name: '☣️ ĐỘC BẠO',   req: ['ember', 'acid'],   bonusMult: 1.3 },
  { id: 'singul',   name: '🌌 DỊ ĐIỂM',   req: ['void', 'shock'],   bonusMult: 1.4, pullCenter: true }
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
    poison: base.poison ? Math.round(base.poison * rar.mult) : 0,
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

  let rawDmg = 0, mult = 1, repeat = 1, poison = 0, pctHp = 0, knockback = 0, recycle = 0;
  let shots = 1, pierceCount = 1, sideCols = false;
  let diamondAlpha = 0, squareRadius = -1;
  let freeze = false, detonatePoison = false, iceBonus = false, pullCenter = false;
  let fxColor = stack[stack.length - 1].color || '#38bdf8';

  for (const c of stack) {
    const cnt = counts[c.id];
    const scale = TIER_SCALE[Math.min(4, cnt)];
    rawDmg += (c.dmg || 0) * scale;
    if (c.mult) mult *= c.mult;
    if (c.repeat) repeat += c.repeat;
    if (c.recycle) recycle += c.recycle;
    if (c.poison) poison += Math.round(c.poison * scale);
    if (c.pctHp) pctHp += c.pctHp * scale;
    if (c.freeze) freeze = true;
    if (c.knockback) knockback = Math.max(knockback, cnt >= 4 ? 6 : 1);

    if (c.shape === 'DIAMOND') {
      diamondAlpha = Math.max(diamondAlpha, cnt);
      fxColor = c.color;
      if (c.id === 'acid' && cnt >= 4) detonatePoison = true;
    } else if (c.shape === 'SQUARE') {
      const sqMap = [-1, 0, 1, 2, 9];
      squareRadius = Math.max(squareRadius, sqMap[Math.min(4, cnt)]);
      fxColor = c.color;
      if (c.id === 'frost' && cnt >= 4) iceBonus = true;
      if (c.id === 'void' && cnt >= 4) pullCenter = true;
    } else if (c.shape === 'MULTI') {
      shots = Math.max(shots, [1, 1, 2, 4, 6][Math.min(4, cnt)]);
      fxColor = c.color;
    } else if (c.shape === 'PIERCE') {
      pierceCount = Math.max(pierceCount, [1, 2, 4, 6, 99][Math.min(4, cnt)]);
      if (cnt >= 4) sideCols = true;
      fxColor = c.color;
    }
  }

  if (branch) {
    mult *= branch.bonusMult || 1;
    if (branch.forcePierce) pierceCount = 99;
    if (branch.iceBonus) iceBonus = true;
    if (branch.pullCenter) pullCenter = true;
  }

  const shapes = [];
  if (diamondAlpha > 0) shapes.push(diamondAlpha >= 4 ? '💠Toàn sân (4 ô)' : `💠${diamondAlpha} ô (Thoi)`);
  if (squareRadius >= 0) shapes.push(squareRadius >= 9 ? '🟦5×6 (Toàn sân)' : `🟦${squareRadius * 2 + 1}×${squareRadius * 2 + 1}`);
  if (shots > 1) shapes.push(`🔹${shots} phát`);
  if (pierceCount > 1) shapes.push(pierceCount >= 99 ? '⚡Xuyên cột' : `⚡Xuyên ${pierceCount}`);
  if (!shapes.length) shapes.push('🎯Đơn thể');

  return {
    stack, branch, breakthrough, maxSame, fxColor,
    dmg: Math.max(1, Math.round(rawDmg * mult)),
    repeat, shots, pierceCount, sideCols,
    diamondAlpha, squareRadius,
    poison, detonatePoison, freeze, iceBonus, pctHp, pullCenter, knockback, recycle,
    rangeLabel: shapes.join(' + ')
  };
};
