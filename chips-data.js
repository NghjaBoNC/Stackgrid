window.RARITIES = [
  { id: 'COMMON',    name: 'Thường',      color: '#94a3b8', weight: 45, mult: 1.0 },
  { id: 'RARE',      name: 'Hiếm',        color: '#38bdf8', weight: 30, mult: 1.35 },
  { id: 'EPIC',      name: 'Sử Thi',      color: '#c084fc', weight: 15, mult: 1.8 },
  { id: 'LEGENDARY', name: 'Huyền Thoại', color: '#fbbf24', weight: 7,  mult: 2.4 },
  { id: 'SPECIAL',   name: 'Đặc Biệt',    color: '#f43f5e', weight: 3,  mult: 3.2 }
];

window.CHIP_POOL = [
  { id: 'pulse',  name: 'Đạn Xung',    icon: '🔹', minR: 0, maxR: 4, dmg: 26, desc: 'Bắn thẳng cột' },
  { id: 'ember',  name: 'Đạn Nổ',      icon: '🔥', minR: 0, maxR: 4, dmg: 18, splash: true, desc: 'Nổ lan 2 ô ngang mục tiêu' },
  { id: 'amp',    name: 'Khuếch Đại',  icon: '🔺', minR: 0, maxR: 4, mult: 1.5, desc: 'Nhân sát thương cả chồng' },
  { id: 'pierce', name: 'Tia Xuyên',   icon: '⚡', minR: 1, maxR: 4, dmg: 20, pierce: true, desc: 'Xuyên cả cột (Hiếm+)' },
  { id: 'acid',   name: 'Lõi Axit',    icon: '🧪', minR: 1, maxR: 4, dmg: 12, poison: 14, desc: 'Gắn Độc mỗi đợt (Hiếm+)' },
  { id: 'frost',  name: 'Lõi Băng',    icon: '❄️', minR: 1, maxR: 4, dmg: 14, freeze: true, desc: 'Đóng băng 1 đợt (Hiếm+)' },
  { id: 'spread', name: 'Pháo Chùm',   icon: '🔱', minR: 2, maxR: 4, dmg: 22, spread: true, desc: 'Bắn lan 3 cột (Sử Thi+)' },
  { id: 'echo',   name: 'Mạch Lặp',    icon: '🔁', minR: 2, maxR: 4, repeat: 1, desc: 'Kích hoạt +1 lần (Sử Thi+)' },
  { id: 'void',   name: 'Lõi Hư Không',icon: '🌀', minR: 3, maxR: 4, dmg: 20, pctHp: 0.15, desc: '+15% máu tối đa quái (Huyền Thoại+)' }
];

window.SYNTHESIS_BRANCHES = [
  { id: 'railgun',  name: '⚡ RAILGUN',   req: ['pulse', 'amp', 'echo'], bonusMult: 1.5, forcePierce: true },
  { id: 'hellfire', name: '💥 HỎA NGỤC',  req: ['ember', 'amp'],         bonusMult: 1.35, forceSplash: true },
  { id: 'plague',   name: '☣️ BÃO ĐỘC',   req: ['spread', 'acid'],       bonusMult: 1.25, bonusPoison: 18 },
  { id: 'cryo',     name: '🧊 PHÁ BĂNG',  req: ['pierce', 'frost'],      bonusMult: 1.4 },
  { id: 'collapse', name: '🌌 SỤP ĐỔ',    req: ['void', 'amp'],          bonusMult: 1.35, forcePierce: true }
];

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
  const ids = stack.map(c => c.id);
  const branch = window.SYNTHESIS_BRANCHES.find(b => b.req.every(r => ids.includes(r))) || null;
  let baseDmg = 0, mult = 1, repeat = 1, poison = 0, pctHp = 0;
  let pierce = false, spread = false, freeze = false, splash = false;

  for (const c of stack) {
    baseDmg += c.dmg || 0;
    if (c.mult) mult *= c.mult;
    if (c.repeat) repeat += c.repeat;
    poison += c.poison || 0;
    pctHp += c.pctHp || 0;
    if (c.pierce) pierce = true;
    if (c.spread) spread = true;
    if (c.freeze) freeze = true;
    if (c.splash) splash = true;
  }
  if (branch) {
    mult *= branch.bonusMult || 1;
    poison += branch.bonusPoison || 0;
    if (branch.forcePierce) pierce = true;
    if (branch.forceSplash) splash = true;
  }
  return { stack, branch, dmg: Math.round(baseDmg * mult), repeat, poison, pctHp, pierce, spread, freeze, splash };
};
