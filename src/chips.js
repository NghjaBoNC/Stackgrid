export const MAX_STACK = 10;
export const MAX_HAND = 15;
export const SPAWN_INTERVAL = 10.0;
export const BREAKPOINTS = [2, 4, 6, 8, 10];

export const CAT_COLORS = {
  ATK: '#f43f5e',
  SUP: '#facc15',
  CC: '#38bdf8',
  OMNI: '#c084fc'
};

export const CHIP_DEFS = [
  // 4 TẤN CÔNG (ATK)
  {
    id: 'pulse',
    name: 'Xung Kích',
    cat: 'ATK',
    icon: '🔹',
    color: '#38bdf8',
    weight: 22,
    baseDmg: 26,
    baseCd: 0.72,
    range: 2.5,
    bp: {
      2: 'Bắn 2 nòng song song (65% ST/viên)',
      4: 'Mỗi phát thứ 4 bắn Đạn Xuyên 3 mục tiêu',
      6: 'Bắn 3 nòng + đạn nảy sang 1 quái (50% ST)',
      8: 'Trúng 5 phát cùng mục tiêu kích Quá Nhiệt (+60% tốc)',
      10: 'Bão Đạn 4 nòng: Mọi đạn nảy 3 mục tiêu + xuyên 30% giáp'
    }
  },
  {
    id: 'laser',
    name: 'Laser',
    cat: 'ATK',
    icon: '🔺',
    color: '#fb7185',
    weight: 20,
    baseDmg: 15, // per tick (0.25s)
    baseCd: 1.0,
    range: 2.6,
    bp: {
      2: 'Tách thành 2 tia khóa 2 mục tiêu',
      4: 'Tăng 3 tia + Nung Chảy (+20% ST nhận vào sau 1s)',
      6: 'Tăng 4 tia + nổ lan nhẹ tại điểm chạm tia',
      8: 'Đạt trần 5 tia + tăng 50% thời gian chiếu, giảm 50% hồi chiêu',
      10: 'Ngũ Tia Quá Tải: Tốc độ tick ×2 + nổ lan khi hạ gục'
    }
  },
  {
    id: 'orbital',
    name: 'Quỹ Đạo',
    cat: 'ATK',
    icon: '🪐',
    color: '#fb923c',
    weight: 20,
    baseDmg: 34,
    baseCd: 0.4,
    range: 1.35,
    bp: {
      2: 'Mở rộng bán kính +0.45 ô, tăng 20% tốc xoay',
      4: 'Bi gắn Lửa Plasma đốt 18 ST/s trong 2s',
      6: 'Mỗi 3 vòng quay phóng Sóng Xung Kích diện rộng',
      8: 'Tách 2 vòng quỹ đạo (trong & ngoài) xoay ngược chiều',
      10: 'Thiên Hà Hủy Diệt: 10 bi xoay cực đại, đẩy lùi & +1 SP/chạm'
    }
  },
  {
    id: 'atom',
    name: 'Hạt Nhân',
    cat: 'ATK',
    icon: '☢️',
    color: '#a3e635',
    weight: 18,
    baseDmg: 16,
    pctHp: 0.04,
    baseCd: 1.05,
    range: 2.6,
    bp: {
      2: 'Nổ lan 0.85 ô + Phóng Xạ rút 1.5% máu hiện tại/s',
      4: 'Tăng giới hạn cộng dồn Phóng Xạ lên 5 tầng',
      6: 'Quái chết khi nhiễm độc nổ lây lan toàn bộ tầng độc',
      8: 'Sát thương % máu chuyển thành Sát Thương Chuẩn',
      10: 'Đủ 5 tầng kích nổ Dây Chuyền gây thêm 12% máu tối đa'
    }
  },

  // 3 HỖ TRỢ (SUP)
  {
    id: 'amp',
    name: 'Khuếch Đại',
    cat: 'SUP',
    icon: '⚔️',
    color: '#facc15',
    weight: 18,
    baseDmg: 0,
    baseCd: 1,
    range: 1.1,
    bp: {
      2: '+20% ATK cho đồng minh cùng ô & 4 ô vuông góc',
      4: '+40% ATK + gây thêm 15% ST lên Boss',
      6: '+65% ATK + mở rộng buff ra cả 8 ô xung quanh',
      8: '+95% ATK + mỗi 10s kích Cộng Hưởng (+30% ATK 3s)',
      10: 'Siêu Công Suất (+140% ATK): Chuyển 25% ST thành ST Chuẩn'
    }
  },
  {
    id: 'overdrive',
    name: 'Tăng Áp',
    cat: 'SUP',
    icon: '⚡',
    color: '#34d399',
    weight: 18,
    baseDmg: 0,
    baseCd: 1,
    range: 1.1,
    bp: {
      2: '+18% Tốc Đánh / Xoay / Tick cho đồng minh kề cạnh',
      4: '+35% Tốc Đánh + giảm 15% thời gian hồi chiêu',
      6: '+55% Tốc Đánh + 15% tỉ lệ Bắn Đôi mỗi đòn',
      8: '+80% Tốc Đánh + mỗi mạng hạ gục cộng +2% tốc (tối đa +30%)',
      10: 'Giới Hạn Vô Cực (+115% Tốc Đánh): Gỡ bỏ trần tốc đánh'
    }
  },
  {
    id: 'prism',
    name: 'Lăng Kính',
    cat: 'SUP',
    icon: '💎',
    color: '#f472b6',
    weight: 18,
    baseDmg: 0,
    baseCd: 1,
    range: 1.1,
    bp: {
      2: '+15% Tỉ lệ Crit & +30% Crit DMG cho đồng minh kề cạnh',
      4: '+28% Crit / +60% Crit DMG + đòn Crit giật sét lan 1 quái',
      6: '+42% Crit / +100% Crit DMG + Crit giảm 10% giáp 2s',
      8: '+58% Crit / +150% Crit DMG + vượt 100% Crit kích Siêu Crit (×2)',
      10: 'Thấu Kính Chân Lý (+75% Crit / +220% Crit DMG): Crit nổ lan & +1 SP'
    }
  },

  // 2 KHỐNG CHẾ (CC)
  {
    id: 'cryo',
    name: 'Hàn Băng',
    cat: 'CC',
    icon: '❄️',
    color: '#67e8f9',
    weight: 16,
    baseDmg: 12,
    baseCd: 1.0,
    range: 2.3,
    bp: {
      2: 'Sóng lạnh làm chậm 25% trong 2s (bán kính 1.5 ô)',
      4: 'Làm chậm 38% + quái dính lạnh chịu thêm +15% ST',
      6: 'Làm chậm 50% + mỗi 4 đòn băng Đóng Băng Cứng 0.8s',
      8: 'Hào quang Sương Giá tự động làm chậm quái trong tầm',
      10: 'Kỷ Băng Hà: Làm chậm 65% + kết liễu quái thường dưới 15% máu'
    }
  },
  {
    id: 'emp',
    name: 'Xung Điện',
    cat: 'CC',
    icon: '🧲',
    color: '#818cf8',
    weight: 16,
    baseDmg: 18,
    baseCd: 2.5,
    range: 2.4,
    bp: {
      2: 'Giật xung điện Choáng mục tiêu chính 0.4s mỗi 2.5s',
      4: 'Tia sét nảy tối đa 3 quái, gây choáng 0.5s',
      6: 'Đẩy lùi ngược quái 0.3 ô trên đường chữ E khi choáng',
      8: 'Giảm hồi chiêu còn 1.4s + quái choáng mất 30% giáp',
      10: 'Bão Từ Trường: Lồng sét mỗi 2s đẩy lùi & choáng toàn vùng 0.8s'
    }
  },

  // 1 TOÀN NĂNG (OMNI - Tỉ lệ hiếm ~3%)
  {
    id: 'mimic',
    name: 'Sao Chép',
    cat: 'OMNI',
    icon: '🃏',
    color: '#c084fc',
    weight: 6,
    baseDmg: 0,
    baseCd: 1,
    range: 2.0,
    bp: {
      2: 'Copy 2 tầng chip mục tiêu + tặng vĩnh viễn +10% tầm bắn',
      4: 'Copy 4 tầng chip mục tiêu + tặng vĩnh viễn +15% ATK',
      6: 'Copy 6 tầng chip mục tiêu + tạo thêm 1 chip 1★ cùng loại vào khay',
      8: 'Copy 8 tầng chip mục tiêu + tặng vĩnh viễn +20% Tốc Đánh',
      10: 'Nguyên Bản Hoàn Hảo: Biến thẳng thành 10★ Apex + hoàn 50% SP'
    }
  }
];

export const CHIP_MAP = Object.fromEntries(CHIP_DEFS.map(c => [c.id, c]));

// Chi phí nâng sao theo cấp số nhân: 1->2: 15, 2->3: 30, 3->4: 60 ... 9->10: 3840
export function getStarUpgradeCost(star) {
  if (star >= MAX_STACK) return 0;
  return 15 * Math.pow(2, star - 1);
}

export function getScrapValue(star) {
  return 5 * star;
}

export function rollRandomChipId() {
  const totalW = CHIP_DEFS.reduce((s, c) => s + c.weight, 0);
  let r = Math.random() * totalW;
  for (const c of CHIP_DEFS) {
    r -= c.weight;
    if (r <= 0) return c.id;
  }
  return 'pulse';
}

export function getDominantType(chipsObj) {
  let bestId = null;
  let bestCnt = 0;
  for (const [id, cnt] of Object.entries(chipsObj)) {
    if (cnt > bestCnt) {
      bestCnt = cnt;
      bestId = id;
    }
  }
  return bestId;
}

export function getActiveBreakpoints(count) {
  return BREAKPOINTS.filter(b => count >= b);
}
