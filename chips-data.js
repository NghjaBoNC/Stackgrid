window.CHIP_POOL = [
  { id: 'pulse', name: 'Đạn Xung', icon: '🔹', role: 'ATK', cost: 1, dmg: 25, desc: 'Bắn thẳng cột 25 ST' },
  { id: 'pierce', name: 'Tia Xuyên', icon: '⚡', role: 'ATK', cost: 1, dmg: 18, pierce: true, desc: 'Xuyên toàn bộ quái trên cột' },
  { id: 'spread', name: 'Pháo Chùm', icon: '🔱', role: 'ATK', cost: 2, dmg: 20, spread: true, desc: 'Bắn lan 3 cột (trái-giữa-phải)' },
  { id: 'amp', name: 'Khuếch Đại', icon: '🔺', role: 'MOD', cost: 1, mult: 1.6, desc: 'Nhân ×1.6 ST cho chip trong chồng' },
  { id: 'echo', name: 'Mạch Lặp', icon: '🔁', role: 'MOD', cost: 2, repeat: 1, desc: 'Kích hoạt bắn thêm +1 lần' },
  { id: 'acid', name: 'Lõi Axit', icon: '🧪', role: 'PAS', cost: 1, dmg: 10, poison: 12, desc: '+10 ST & gắn 12 Độc/lượt' },
  { id: 'frost', name: 'Lõi Băng', icon: '❄️', role: 'PAS', cost: 1, dmg: 12, freeze: true, desc: '+12 ST & đóng băng 1 lượt' },
  { id: 'aegis', name: 'Tụ Khiên', icon: '🛡️', role: 'PAS', cost: 1, shield: 14, desc: 'Nội tại: +14 Giáp Thành mỗi lượt' }
];

window.SYNTHESIS_BRANCHES = [
  { id: 'railgun', name: '⚡ SIÊU PHÁO RAILGUN', req: ['pulse', 'amp', 'echo'], bonusMult: 1.5, forcePierce: true, desc: 'Tiến hóa: Xuyên cả cột +50% tổng ST!' },
  { id: 'plague_storm', name: '☣️ BÃO AXIT DỊCH HẠCH', req: ['spread', 'acid'], bonusMult: 1.25, bonusPoison: 15, desc: 'Tiến hóa: Lan 3 cột + nổ thêm 15 Độc!' },
  { id: 'cryo_shatter', name: '🧊 PHÁ BĂNG CỘNG HƯỞNG', req: ['pierce', 'frost'], bonusMult: 1.4, desc: 'Tiến hóa: Đóng băng cả cột +40% ST!' }
];

window.evalChipStack = function(stack) {
  if (!stack || !stack.length) return null;
  const ids = stack.map(c => c.id);
  const branch = window.SYNTHESIS_BRANCHES.find(b => b.req.every(r => ids.includes(r))) || null;
  let baseDmg = 0, mult = 1, repeat = 1, poison = 0, shield = 0, pierce = false, spread = false, freeze = false;
  for (const c of stack) {
    baseDmg += c.dmg || 0;
    if (c.mult) mult *= c.mult;
    if (c.repeat) repeat += c.repeat;
    poison += c.poison || 0;
    shield += c.shield || 0;
    if (c.pierce) pierce = true;
    if (c.spread) spread = true;
    if (c.freeze) freeze = true;
  }
  if (branch) {
    mult *= branch.bonusMult || 1;
    poison += branch.bonusPoison || 0;
    if (branch.forcePierce) pierce = true;
  }
  return { stack, branch, dmg: Math.round(baseDmg * mult), repeat, poison, shield, pierce, spread, freeze };
};
