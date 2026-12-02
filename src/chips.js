export const CHIP_TYPES = [
  {
    id: 'pulse',
    name: 'Xung Kích',
    icon: '🔹',
    color: '#38bdf8',
    role: 'DPS',
    baseDmg: 28,
    dmgPerLv: 16,
    baseCd: 0.72,
    range: 2.6,
    desc: 'Bắn đạn tốc độ cao. Mỗi tầng chồng thêm +1 nòng bắn.'
  },
  {
    id: 'frost',
    name: 'Băng Giá',
    icon: '❄️',
    color: '#67e8f9',
    role: 'CC',
    baseDmg: 14,
    dmgPerLv: 8,
    baseCd: 0.95,
    range: 2.5,
    slowBase: 0.25,
    desc: 'Làm chậm quái trên đường chữ E. Chồng tầng tăng độ làm chậm.'
  },
  {
    id: 'atom',
    name: 'Hạt Nhân',
    icon: '⚛️',
    color: '#c084fc',
    role: '%HP',
    baseDmg: 18,
    dmgPerLv: 10,
    pctHpBase: 0.045,
    baseCd: 1.05,
    range: 2.7,
    desc: 'Gây sát thương theo % máu hiện tại của mục tiêu. Chuyên trị Boss.'
  },
  {
    id: 'coregen',
    name: 'Máy Phát',
    icon: '⚡',
    color: '#facc15',
    role: 'SP',
    baseDmg: 10,
    dmgPerLv: 6,
    spBase: 6,
    baseCd: 1.4,
    range: 2.2,
    desc: 'Tạo thêm SP theo tầng chồng và kích tốc cho chip đứng cạnh.'
  }
];

export const CHIP_MAP = Object.fromEntries(CHIP_TYPES.map(c => [c.id, c]));
export const MAX_STACK = 7;
export const MAX_POWER_LV = 5;

export function getUpgradeCost(lv) {
  return [0, 100, 200, 400, 700, 0][lv] || 0;
}
