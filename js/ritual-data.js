(function (global) {
  'use strict';
  const RN = (global.RunNow = global.RunNow || {});

  const RCFG = {
    COLS: 56,
    ROWS: 38,
    TILE: 44,
    VIEW_W: RN.CFG.WIDTH,   // 1012
    VIEW_H: RN.CFG.HEIGHT,  // 660
    MATCH_TIME: 540,        // 9m00s for 5 altars + halfway map shift
    ENDGAME_TIME: 95,       // 95s escape phase once 5/5 rituals done
    RITUAL_TARGET: 5,       // 5 Altars to complete (3 F1 + 2 F2)
    RUNNER_SPEED: 4.55,
    WARDEN_SPEED: 4.76,
    CRAWL_SPEED: 1.55,
    SPRINT_MULT: 1.38,      // Default = Walk; Hold Shift: fast sprint (drains stamina)
    STAMINA_MAX: 100,
    STAMINA_DRAIN: 36,
    STAMINA_REGEN: 24,
    STAMINA_FATIGUE: 18,
    PLAYER_RADIUS: 0.34,
    BLEEDOUT_TIME: 46,
    CAPTURE_TIME: 2.3,
    CAPTURE_SURVIVE_TIME: 52,
    REVIVE_TIME: 3.0,
    MAX_CAPTURES: 2,
    STUN_IMMUNE_AFTER: 3.8,
    CHEST_RESPAWN_TIME: 40,  // Opened chests regenerate fresh random loot after 40s!
    RITUAL_BASE_TIME: 52.8,  // +20% longer ritual ceremony (was 44.0s)
    RELIC_BONUS_PCT: 0.25,
    GATE_OPEN_TIME: 15.0,    // Bot gate unlock time (humans solve 3-stage Connect-the-Dots!)
    GATE_PUZZLE_STAGES: 3,   // 3 progressive Connect-the-Dots stages
    STAIR_CD: 0.85,
    CLOSET_BREATH_WARN: 22,
    WARDEN_MAX_HP: 260,
    WARDEN_BANISH_STUN: 15.5, // +10s longer boss knockout (was 5.5s)
    WARDEN_LIFESTEAL: 0.45,   // Boss heals 45% of melee/grab damage dealt!
    VISION_RUNNER: 6.8,
    VISION_WARDEN: 7.8,
    FLASHLIGHT_RANGE: 10.5,
    FLASHLIGHT_HALF_ANGLE: 0.56,
    TERROR_RADIUS: 10.4,
    BUSH_HIDE_DIST: 2.6
  };

  const RTILES = {
    FLOOR: 0,
    WALL: 1,
    BUSH: 2,      // Bụi rậm / Góc khuất ẩn thân
    MUD: 3,       // Vũng nước / Bùn rêu / Vũng máu
    WOOD: 4,      // Sàn gỗ / Hành lang trong nhà
    COURTYARD: 5, // Sân gạch cổ / Sân trung tâm
    GATE_TILE: 6  // Ô cửa thoát hiểm (khóa cho tới Endgame)
  };

  // ==================== RUNNER APPEARANCE CUSTOMIZER (PURELY COSMETIC — ALL SKILLS ARE NOW IN-GAME ITEMS!) ====================
  const RUNNER_APPEARANCE = {
    hairStyles: [
      { id: 'short', name: 'Tóc Ngắn' },
      { id: 'bun', name: 'Búi Cao' },
      { id: 'long', name: 'Tóc Dài' },
      { id: 'ponytail', name: 'Đuôi Ngựa' },
      { id: 'spiky', name: 'Tóc Xù' }
    ],
    hairColors: [
      { id: 'black', name: 'Đen Tuyền', hex: '#1c1824' },
      { id: 'brown', name: 'Nâu Hạt Dẻ', hex: '#5d3a24' },
      { id: 'silver', name: 'Bạch Kim', hex: '#cfd8dc' },
      { id: 'crimson', name: 'Đỏ Đô', hex: '#880e4f' },
      { id: 'navy', name: 'Xanh Đêm', hex: '#1a365d' }
    ],
    hats: [
      { id: 'none', name: 'Không Mũ' },
      { id: 'non_la', name: 'Nón Lá' },
      { id: 'cap', name: 'Mũ Lưỡi Trai' },
      { id: 'khan_dong', name: 'Khăn Đóng' },
      { id: 'bandana', name: 'Băng Đô Đỏ' },
      { id: 'hood', name: 'Mũ Trùm Đầu' }
    ],
    outfits: [
      { id: 'purple', name: 'Áo Đạo Sĩ Tím', robe: '#4a148c', trim: '#ffd54f', color: '#ab47bc' },
      { id: 'blue', name: 'Áo Trinh Sát Xanh', robe: '#1b4965', trim: '#4fc3f7', color: '#29b6f6' },
      { id: 'red', name: 'Áo Thợ Săn Đỏ', robe: '#7f1d1d', trim: '#ffb74d', color: '#ef5350' },
      { id: 'green', name: 'Áo Thảo Dược Lục', robe: '#14532d', trim: '#69f0ae', color: '#26a69a' },
      { id: 'amber', name: 'Áo Nâu Làng Cổ', robe: '#5d4037', trim: '#ffe082', color: '#ffca28' },
      { id: 'shadow', name: 'Áo Đêm Đen', robe: '#212636', trim: '#cfd8dc', color: '#90a4ae' }
    ],
    skins: ['#f6d2b0', '#f9d8bc', '#edc095', '#fde0c5']
  };

  function makeAppearancePreset(idx) {
    const A = RUNNER_APPEARANCE;
    const i = Math.abs(idx || 0);
    return {
      hairStyle: A.hairStyles[i % A.hairStyles.length].id,
      hairColor: A.hairColors[i % A.hairColors.length].id,
      hat: A.hats[(i + 1) % A.hats.length].id,
      outfit: A.outfits[i % A.outfits.length].id,
      skinIdx: i % A.skins.length
    };
  }

  function normalizeAppearance(raw, fallbackIdx) {
    const A = RUNNER_APPEARANCE;
    const fb = makeAppearancePreset(fallbackIdx || 0);
    if (!raw) return fb;
    if (typeof raw === 'string') {
      const parts = raw.split(',');
      raw = {
        hairStyle: parts[0],
        hairColor: parts[1],
        hat: parts[2],
        outfit: parts[3],
        skinIdx: parseInt(parts[4], 10)
      };
    }
    return {
      hairStyle: A.hairStyles.some(h => h.id === raw.hairStyle) ? raw.hairStyle : fb.hairStyle,
      hairColor: A.hairColors.some(c => c.id === raw.hairColor) ? raw.hairColor : fb.hairColor,
      hat: A.hats.some(h => h.id === raw.hat) ? raw.hat : fb.hat,
      outfit: A.outfits.some(o => o.id === raw.outfit) ? raw.outfit : fb.outfit,
      skinIdx: Number.isInteger(raw.skinIdx) ? RN.clamp(raw.skinIdx, 0, A.skins.length - 1) : fb.skinIdx
    };
  }

  function encodeAppearance(ap) {
    const a = normalizeAppearance(ap, 0);
    return `${a.hairStyle},${a.hairColor},${a.hat},${a.outfit},${a.skinIdx}`;
  }

  function appearanceToVisualDef(ap, fallbackIdx) {
    const A = RUNNER_APPEARANCE;
    const a = normalizeAppearance(ap, fallbackIdx);
    const hc = A.hairColors.find(c => c.id === a.hairColor) || A.hairColors[0];
    const of = A.outfits.find(o => o.id === a.outfit) || A.outfits[0];
    return {
      id: 'custom',
      hairStyle: a.hairStyle,
      hair: hc.hex,
      hat: a.hat,
      robe: of.robe,
      trim: of.trim,
      color: of.color,
      skin: A.skins[a.skinIdx] || A.skins[0]
    };
  }

  // Unified cosmetic runner presets (equal balanced base stats — abilities come from in-game items!)
  const RUNNER_ROLES = [
    { id: 'phap_su', name: 'Người Chạy 1', roleLabel: 'Ngoại hình', title: 'Người Tham Gia Nghi Thức', icon: '🏃', color: '#ab47bc', accent: '#ffe082', robe: '#4a148c', trim: '#ffd54f', skin: '#f6d2b0', hair: '#1c1824', maxHp: 100, speedMult: 1.0, ritualSpeed: 1.0, reviveSpeed: 1.0, visionBonus: 0, skillName: 'Ô Vật Phẩm 1', skillIcon: '🎒', skillDesc: 'Mọi kỹ năng phe Chạy đều nhặt từ Rương Cổ trong bản đồ!', cooldown: 0 },
    { id: 'trinh_sat', name: 'Người Chạy 2', roleLabel: 'Ngoại hình', title: 'Người Tham Gia Nghi Thức', icon: '🏃', color: '#29b6f6', accent: '#80deea', robe: '#1b4965', trim: '#4fc3f7', skin: '#f9d8bc', hair: '#261e18', maxHp: 100, speedMult: 1.0, ritualSpeed: 1.0, reviveSpeed: 1.0, visionBonus: 0, skillName: 'Ô Vật Phẩm 1', skillIcon: '🎒', skillDesc: 'Mọi kỹ năng phe Chạy đều nhặt từ Rương Cổ trong bản đồ!', cooldown: 0 },
    { id: 'chien_binh', name: 'Người Chạy 3', roleLabel: 'Ngoại hình', title: 'Người Tham Gia Nghi Thức', icon: '🏃', color: '#ef5350', accent: '#ffca28', robe: '#7f1d1d', trim: '#ffb74d', skin: '#edc095', hair: '#1e1612', maxHp: 100, speedMult: 1.0, ritualSpeed: 1.0, reviveSpeed: 1.0, visionBonus: 0, skillName: 'Ô Vật Phẩm 1', skillIcon: '🎒', skillDesc: 'Mọi kỹ năng phe Chạy đều nhặt từ Rương Cổ trong bản đồ!', cooldown: 0 },
    { id: 'ho_tro', name: 'Người Chạy 4', roleLabel: 'Ngoại hình', title: 'Người Tham Gia Nghi Thức', icon: '🏃', color: '#26a69a', accent: '#a7ffeb', robe: '#14532d', trim: '#69f0ae', skin: '#fde0c5', hair: '#231b16', maxHp: 100, speedMult: 1.0, ritualSpeed: 1.0, reviveSpeed: 1.0, visionBonus: 0, skillName: 'Ô Vật Phẩm 1', skillIcon: '🎒', skillDesc: 'Mọi kỹ năng phe Chạy đều nhặt từ Rương Cổ trong bản đồ!', cooldown: 0 }
  ];

  // ==================== 3 WARDENS / CHASERS (PHE ĐUỔI) ====================
  const WARDENS = [
    {
      id: 'co_hon',
      name: 'Cô Hồn Áo Trắng',
      title: 'Oán Linh Đình Cổ',
      icon: '👻',
      color: '#e0f7fa',
      accent: '#ff1744',
      cloak: '#dce7eb',
      glow: '#80deea',
      speedMult: 1.02,
      attackRange: 1.58,
      attackDmg: 32,
      attackCd: 1.65,
      skill1Name: 'Độn Thổ Xuyên Tường',
      skill1Icon: '💨',
      skill1Desc: 'Hóa bóng ma lướt cực nhanh 0.56s XUYÊN QUA TƯỜNG để đột kích & cắt góc! (Hồi 16s)',
      skill1Cd: 16,
      skill2Name: 'Tiếng Khóc Đoạt Hồn',
      skill2Icon: '🔊',
      skill2Desc: 'Hét sóng oán linh bán kính 9 ô: làm lộ vị trí 4.5s & làm chậm Người Chạy 2.2s. (Hồi 24s)',
      skill2Cd: 24
    },
    {
      id: 'ong_ke',
      name: 'Ông Kẹ Gác Đền',
      title: 'Ác Quỷ Mặt Nạ',
      icon: '👹',
      color: '#ff7043',
      accent: '#ffd54f',
      cloak: '#3e2723',
      glow: '#ff5722',
      speedMult: 0.99,
      attackRange: 1.68,
      attackDmg: 38,
      attackCd: 1.80,
      skill1Name: 'Bẫy Chạc Ma',
      skill1Icon: '🕸️',
      skill1Desc: 'Đặt bẫy xương ma ẩn (tối đa 3): dẫm phải bị trói 2.6s, mất 20 HP & báo động! (Hồi 15s)',
      skill1Cd: 15,
      skill2Name: 'Hồn Nhãn Truy Tung',
      skill2Icon: '👁️',
      skill2Desc: 'Mở Quỷ Nhãn soi hào quang đỏ mọi Người Chạy trong 5s + tăng tốc săn mồi +16%. (Hồi 26s)',
      skill2Cd: 26
    },
    {
      id: 'ma_troi',
      name: 'Ma Trơi Huyết Đèn',
      title: 'Tử Thần Bóng Đêm',
      icon: '🏮',
      color: '#76ff03',
      accent: '#ff1744',
      cloak: '#1a233a',
      glow: '#69f0ae',
      speedMult: 1.01,
      attackRange: 1.62,
      attackDmg: 34,
      attackCd: 1.70,
      skill1Name: 'Cầu Lửa Ma Trơi',
      skill1Icon: '🔥',
      skill1Desc: 'Phóng đầu lâu lửa ma xanh bay xa 8 ô: trúng đích gây 26 DMG + làm chậm 2s! (Hồi 14s)',
      skill1Cd: 14,
      skill2Name: 'Màn Đêm Tắt Đèn',
      skill2Icon: '🌑',
      skill2Desc: 'Dập tắt đèn pin Phe Chạy trong 4.8s + tăng tốc Ác Linh +18%! (Hồi 28s)',
      skill2Cd: 28
    }
  ];

  // ==================== RITUAL RELICS & COMBAT/SUPPORT GEAR (FUNCTION-FIRST LABELS & ICONS) ====================
  const RELICS = [
    { id: 'nen', name: '+25% Nghi lễ', shortDesc: 'Dâng tế đàn +25%', icon: '🕯️', color: '#ffab40' },
    { id: 'bua_co', name: '+25% Nghi lễ', shortDesc: 'Dâng tế đàn +25%', icon: '✨', color: '#ffd54f' },
    { id: 'lu_huong', name: '+25% Nghi lễ', shortDesc: 'Dâng tế đàn +25%', icon: '🔥', color: '#ce93d8' },
    { id: 'ngoc', name: '+25% Nghi lễ', shortDesc: 'Dâng tế đàn +25%', icon: '🔮', color: '#4fc3f7' }
  ];

  const GEAR_ITEMS = {
    gay: {
      id: 'gay',
      name: 'Đánh choáng gần',
      shortLabel: 'Choáng gần',
      shortDesc: 'Choáng 1.95s • 55 DMG',
      icon: '⚔️',
      color: '#ffb74d',
      desc: 'Đánh cận chiến đẩy lùi & làm choáng Ác Linh 1.95s (+55 sát thương)'
    },
    bua: {
      id: 'bua',
      name: 'Trói choáng xa',
      shortLabel: 'Trói xa',
      shortDesc: 'Trói 2.4s • 45 DMG',
      icon: '🎯',
      color: '#ffeb3b',
      desc: 'Bắn tầm trung trói & làm choáng Ác Linh 2.4s (+45 sát thương)'
    },
    phao: {
      id: 'phao',
      name: 'Đánh lạc hướng',
      shortLabel: 'Lạc hướng',
      shortDesc: 'Dụ Boss & choáng nổ',
      icon: '💣',
      color: '#ff5252',
      desc: 'Ném nổ dụ Ác Linh sang hướng khác & làm choáng 1.5s nếu nổ gần'
    },
    thuoc: {
      id: 'thuoc',
      name: 'Hồi máu +55',
      shortLabel: 'Hồi máu',
      shortDesc: '+55 HP & chạy nhanh',
      icon: '❤️‍🩹',
      color: '#69f0ae',
      desc: 'Hồi ngay +55 HP cho bản thân, giải làm chậm & tăng tốc thoát thân 2.2s'
    },
    vong_tran: {
      id: 'vong_tran',
      name: 'Tăng tốc nghi lễ',
      shortLabel: '+Tốc lễ',
      shortDesc: '+50% nghi lễ & chậm Boss',
      icon: '⏩',
      color: '#ce93d8',
      desc: 'Đặt vòng 4.5s: làm nghi lễ nhanh +50% & làm chậm Boss bước vào!'
    },
    kinh_tam_linh: {
      id: 'kinh_tam_linh',
      name: 'Soi map & Boss',
      shortLabel: 'Soi map',
      shortDesc: 'Hiện Rương & Boss 6s',
      icon: '👁️',
      color: '#4fc3f7',
      desc: 'Quét 6s hiện Rương, Tế Đàn & lộ hào quang Boss xuyên sương mù!'
    },
    ho_phu_xung_kich: {
      id: 'ho_phu_xung_kich',
      name: 'Lao húc choáng',
      shortLabel: 'Lao húc',
      shortDesc: 'Lướt húc choáng 1.7s',
      icon: '⚡',
      color: '#ffca28',
      desc: 'Lao vọt húc văng & làm choáng Boss 1.7s (+35 sát thương)!'
    },
    huong_hoi_sinh: {
      id: 'huong_hoi_sinh',
      name: 'Hồi máu đội',
      shortLabel: 'Hồi đội',
      shortDesc: 'Hồi +42 HP cả nhóm',
      icon: '💚',
      color: '#a7ffeb',
      desc: 'Tỏa vùng hồi +42 HP cho bản thân & đồng đội trong 4.8 ô, xóa làm chậm!'
    }
  };
  const GEAR_POOL = ['gay', 'bua', 'phao', 'thuoc', 'vong_tran', 'kinh_tam_linh', 'ho_phu_xung_kich', 'huong_hoi_sinh'];

  // ==================== MAP-SPECIFIC HIDING SPOTS (12 DISTINCT THEMES) ====================
  const HIDING_PROPS_BY_ARCH = {
    nha_co: [
      { style: 'wardrobe', name: 'Tủ Gỗ Lim Cổ', icon: '🚪' },
      { style: 'crate', name: 'Rương Quần Áo Cổ', icon: '📦' }
    ],
    den_mieu: [
      { style: 'wardrobe', name: 'Tủ Thờ Sơn Son', icon: '🚪' },
      { style: 'shrine_drape', name: 'Rèm Trướng Chính Điện', icon: '🏮' }
    ],
    benh_vien: [
      { style: 'curtain', name: 'Rèm Giường Bệnh', icon: '🛏️' },
      { style: 'medcabinet', name: 'Tủ Thuốc Y Tế', icon: '🗄️' }
    ],
    truong_hoc: [
      { style: 'locker', name: 'Tủ Đồ Học Sinh', icon: '🔐' },
      { style: 'toilet', name: 'Buồng Nhà Vệ Sinh', icon: '🚽' }
    ],
    khach_san: [
      { style: 'wardrobe', name: 'Tủ Quần Áo VIP', icon: '🚪' },
      { style: 'curtain', name: 'Rèm Nhung Đỏ', icon: '🎭' }
    ],
    nghia_trang: [
      { style: 'coffin', name: 'Quan Tài Gỗ Rỗng', icon: '⚰️' },
      { style: 'stone_niche', name: 'Hốc Đá Lăng Mộ', icon: '🪨' }
    ],
    nha_may: [
      { style: 'crate', name: 'Thùng Container Sắt', icon: '📦' },
      { style: 'locker', name: 'Tủ Thợ Máy Rỉ Sét', icon: '🔐' }
    ],
    thanh_co: [
      { style: 'crate', name: 'Thùng Gỗ Binh Khí', icon: '📦' },
      { style: 'stone_niche', name: 'Hốc Tường Thành Đá', icon: '🏯' }
    ],
    ga_tau: [
      { style: 'locker', name: 'Tủ Hành Lý Sân Ga', icon: '🧳' },
      { style: 'toilet', name: 'Buồng Vệ Sinh Toa Tàu', icon: '🚽' }
    ],
    nha_hat: [
      { style: 'curtain', name: 'Rèm Nhung Hậu Trường', icon: '🎭' },
      { style: 'crate', name: 'Hòm Đạo Cụ Sân Khấu', icon: '📦' }
    ],
    chung_cu: [
      { style: 'wardrobe', name: 'Tủ Quần Áo Tập Thể', icon: '🚪' },
      { style: 'toilet', name: 'Buồng Vệ Sinh Cũ', icon: '🚽' }
    ],
    rung_thieng: [
      { style: 'hollowtree', name: 'Hốc Cây Cổ Thụ', icon: '🌳' },
      { style: 'tent', name: 'Lều Bạt Thợ Săn', icon: '⛺' }
    ]
  };

  // ==================== EXIT GATE CONNECT-THE-DOTS PUZZLE BANK (3 PROGRESSIVE STAGES) ====================
  // Every board is 100% verified solvable with non-overlapping orthogonal paths!
  const GATE_PUZZLES = [
    // Stage 0 (Easy: 4x4, 3 pairs)
    [
      {
        size: 4,
        pairs: [
          { color: '#ef5350', a: [0, 0], b: [0, 3] },
          { color: '#29b6f6', a: [1, 0], b: [3, 2] },
          { color: '#ffca28', a: [1, 1], b: [3, 3] }
        ]
      },
      {
        size: 4,
        pairs: [
          { color: '#ba68c8', a: [0, 0], b: [2, 2] },
          { color: '#26a69a', a: [0, 1], b: [3, 3] },
          { color: '#ffca28', a: [2, 0], b: [3, 2] }
        ]
      },
      {
        size: 4,
        pairs: [
          { color: '#ef5350', a: [0, 0], b: [3, 0] },
          { color: '#29b6f6', a: [0, 1], b: [2, 2] },
          { color: '#26a69a', a: [0, 2], b: [3, 1] }
        ]
      }
    ],
    // Stage 1 (Medium: 5x5, 4 pairs)
    [
      {
        size: 5,
        pairs: [
          { color: '#ffca28', a: [0, 0], b: [0, 4] },
          { color: '#ba68c8', a: [1, 0], b: [2, 3] },
          { color: '#29b6f6', a: [2, 0], b: [4, 1] },
          { color: '#ef5350', a: [2, 1], b: [1, 4] }
        ]
      },
      {
        size: 5,
        pairs: [
          { color: '#29b6f6', a: [0, 0], b: [4, 0] },
          { color: '#ef5350', a: [0, 1], b: [2, 2] },
          { color: '#26a69a', a: [0, 2], b: [4, 4] },
          { color: '#ffca28', a: [2, 1], b: [1, 3] }
        ]
      },
      {
        size: 5,
        pairs: [
          { color: '#ba68c8', a: [0, 0], b: [3, 1] },
          { color: '#ef5350', a: [4, 0], b: [4, 4] },
          { color: '#ffca28', a: [0, 1], b: [2, 3] },
          { color: '#26a69a', a: [0, 3], b: [3, 2] }
        ]
      }
    ],
    // Stage 2 (Hard: 5x5 & 6x6, 5 pairs — includes exact 5x5 5-color board!)
    [
      {
        size: 5,
        pairs: [
          { color: '#ba68c8', a: [0, 0], b: [2, 3] },
          { color: '#ffca28', a: [0, 1], b: [0, 4] },
          { color: '#29b6f6', a: [2, 1], b: [4, 1] },
          { color: '#ef5350', a: [3, 1], b: [4, 4] },
          { color: '#26a69a', a: [1, 3], b: [3, 3] }
        ]
      },
      {
        size: 6,
        pairs: [
          { color: '#ffca28', a: [0, 0], b: [0, 5] },
          { color: '#ba68c8', a: [1, 0], b: [3, 3] },
          { color: '#29b6f6', a: [3, 0], b: [5, 2] },
          { color: '#ef5350', a: [3, 1], b: [5, 5] },
          { color: '#26a69a', a: [1, 1], b: [4, 5] }
        ]
      },
      {
        size: 6,
        pairs: [
          { color: '#ef5350', a: [0, 0], b: [5, 0] },
          { color: '#29b6f6', a: [0, 1], b: [3, 2] },
          { color: '#ba68c8', a: [4, 1], b: [5, 5] },
          { color: '#ffca28', a: [0, 2], b: [2, 4] },
          { color: '#26a69a', a: [0, 3], b: [4, 2] }
        ]
      }
    ]
  ];

  // ==================== 12 ARCHITECTURAL ARCHETYPES x 4 ATMOSPHERES = 48 4v1 MAPS ====================
  function mixHex(a, b, t) {
    if (!a || !b || a[0] !== '#' || b[0] !== '#' || a.length !== 7 || b.length !== 7) return a || '#222222';
    const r = Math.round(parseInt(a.slice(1, 3), 16) * (1 - t) + parseInt(b.slice(1, 3), 16) * t);
    const g = Math.round(parseInt(a.slice(3, 5), 16) * (1 - t) + parseInt(b.slice(3, 5), 16) * t);
    const bl = Math.round(parseInt(a.slice(5, 7), 16) * (1 - t) + parseInt(b.slice(5, 7), 16) * t);
    return '#' + [r, g, bl].map(v => RN.clamp(v, 0, 255).toString(16).padStart(2, '0')).join('');
  }

  const ARCHETYPES = [
    {
      arch: 'nha_co',
      name: 'Ngôi Nhà Cổ Ba Gian',
      short: 'Nhà Cổ',
      icon: '🏚️',
      decor: 'manor',
      subtitle: 'Nhà gỗ lim 2 tầng, sân gạch rêu phong, gian thờ & gác mái u ám',
      floorA: '#26222c', floorB: '#211d27', woodA: '#433025', woodB: '#3a291f',
      yardA: '#352e34', yardB: '#2e272d', wallTop: '#563c2e', wallFront: '#2f1e17', wallTrim: '#b38b59',
      f2FloorA: '#2b1e23', f2FloorB: '#24181d', f2WoodA: '#4b3326', f2WoodB: '#412b20',
      f2WallTop: '#4c3242', f2WallFront: '#281822', f2WallTrim: '#c79f68',
      bushColor: '#214734', bushHi: '#397352', mudColor: '#1e2c35',
      fogColor: 'rgba(7, 8, 15, 0.89)', ambientTint: 'rgba(20, 14, 34, 0.14)',
      lanternColor: '#ff9e40', altarGlow: '#4fc3f7', altWeather: 'snow',
      altarF1: [
        { floor: 0, x: 8.5, y: 27.5, name: 'Tế Đàn Kho Tây (T1)' },
        { floor: 0, x: 47.5, y: 8.5, name: 'Tế Đàn Bếp Đông (T1)' },
        { floor: 0, x: 7.5, y: 8.5, name: 'Miếu Gian Tây (T1)' },
        { floor: 0, x: 47.5, y: 27.5, name: 'Thư Phòng Đông (T1)' }
      ],
      altarF2: [
        { floor: 1, x: 27.5, y: 6.5, name: 'Bàn Thờ Gác Bắc (T2)' },
        { floor: 1, x: 27.5, y: 31.5, name: 'Lầu Thờ Nam (T2)' }
      ],
      wardenSpawn: [27.5, 20.5]
    },
    {
      arch: 'den_mieu',
      name: 'Đền Miếu Làng Cổ',
      short: 'Đền Miếu',
      icon: '⛩️',
      decor: 'temple',
      subtitle: 'Chính điện sơn son thếp vàng, 4 am góc & lầu chuông 2 tầng linh thiêng',
      floorA: '#1d2825', floorB: '#18221f', woodA: '#3b2b27', woodB: '#31231f',
      yardA: '#2b3332', yardB: '#242c2b', wallTop: '#6b3228', wallFront: '#3d1914', wallTrim: '#d4a147',
      f2FloorA: '#1c2030', f2FloorB: '#161a28', f2WoodA: '#3d2a33', f2WoodB: '#33222b',
      f2WallTop: '#59293e', f2WallFront: '#321522', f2WallTrim: '#e0b354',
      bushColor: '#1b4730', bushHi: '#32784b', mudColor: '#1b2b38',
      fogColor: 'rgba(5, 11, 14, 0.90)', ambientTint: 'rgba(10, 26, 24, 0.16)',
      lanternColor: '#ff7043', altarGlow: '#69f0ae', altWeather: 'spirit',
      altarF1: [
        { floor: 0, x: 8.5, y: 7.5, name: 'Am Tây Bắc (T1)' },
        { floor: 0, x: 46.5, y: 29.5, name: 'Miếu Đông Nam (T1)' },
        { floor: 0, x: 46.5, y: 7.5, name: 'Đền Đông Bắc (T1)' },
        { floor: 0, x: 8.5, y: 29.5, name: 'Đàn Tây Nam (T1)' }
      ],
      altarF2: [
        { floor: 1, x: 27.5, y: 18.5, name: 'Lầu Chuông Chính (T2)' },
        { floor: 1, x: 9.5, y: 8.5, name: 'Gác Kinh Tây (T2)' }
      ],
      wardenSpawn: [27.5, 19.5]
    },
    {
      arch: 'benh_vien',
      name: 'Bệnh Viện Bỏ Hoang',
      short: 'Bệnh Viện',
      icon: '🏥',
      decor: 'hospital',
      subtitle: 'Hành lang chữ thập lạnh lẽo, phòng mổ tối đen & khu tâm thần Tầng 2',
      floorA: '#232e30', floorB: '#1d2729', woodA: '#2a383a', woodB: '#233032',
      yardA: '#28363a', yardB: '#212d31', wallTop: '#4c656a', wallFront: '#28383c', wallTrim: '#80cbc4',
      f2FloorA: '#1e272e', f2FloorB: '#182026', f2WoodA: '#29353c', f2WoodB: '#222d33',
      f2WallTop: '#455a64', f2WallFront: '#263238', f2WallTrim: '#90a4ae',
      bushColor: '#254a3f', bushHi: '#3d7866', mudColor: '#3a1a22',
      fogColor: 'rgba(5, 12, 14, 0.90)', ambientTint: 'rgba(18, 42, 46, 0.16)',
      lanternColor: '#80deea', altarGlow: '#4fc3f7', altWeather: 'spirit',
      altarF1: [
        { floor: 0, x: 8.5, y: 8.5, name: 'Phòng Mổ Số 1 (T1)' },
        { floor: 0, x: 47.5, y: 29.5, name: 'Nhà Xác Đông (T1)' },
        { floor: 0, x: 47.5, y: 8.5, name: 'Kho Thuốc Bắc (T1)' },
        { floor: 0, x: 8.5, y: 29.5, name: 'Phòng Cấp Cứu (T1)' }
      ],
      altarF2: [
        { floor: 1, x: 27.5, y: 18.5, name: 'Trạm Y Tá Tầng 2 (T2)' },
        { floor: 1, x: 46.5, y: 8.5, name: 'Buồng Cách Ly 204 (T2)' }
      ],
      wardenSpawn: [27.5, 18.5]
    },
    {
      arch: 'truong_hoc',
      name: 'Trường Học Ma Ám',
      short: 'Trường Học',
      icon: '🏫',
      decor: 'school',
      subtitle: 'Dãy phòng học nối thông, sân cờ nửa đêm & phòng thí nghiệm Tầng 2',
      floorA: '#2b2824', floorB: '#24211d', woodA: '#423528', woodB: '#382c21',
      yardA: '#33302b', yardB: '#2b2823', wallTop: '#3a6668', wallFront: '#203d40', wallTrim: '#e8d5a8',
      f2FloorA: '#26242b', f2FloorB: '#1f1e24', f2WoodA: '#3f3229', f2WoodB: '#352921',
      f2WallTop: '#355c63', f2WallFront: '#1c353a', f2WallTrim: '#f0dfba',
      bushColor: '#254f30', bushHi: '#3d804c', mudColor: '#25333d',
      fogColor: 'rgba(8, 10, 18, 0.89)', ambientTint: 'rgba(20, 26, 40, 0.14)',
      lanternColor: '#ffd54f', altarGlow: '#4fc3f7', altWeather: 'snow',
      altarF1: [
        { floor: 0, x: 8.5, y: 10.5, name: 'Lớp 12A Đóng Bụi (T1)' },
        { floor: 0, x: 47.5, y: 26.5, name: 'Phòng Hội Đồng (T1)' },
        { floor: 0, x: 27.5, y: 6.5, name: 'Thư Viện Cổ (T1)' },
        { floor: 0, x: 8.5, y: 26.5, name: 'Phòng Nhạc Cũ (T1)' }
      ],
      altarF2: [
        { floor: 1, x: 27.5, y: 6.5, name: 'Phòng Thí Nghiệm (T2)' },
        { floor: 1, x: 47.5, y: 10.5, name: 'Kho Hồ Sơ T2 (T2)' }
      ],
      wardenSpawn: [27.5, 19.5]
    },
    {
      arch: 'khach_san',
      name: 'Khách Sạn Hoang Phế',
      short: 'Khách Sạn',
      icon: '🏨',
      decor: 'hotel',
      subtitle: 'Đại sảnh thảm đỏ rách nát, hành lang phòng 404 & gác lửng sang trọng',
      floorA: '#2c1f26', floorB: '#251a20', woodA: '#4a262c', woodB: '#3e1f24',
      yardA: '#36262e', yardB: '#2d1f26', wallTop: '#6b3a44', wallFront: '#3d1e24', wallTrim: '#d8b264',
      f2FloorA: '#251b2a', f2FloorB: '#1f1624', f2WoodA: '#442330', f2WoodB: '#391c27',
      f2WallTop: '#5e3247', f2WallFront: '#351927', f2WallTrim: '#e5c174',
      bushColor: '#294533', bushHi: '#426e51', mudColor: '#2b1e2c',
      fogColor: 'rgba(11, 6, 14, 0.90)', ambientTint: 'rgba(34, 14, 24, 0.16)',
      lanternColor: '#ffb74d', altarGlow: '#ce93d8', altWeather: 'snow',
      altarF1: [
        { floor: 0, x: 27.5, y: 6.5, name: 'Phòng Khiêu Vũ (T1)' },
        { floor: 0, x: 8.5, y: 28.5, name: 'Phòng VIP 104 (T1)' },
        { floor: 0, x: 47.5, y: 8.5, name: 'Phòng VIP 109 (T1)' },
        { floor: 0, x: 27.5, y: 31.5, name: 'Quầy Bar Đêm (T1)' }
      ],
      altarF2: [
        { floor: 1, x: 27.5, y: 6.5, name: 'Penthouse 404 (T2)' },
        { floor: 1, x: 8.5, y: 8.5, name: 'Hành Lang Lửng Tây (T2)' }
      ],
      wardenSpawn: [27.5, 19.5]
    },
    {
      arch: 'nghia_trang',
      name: 'Nghĩa Trang & Nhà Tang Lễ',
      short: 'Nghĩa Trang',
      icon: '🪦',
      decor: 'cemetery',
      subtitle: 'Hàng mộ đá rêu phong, nhà nguyện giữa đêm & hầm cốt Tầng 2 rợn gáy',
      floorA: '#1e2422', floorB: '#181e1c', woodA: '#2f2d2c', woodB: '#272524',
      yardA: '#292e2e', yardB: '#222727', wallTop: '#4e5456', wallFront: '#2b2f31', wallTrim: '#9e9e9e',
      f2FloorA: '#1c1d24', f2FloorB: '#16171d', f2WoodA: '#2b2833', f2WoodB: '#23202a',
      f2WallTop: '#474354', f2WallFront: '#26232e', f2WallTrim: '#b0bec5',
      bushColor: '#1b3d2b', bushHi: '#2f6346', mudColor: '#1b2628',
      fogColor: 'rgba(5, 8, 9, 0.91)', ambientTint: 'rgba(14, 24, 22, 0.18)',
      lanternColor: '#80cbc4', altarGlow: '#69f0ae', altWeather: 'spirit',
      altarF1: [
        { floor: 0, x: 8.5, y: 8.5, name: 'Lăng Mộ Cổ Tây (T1)' },
        { floor: 0, x: 47.5, y: 29.5, name: 'Mộ Đá Đông Nam (T1)' },
        { floor: 0, x: 47.5, y: 8.5, name: 'Tháp Tro Đông Bắc (T1)' },
        { floor: 0, x: 8.5, y: 29.5, name: 'Nhà Canh Mộ (T1)' }
      ],
      altarF2: [
        { floor: 1, x: 27.5, y: 18.5, name: 'Hầm Cốt Trung Tâm (T2)' },
        { floor: 1, x: 27.5, y: 7.5, name: 'Gác Chuông Tang (T2)' }
      ],
      wardenSpawn: [27.5, 19.5]
    },
    {
      arch: 'nha_may',
      name: 'Nhà Máy Dệt Bỏ Hoang',
      short: 'Nhà Máy',
      icon: '🏭',
      decor: 'factory',
      subtitle: 'Dàn máy dệt rỉ sét, lò hơi tối om & cầu thang sắt trên cao Tầng 2',
      floorA: '#262628', floorB: '#202022', woodA: '#35322e', woodB: '#2c2926',
      yardA: '#2e2d2b', yardB: '#262523', wallTop: '#5c4b42', wallFront: '#332822', wallTrim: '#d48b3c',
      f2FloorA: '#20242a', f2FloorB: '#1a1e24', f2WoodA: '#323842', f2WoodB: '#292e36',
      f2WallTop: '#4c5663', f2WallFront: '#293038', f2WallTrim: '#ffb74d',
      bushColor: '#2d4732', bushHi: '#4a7050', mudColor: '#191a1c',
      fogColor: 'rgba(8, 8, 12, 0.90)', ambientTint: 'rgba(26, 20, 14, 0.16)',
      lanternColor: '#ff9800', altarGlow: '#ffd54f', altWeather: 'spirit',
      altarF1: [
        { floor: 0, x: 8.5, y: 7.5, name: 'Phòng Lò Hơi (T1)' },
        { floor: 0, x: 47.5, y: 29.5, name: 'Kho Bông Rách (T1)' },
        { floor: 0, x: 47.5, y: 7.5, name: 'Trạm Biến Áp (T1)' },
        { floor: 0, x: 8.5, y: 29.5, name: 'Xưởng Nhuộm Đỏ (T1)' }
      ],
      altarF2: [
        { floor: 1, x: 27.5, y: 18.5, name: 'Đài Điều Khiển (T2)' },
        { floor: 1, x: 8.5, y: 28.5, name: 'Sàn Cần Cẩu Tây (T2)' }
      ],
      wardenSpawn: [27.5, 19.5]
    },
    {
      arch: 'thanh_co',
      name: 'Thành Quách Cổ Xưa',
      short: 'Thành Cổ',
      icon: '🏯',
      decor: 'citadel',
      subtitle: 'Tường thành đá rêu, điện chính đồng tâm & vọng lâu tuần thành Tầng 2',
      floorA: '#272622', floorB: '#21201c', woodA: '#403429', woodB: '#362b22',
      yardA: '#33312b', yardB: '#2b2924', wallTop: '#61584c', wallFront: '#38322a', wallTrim: '#d1a854',
      f2FloorA: '#242329', f2FloorB: '#1e1d22', f2WoodA: '#3d332c', f2WoodB: '#332a24',
      f2WallTop: '#574e47', f2WallFront: '#302a26', f2WallTrim: '#e0b862',
      bushColor: '#234a2e', bushHi: '#3d784d', mudColor: '#1f292e',
      fogColor: 'rgba(8, 9, 13, 0.90)', ambientTint: 'rgba(24, 22, 16, 0.14)',
      lanternColor: '#ffab40', altarGlow: '#ffd54f', altWeather: 'snow',
      altarF1: [
        { floor: 0, x: 7.5, y: 7.5, name: 'Chòi Canh Tây Bắc (T1)' },
        { floor: 0, x: 48.5, y: 30.5, name: 'Vọng Lâu Đông Nam (T1)' },
        { floor: 0, x: 48.5, y: 7.5, name: 'Kho Binh Khí (T1)' },
        { floor: 0, x: 7.5, y: 30.5, name: 'Ngục Đá Tây Nam (T1)' }
      ],
      altarF2: [
        { floor: 1, x: 27.5, y: 18.5, name: 'Kỳ Đài Trung Tâm (T2)' },
        { floor: 1, x: 27.5, y: 5.5, name: 'Tường Thành Bắc (T2)' }
      ],
      wardenSpawn: [27.5, 19.5]
    },
    {
      arch: 'ga_tau',
      name: 'Ga Tàu Hỏa Nửa Đêm',
      short: 'Ga Tàu Đêm',
      icon: '🚂',
      decor: 'station',
      subtitle: 'Sân ga hoang vắng, 2 đoàn tàu ma xuyên toa & cầu vượt thép Tầng 2',
      floorA: '#22262e', floorB: '#1c2028', woodA: '#3b302a', woodB: '#322823',
      yardA: '#2b303a', yardB: '#242831', wallTop: '#4c5766', wallFront: '#28303b', wallTrim: '#ffca28',
      f2FloorA: '#1d222b', f2FloorB: '#171c24', f2WoodA: '#313845', f2WoodB: '#282e39',
      f2WallTop: '#475261', f2WallFront: '#262d36', f2WallTrim: '#ffd54f',
      bushColor: '#244533', bushHi: '#3d7054', mudColor: '#1a222b',
      fogColor: 'rgba(6, 9, 16, 0.90)', ambientTint: 'rgba(14, 22, 38, 0.16)',
      lanternColor: '#ffd54f', altarGlow: '#4fc3f7', altWeather: 'spirit',
      altarF1: [
        { floor: 0, x: 27.5, y: 6.5, name: 'Phòng Bán Vé Cổ (T1)' },
        { floor: 0, x: 10.5, y: 15.5, name: 'Toa Tàu Số 1 (T1)' },
        { floor: 0, x: 45.5, y: 22.5, name: 'Toa Tàu Số 4 (T1)' },
        { floor: 0, x: 27.5, y: 31.5, name: 'Trạm Bẻ Ghi Nam (T1)' }
      ],
      altarF2: [
        { floor: 1, x: 27.5, y: 18.5, name: 'Tháp Tín Hiệu (T2)' },
        { floor: 1, x: 8.5, y: 18.5, name: 'Cầu Vượt Tây (T2)' }
      ],
      wardenSpawn: [27.5, 19.0]
    },
    {
      arch: 'nha_hat',
      name: 'Nhà Hát Lớn Bỏ Hoang',
      short: 'Nhà Hát Lớn',
      icon: '🎭',
      decor: 'opera',
      subtitle: 'Sân khấu nhung đỏ, hàng ghế khán phòng rợn người & giàn đèn Tầng 2',
      floorA: '#291c22', floorB: '#22171c', woodA: '#4a2926', woodB: '#3f221f',
      yardA: '#3b1e28', yardB: '#321821', wallTop: '#6e2e3a', wallFront: '#3f171f', wallTrim: '#f0c45c',
      f2FloorA: '#241826', f2FloorB: '#1d1320', f2WoodA: '#44242f', f2WoodB: '#391d27',
      f2WallTop: '#5e283b', f2WallFront: '#341520', f2WallTrim: '#ffd166',
      bushColor: '#352645', bushHi: '#563e70', mudColor: '#261822',
      fogColor: 'rgba(10, 5, 12, 0.90)', ambientTint: 'rgba(38, 12, 22, 0.16)',
      lanternColor: '#ffca28', altarGlow: '#ff80ab', altWeather: 'spirit',
      altarF1: [
        { floor: 0, x: 27.5, y: 6.5, name: 'Chính Giữa Sân Khấu (T1)' },
        { floor: 0, x: 8.5, y: 8.5, name: 'Phòng Hóa Trang (T1)' },
        { floor: 0, x: 47.5, y: 29.5, name: 'Kho Đạo Cụ Đông (T1)' },
        { floor: 0, x: 8.5, y: 29.5, name: 'Sảnh Đợi Tây (T1)' }
      ],
      altarF2: [
        { floor: 1, x: 27.5, y: 31.5, name: 'Buồng Chiếu Đèn (T2)' },
        { floor: 1, x: 27.5, y: 6.5, name: 'Giàn Cáp Sân Khấu (T2)' }
      ],
      wardenSpawn: [27.5, 19.5]
    },
    {
      arch: 'chung_cu',
      name: 'Chung Cư Cũ 13 Tầng',
      short: 'Chung Cư Cũ',
      icon: '🏘️',
      decor: 'apartment',
      subtitle: 'Khu tập thể giếng trời âm u, căn hộ thông tường & hành lang dài Tầng 2',
      floorA: '#26282a', floorB: '#202224', woodA: '#3b3730', woodB: '#322f29',
      yardA: '#2e3133', yardB: '#26292b', wallTop: '#575c5e', wallFront: '#323638', wallTrim: '#a8b0a6',
      f2FloorA: '#222429', f2FloorB: '#1c1e22', f2WoodA: '#383430', f2WoodB: '#2f2c28',
      f2WallTop: '#4e545c', f2WallFront: '#2b2f35', f2WallTrim: '#b8c0b6',
      bushColor: '#244a32', bushHi: '#3d7852', mudColor: '#1f292e',
      fogColor: 'rgba(7, 9, 12, 0.90)', ambientTint: 'rgba(18, 22, 26, 0.16)',
      lanternColor: '#ffe082', altarGlow: '#4fc3f7', altWeather: 'snow',
      altarF1: [
        { floor: 0, x: 7.5, y: 8.5, name: 'Căn Hộ 101 (T1)' },
        { floor: 0, x: 48.5, y: 29.5, name: 'Căn Hộ 108 (T1)' },
        { floor: 0, x: 48.5, y: 8.5, name: 'Căn Hộ 104 (T1)' },
        { floor: 0, x: 7.5, y: 29.5, name: 'Căn Hộ 105 (T1)' }
      ],
      altarF2: [
        { floor: 1, x: 7.5, y: 8.5, name: 'Căn Hộ 201 Bỏ Trống (T2)' },
        { floor: 1, x: 48.5, y: 29.5, name: 'Sân Phơi Tầng 2 (T2)' }
      ],
      wardenSpawn: [27.5, 19.0]
    },
    {
      arch: 'rung_thieng',
      name: 'Rừng Thiêng & Dinh Thự Săn',
      short: 'Rừng Thiêng',
      icon: '🌲',
      decor: 'forest',
      subtitle: 'Rừng cổ thụ mù sương, nhà gỗ thợ săn & cầu treo trên tán cây Tầng 2',
      floorA: '#1b261e', floorB: '#162019', woodA: '#423022', woodB: '#38281c',
      yardA: '#233025', yardB: '#1d281f', wallTop: '#2c4a32', wallFront: '#182b1c', wallTrim: '#6fa368',
      f2FloorA: '#1a2422', f2FloorB: '#151e1c', f2WoodA: '#473322', f2WoodB: '#3c2b1d',
      f2WallTop: '#334d3a', f2WallFront: '#1c2e21', f2WallTrim: '#8bc34a',
      bushColor: '#194528', bushHi: '#317846', mudColor: '#1a2422',
      fogColor: 'rgba(4, 10, 8, 0.90)', ambientTint: 'rgba(10, 28, 18, 0.16)',
      lanternColor: '#ffab40', altarGlow: '#69f0ae', altWeather: 'snow',
      altarF1: [
        { floor: 0, x: 7.5, y: 7.5, name: 'Chòi Săn Tây Bắc (T1)' },
        { floor: 0, x: 48.5, y: 30.5, name: 'Cổ Thụ Đông Nam (T1)' },
        { floor: 0, x: 48.5, y: 7.5, name: 'Lều Thầy Mo (T1)' },
        { floor: 0, x: 7.5, y: 30.5, name: 'Bãi Đá Thiêng (T1)' }
      ],
      altarF2: [
        { floor: 1, x: 27.5, y: 18.5, name: 'Gác Mái Dinh Săn (T2)' },
        { floor: 1, x: 8.5, y: 8.5, name: 'Nhà Cây Tây Bắc (T2)' }
      ],
      wardenSpawn: [27.5, 19.5]
    }
  ];

  // Build 48 unique 4v1 maps (12 architectures x 4 atmospheric editions!)
  const RITUAL_MAPS = [];
  const COLOR_KEYS = [
    'floorA', 'floorB', 'woodA', 'woodB', 'yardA', 'yardB',
    'wallTop', 'wallFront', 'f2FloorA', 'f2FloorB', 'f2WoodA', 'f2WoodB',
    'f2WallTop', 'f2WallFront', 'bushColor', 'bushHi', 'mudColor'
  ];

  const EDITIONS = [
    {
      suffix: '',
      tag: 'Đêm Sương',
      badge: '🌫️ Sương Mù',
      weather: 'mist',
      tint: null,
      tintAmt: 0,
      coverDelta: 0
    },
    {
      suffix: ' • Huyết Nguyệt',
      tag: 'Huyết Nguyệt',
      badge: '🩸 Trăng Máu',
      weather: 'blood',
      tint: '#6e0d16',
      tintAmt: 0.34,
      fogColor: 'rgba(20, 2, 6, 0.90)',
      ambientTint: 'rgba(105, 8, 18, 0.18)',
      lanternColor: '#ff3d00',
      altarGlow: '#ff5252',
      coverDelta: 4
    },
    {
      suffix: ' • Bão Giông',
      tag: 'Bão Giông',
      badge: '⛈️ Sấm Chớp',
      weather: 'storm',
      tint: '#0d2240',
      tintAmt: 0.34,
      fogColor: 'rgba(4, 9, 20, 0.91)',
      ambientTint: 'rgba(12, 32, 62, 0.18)',
      lanternColor: '#82b1ff',
      altarGlow: '#40c4ff',
      coverDelta: 6
    },
    {
      suffix: ' • Âm Giới',
      tag: 'Âm Giới',
      badge: '❄️ Tuyết / Ma Trơi',
      weather: 'auto', // Uses arch.altWeather ('snow' or 'spirit')
      tint: '#244048',
      tintAmt: 0.32,
      fogColor: 'rgba(6, 14, 18, 0.90)',
      ambientTint: 'rgba(18, 48, 56, 0.17)',
      lanternColor: '#69f0ae',
      altarGlow: '#80deea',
      coverDelta: 2
    }
  ];

  ARCHETYPES.forEach((base) => {
    EDITIONS.forEach((ed, ei) => {
      const weather = ed.weather === 'auto' ? (base.altWeather || 'spirit') : ed.weather;
      const isSnow = weather === 'snow';
      const suffix = ei === 3 ? (isSnow ? ' • Tuyết Tang' : ' • Ma Trơi') : ed.suffix;
      const badge = ei === 3 ? (isSnow ? '❄️ Tuyết Tang' : '👻 Ma Trơi') : ed.badge;
      const tint = ei === 3 ? (isSnow ? '#8ea6bd' : '#13403c') : ed.tint;
      const tintAmt = ei === 3 ? (isSnow ? 0.30 : 0.34) : ed.tintAmt;

      const m = Object.assign({}, base, {
        id: ei === 0 ? base.arch : `${base.arch}_${ei}`,
        arch: base.arch,
        edition: ei,
        name: `${base.name}${suffix}`,
        shortName: `${base.short}${ei === 0 ? '' : ' • ' + (ei === 3 ? (isSnow ? 'Tuyết' : 'Ma Trơi') : ed.tag)}`,
        weather,
        weatherBadge: badge,
        cover: 14 + ed.coverDelta
      });

      if (tint && tintAmt > 0) {
        COLOR_KEYS.forEach((k) => {
          m[k] = mixHex(base[k], tint, tintAmt);
        });
      }
      if (ed.fogColor) m.fogColor = isSnow ? 'rgba(10, 15, 24, 0.89)' : ed.fogColor;
      if (ed.ambientTint) m.ambientTint = isSnow ? 'rgba(120, 165, 210, 0.11)' : ed.ambientTint;
      if (ed.lanternColor) m.lanternColor = isSnow ? '#b3e5fc' : ed.lanternColor;
      if (ed.altarGlow) m.altarGlow = isSnow ? '#80d8ff' : ed.altarGlow;

      RITUAL_MAPS.push(m);
    });
  });

  const ROLE_BY_ID = {};
  RUNNER_ROLES.forEach(r => { ROLE_BY_ID[r.id] = r; });

  const WARDEN_BY_ID = {};
  WARDENS.forEach(w => { WARDEN_BY_ID[w.id] = w; });

  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function bfsRitual(grid, sx, sy) {
    const rows = grid.length;
    const cols = grid[0].length;
    const dist = Array.from({ length: rows }, () => new Int16Array(cols).fill(999));
    const q = [];
    if (!grid[sy] || grid[sy][sx] === RTILES.WALL || grid[sy][sx] === RTILES.GATE_TILE) {
      return { dist, cells: q };
    }
    dist[sy][sx] = 0;
    q.push([sx, sy]);
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i];
      const nd = dist[y][x] + 1;
      for (let d = 0; d < 4; d++) {
        const nx = x + DIRS[d][0];
        const ny = y + DIRS[d][1];
        if (nx >= 0 && ny >= 0 && nx < cols && ny < rows) {
          const t = grid[ny][nx];
          if (t !== RTILES.WALL && t !== RTILES.GATE_TILE && dist[ny][nx] > nd) {
            dist[ny][nx] = nd;
            q.push([nx, ny]);
          }
        }
      }
    }
    return { dist, cells: q };
  }

  function carveRect(grid, x1, y1, x2, y2, tile) {
    for (let y = y1; y <= y2; y++) {
      for (let x = x1; x <= x2; x++) {
        if (y > 0 && y < RCFG.ROWS - 1 && x > 0 && x < RCFG.COLS - 1) {
          grid[y][x] = tile;
        }
      }
    }
  }

  function buildRoomWalls(grid, x1, y1, x2, y2, doors, floorTile) {
    const ft = floorTile !== undefined ? floorTile : RTILES.WOOD;
    for (let x = x1; x <= x2; x++) {
      if (y1 > 0 && y1 < RCFG.ROWS - 1 && x > 0 && x < RCFG.COLS - 1) grid[y1][x] = RTILES.WALL;
      if (y2 > 0 && y2 < RCFG.ROWS - 1 && x > 0 && x < RCFG.COLS - 1) grid[y2][x] = RTILES.WALL;
    }
    for (let y = y1; y <= y2; y++) {
      if (y > 0 && y < RCFG.ROWS - 1 && x1 > 0 && x1 < RCFG.COLS - 1) grid[y][x1] = RTILES.WALL;
      if (y > 0 && y < RCFG.ROWS - 1 && x2 > 0 && x2 < RCFG.COLS - 1) grid[y][x2] = RTILES.WALL;
    }
    carveRect(grid, x1 + 1, y1 + 1, x2 - 1, y2 - 1, ft);
    for (const [dx, dy] of doors) {
      if (dy > 0 && dy < RCFG.ROWS - 1 && dx > 0 && dx < RCFG.COLS - 1) {
        grid[dy][dx] = ft;
        if (dx === x1 || dx === x2) {
          if (dy + 1 < y2) grid[dy + 1][dx] = ft;
        } else {
          if (dx + 1 < x2) grid[dy][dx + 1] = ft;
        }
      }
    }
  }

  function setPillars(grid, pts) {
    for (const [px, py] of pts) {
      if (py > 1 && py < RCFG.ROWS - 2 && px > 1 && px < RCFG.COLS - 2) {
        grid[py][px] = RTILES.WALL;
      }
    }
  }

  function ensureConnected(grid, anchorX, anchorY, targets, floorTile) {
    const COLS = RCFG.COLS, ROWS = RCFG.ROWS;
    const ft = floorTile !== undefined ? floorTile : RTILES.FLOOR;
    grid[anchorY][anchorX] = ft;
    for (const [tx, ty] of targets) {
      const cx = RN.clamp(Math.floor(tx), 1, COLS - 2);
      const cy = RN.clamp(Math.floor(ty), 1, ROWS - 2);
      if (grid[cy][cx] === RTILES.WALL) grid[cy][cx] = ft;
      const check = bfsRitual(grid, anchorX, anchorY);
      if (check.dist[cy][cx] < 999) continue;
      // Carve an L-shaped 2-tile walkway directly to anchor
      let x = cx, y = cy;
      while (x !== anchorX) {
        grid[y][x] = ft;
        if (y + 1 < ROWS - 1 && grid[y + 1][x] === RTILES.WALL) grid[y + 1][x] = ft;
        x += Math.sign(anchorX - x);
      }
      while (y !== anchorY) {
        grid[y][x] = ft;
        if (x + 1 < COLS - 1 && grid[y][x + 1] === RTILES.WALL) grid[y][x + 1] = ft;
        y += Math.sign(anchorY - y);
      }
    }
  }

  // ==================== 12 UNIQUE 2-FLOOR ARCHITECTURAL GENERATORS ====================
  function buildArchitecture(arch, grid, grid2, rng) {
    const COLS = RCFG.COLS, ROWS = RCFG.ROWS;

    switch (arch) {
      case 'nha_co': {
        // Floor 1: Grand Ancestral Courtyard & 6 surrounding halls
        carveRect(grid, 17, 12, 38, 25, RTILES.COURTYARD);
        buildRoomWalls(grid, 15, 3, 40, 10, [[20, 10], [34, 10], [15, 6], [40, 6], [27, 3]]);
        buildRoomWalls(grid, 3, 3, 12, 14, [[12, 7], [12, 11], [7, 14]]);
        buildRoomWalls(grid, 3, 21, 13, 34, [[13, 25], [13, 30], [7, 21]]);
        buildRoomWalls(grid, 43, 3, 52, 14, [[43, 7], [43, 11], [47, 14]]);
        buildRoomWalls(grid, 42, 21, 52, 34, [[42, 25], [42, 30], [47, 21]]);
        buildRoomWalls(grid, 17, 28, 38, 34, [[22, 28], [32, 28], [17, 31], [38, 31]]);
        setPillars(grid, [[21, 15], [22, 15], [33, 15], [34, 15], [21, 22], [22, 22], [33, 22], [34, 22], [27, 18], [28, 18], [8, 17], [47, 17]]);

        // Floor 2: Courtyard skylight balcony + attic rooms
        carveRect(grid2, 16, 11, 39, 26, RTILES.FLOOR);
        buildRoomWalls(grid2, 21, 14, 34, 23, [[27, 14], [27, 23], [21, 18], [34, 18]], RTILES.WOOD);
        buildRoomWalls(grid2, 3, 3, 15, 14, [[15, 7], [9, 14]]);
        buildRoomWalls(grid2, 40, 3, 52, 14, [[40, 7], [46, 14]]);
        buildRoomWalls(grid2, 3, 22, 15, 34, [[15, 27], [9, 22]]);
        buildRoomWalls(grid2, 40, 22, 52, 34, [[40, 27], [46, 22]]);
        buildRoomWalls(grid2, 19, 3, 36, 9, [[27, 9], [19, 6], [36, 6]]);
        buildRoomWalls(grid2, 19, 28, 36, 34, [[27, 28], [19, 31], [36, 31]]);
        break;
      }

      case 'den_mieu': {
        carveRect(grid, 18, 12, 37, 25, RTILES.COURTYARD);
        buildRoomWalls(grid, 21, 13, 34, 24, [[27, 13], [27, 24], [21, 18], [34, 18]]);
        buildRoomWalls(grid, 3, 3, 14, 12, [[14, 7], [8, 12]]);
        buildRoomWalls(grid, 41, 3, 52, 12, [[41, 7], [46, 12]]);
        buildRoomWalls(grid, 3, 25, 14, 34, [[14, 29], [8, 25]]);
        buildRoomWalls(grid, 41, 25, 52, 34, [[41, 29], [46, 25]]);
        buildRoomWalls(grid, 20, 4, 35, 9, [[20, 6], [35, 6], [27, 9]]);
        buildRoomWalls(grid, 20, 28, 35, 33, [[20, 30], [35, 30], [27, 28]]);
        setPillars(grid, [[10, 17], [10, 18], [10, 19], [45, 17], [45, 18], [45, 19], [17, 11], [38, 11], [17, 26], [38, 26], [6, 18], [49, 18]]);

        carveRect(grid2, 16, 10, 39, 27, RTILES.FLOOR);
        buildRoomWalls(grid2, 20, 12, 35, 25, [[27, 12], [27, 25], [20, 18], [35, 18]]);
        buildRoomWalls(grid2, 4, 4, 15, 14, [[15, 8], [10, 14]]);
        buildRoomWalls(grid2, 40, 4, 51, 14, [[40, 8], [45, 14]]);
        buildRoomWalls(grid2, 4, 23, 15, 33, [[15, 28], [10, 23]]);
        buildRoomWalls(grid2, 40, 23, 51, 33, [[40, 28], [45, 23]]);
        setPillars(grid2, [[27, 5], [28, 5], [27, 32], [28, 32], [9, 18], [46, 18]]);
        break;
      }

      case 'benh_vien': {
        // Cross corridors + 6 interconnected hospital wards + OR + Morgue
        carveRect(grid, 2, 16, 53, 21, RTILES.COURTYARD);
        carveRect(grid, 24, 2, 31, 35, RTILES.COURTYARD);
        buildRoomWalls(grid, 3, 3, 14, 14, [[14, 8], [8, 14]], RTILES.WOOD);
        buildRoomWalls(grid, 14, 3, 23, 14, [[14, 8], [18, 14], [23, 8]], RTILES.WOOD);
        buildRoomWalls(grid, 32, 3, 42, 14, [[32, 8], [37, 14], [42, 8]], RTILES.WOOD);
        buildRoomWalls(grid, 42, 3, 52, 14, [[42, 8], [47, 14]], RTILES.WOOD);
        buildRoomWalls(grid, 3, 23, 14, 34, [[14, 28], [8, 23]], RTILES.WOOD);
        buildRoomWalls(grid, 14, 23, 23, 34, [[14, 28], [18, 23], [23, 28]], RTILES.WOOD);
        buildRoomWalls(grid, 32, 23, 42, 34, [[32, 28], [37, 23], [42, 28]], RTILES.WOOD);
        buildRoomWalls(grid, 42, 23, 52, 34, [[42, 28], [47, 23]], RTILES.WOOD);
        setPillars(grid, [[27, 14], [28, 14], [27, 23], [28, 23], [18, 18], [37, 18]]);

        // Floor 2: Psychiatric ring & central nursing station
        carveRect(grid2, 2, 2, 53, 35, RTILES.FLOOR);
        buildRoomWalls(grid2, 22, 14, 33, 23, [[27, 14], [27, 23], [22, 18], [33, 18]], RTILES.COURTYARD);
        for (let i = 0; i < 4; i++) {
          const x1 = 4 + i * 12;
          buildRoomWalls(grid2, x1, 3, x1 + 10, 11, [[x1 + 5, 11], [x1 + 10, 7]], RTILES.WOOD);
          buildRoomWalls(grid2, x1, 26, x1 + 10, 34, [[x1 + 5, 26], [x1 + 10, 30]], RTILES.WOOD);
        }
        setPillars(grid2, [[10, 18], [45, 18], [17, 15], [38, 15], [17, 22], [38, 22]]);
        break;
      }

      case 'truong_hoc': {
        // Central schoolyard + West/East 3-classroom blocks + North library + South canteen
        carveRect(grid, 16, 11, 39, 26, RTILES.COURTYARD);
        buildRoomWalls(grid, 3, 4, 13, 12, [[13, 8], [8, 12]]);
        buildRoomWalls(grid, 3, 14, 13, 22, [[13, 18], [8, 14], [8, 22]]);
        buildRoomWalls(grid, 3, 24, 13, 33, [[13, 28], [8, 24]]);
        buildRoomWalls(grid, 42, 4, 52, 12, [[42, 8], [47, 12]]);
        buildRoomWalls(grid, 42, 14, 52, 22, [[42, 18], [47, 14], [47, 22]]);
        buildRoomWalls(grid, 42, 24, 52, 33, [[42, 28], [47, 24]]);
        buildRoomWalls(grid, 17, 3, 38, 9, [[22, 9], [33, 9], [17, 6], [38, 6]]);
        buildRoomWalls(grid, 17, 28, 38, 34, [[22, 28], [33, 28], [17, 31], [38, 31]]);
        // Basketball hoops / flag platform cover in courtyard
        setPillars(grid, [[22, 16], [22, 21], [33, 16], [33, 21], [27, 15], [28, 15], [27, 22], [28, 22]]);

        // Floor 2: Upper school labs + open balcony walkways
        carveRect(grid2, 15, 11, 40, 26, RTILES.COURTYARD);
        buildRoomWalls(grid2, 17, 3, 38, 10, [[22, 10], [33, 10], [17, 6], [38, 6]]);
        buildRoomWalls(grid2, 3, 3, 13, 15, [[13, 9], [8, 15]]);
        buildRoomWalls(grid2, 3, 22, 13, 34, [[13, 28], [8, 22]]);
        buildRoomWalls(grid2, 42, 3, 52, 15, [[42, 9], [47, 15]]);
        buildRoomWalls(grid2, 42, 22, 52, 34, [[42, 28], [47, 22]]);
        buildRoomWalls(grid2, 18, 28, 37, 34, [[27, 28], [18, 31], [37, 31]]);
        // Central skylight wall ring with 4 bridge gates
        buildRoomWalls(grid2, 22, 15, 33, 22, [[27, 15], [27, 22], [22, 18], [33, 18]], RTILES.FLOOR);
        break;
      }

      case 'khach_san': {
        // Grand reception atrium + symmetrical hotel rooms with connecting suite doors
        carveRect(grid, 18, 13, 37, 24, RTILES.COURTYARD);
        buildRoomWalls(grid, 16, 3, 39, 10, [[21, 10], [34, 10], [16, 6], [39, 6]]);
        buildRoomWalls(grid, 16, 27, 39, 34, [[21, 27], [34, 27], [16, 30], [39, 30]]);
        // 4 West suites & 4 East suites
        [[3, 13], [42, 52]].forEach(([x1, x2], side) => {
          const hallX = side === 0 ? x2 : x1;
          buildRoomWalls(grid, x1, 3, x2, 10, [[hallX, 6], [x1 + 5, 10]]);
          buildRoomWalls(grid, x1, 10, x2, 17, [[hallX, 13], [x1 + 5, 10], [x1 + 5, 17]]);
          buildRoomWalls(grid, x1, 20, x2, 27, [[hallX, 23], [x1 + 5, 27]]);
          buildRoomWalls(grid, x1, 27, x2, 34, [[hallX, 30], [x1 + 5, 27]]);
        });
        setPillars(grid, [[23, 16], [32, 16], [23, 21], [32, 21], [27, 15], [28, 15]]);

        // Floor 2: Penthouse suites & mezzanine ring
        carveRect(grid2, 15, 12, 40, 25, RTILES.FLOOR);
        buildRoomWalls(grid2, 16, 3, 39, 10, [[22, 10], [33, 10], [16, 6], [39, 6]]);
        buildRoomWalls(grid2, 16, 27, 39, 34, [[22, 27], [33, 27], [16, 30], [39, 30]]);
        buildRoomWalls(grid2, 3, 4, 13, 16, [[13, 10], [8, 16]]);
        buildRoomWalls(grid2, 3, 21, 13, 33, [[13, 27], [8, 21]]);
        buildRoomWalls(grid2, 42, 4, 52, 16, [[42, 10], [47, 16]]);
        buildRoomWalls(grid2, 42, 21, 52, 33, [[42, 27], [47, 21]]);
        setPillars(grid2, [[22, 15], [23, 15], [32, 15], [33, 15], [22, 22], [23, 22], [32, 22], [33, 22]]);
        break;
      }

      case 'nghia_trang': {
        // Central chapel + 4 corner crypts + staggered tomb rows creating weaving chase loops!
        carveRect(grid, 2, 2, 53, 35, RTILES.FLOOR);
        buildRoomWalls(grid, 22, 13, 33, 24, [[27, 13], [27, 24], [22, 18], [33, 18]], RTILES.COURTYARD);
        buildRoomWalls(grid, 3, 3, 13, 12, [[13, 7], [8, 12]], RTILES.COURTYARD);
        buildRoomWalls(grid, 42, 3, 52, 12, [[42, 7], [47, 12]], RTILES.COURTYARD);
        buildRoomWalls(grid, 3, 25, 13, 34, [[13, 29], [8, 25]], RTILES.COURTYARD);
        buildRoomWalls(grid, 42, 25, 52, 34, [[42, 29], [47, 25]], RTILES.COURTYARD);
        // Staggered stone graves & mausoleum walls
        const tombs = [];
        for (let y = 5; y <= 32; y += 5) {
          for (let x = 16; x <= 39; x += 6) {
            if (x >= 20 && x <= 35 && y >= 11 && y <= 26) continue;
            tombs.push([x, y], [x + 1, y]);
          }
        }
        for (let y = 15; y <= 22; y += 3) {
          tombs.push([6, y], [7, y], [48, y], [49, y]);
        }
        setPillars(grid, tombs);

        // Floor 2: Upper Ossuary Crypts & Catacomb Chambers
        carveRect(grid2, 2, 2, 53, 35, RTILES.COURTYARD);
        buildRoomWalls(grid2, 21, 13, 34, 24, [[27, 13], [27, 24], [21, 18], [34, 18]], RTILES.WOOD);
        buildRoomWalls(grid2, 17, 3, 38, 10, [[22, 10], [33, 10], [17, 6], [38, 6]], RTILES.WOOD);
        buildRoomWalls(grid2, 17, 27, 38, 34, [[22, 27], [33, 27], [17, 30], [38, 30]], RTILES.WOOD);
        buildRoomWalls(grid2, 4, 5, 14, 15, [[14, 10], [9, 15]], RTILES.WOOD);
        buildRoomWalls(grid2, 41, 5, 51, 15, [[41, 10], [46, 15]], RTILES.WOOD);
        buildRoomWalls(grid2, 4, 22, 14, 32, [[14, 27], [9, 22]], RTILES.WOOD);
        buildRoomWalls(grid2, 41, 22, 51, 32, [[41, 27], [46, 22]], RTILES.WOOD);
        break;
      }

      case 'nha_may': {
        // Industrial loom bays + 4 corner workshops
        carveRect(grid, 2, 2, 53, 35, RTILES.FLOOR);
        buildRoomWalls(grid, 3, 3, 14, 12, [[14, 7], [8, 12]], RTILES.COURTYARD);
        buildRoomWalls(grid, 41, 3, 52, 12, [[41, 7], [46, 12]], RTILES.COURTYARD);
        buildRoomWalls(grid, 3, 25, 14, 34, [[14, 29], [8, 25]], RTILES.COURTYARD);
        buildRoomWalls(grid, 41, 25, 52, 34, [[41, 29], [46, 25]], RTILES.COURTYARD);
        // Parallel heavy loom machinery blocks (easy loops around every row!)
        const machines = [];
        [7, 13, 24, 30].forEach(y => {
          for (let x = 18; x <= 37; x++) {
            if (x === 24 || x === 25 || x === 30 || x === 31) continue;
            machines.push([x, y]);
          }
        });
        [18, 37].forEach(x => {
          for (let y = 16; y <= 21; y++) {
            if (y === 18 || y === 19) continue;
            machines.push([x, y]);
          }
        });
        setPillars(grid, machines);

        // Floor 2: Steel catwalk loops + Central Control Tower + 4 Crane Decks
        carveRect(grid2, 2, 2, 53, 35, RTILES.WOOD);
        buildRoomWalls(grid2, 22, 14, 33, 23, [[27, 14], [27, 23], [22, 18], [33, 18]], RTILES.COURTYARD);
        buildRoomWalls(grid2, 4, 4, 14, 14, [[14, 9], [9, 14]], RTILES.COURTYARD);
        buildRoomWalls(grid2, 41, 4, 51, 14, [[41, 9], [46, 14]], RTILES.COURTYARD);
        buildRoomWalls(grid2, 4, 23, 14, 33, [[14, 28], [9, 23]], RTILES.COURTYARD);
        buildRoomWalls(grid2, 41, 23, 51, 33, [[41, 28], [46, 23]], RTILES.COURTYARD);
        // Open abyssal machinery shafts (walls) forcing exciting catwalk bridges
        setPillars(grid2, [
          [18, 7], [19, 7], [20, 7], [35, 7], [36, 7], [37, 7],
          [18, 30], [19, 30], [20, 30], [35, 30], [36, 30], [37, 30],
          [18, 18], [18, 19], [37, 18], [37, 19]
        ]);
        break;
      }

      case 'thanh_co': {
        // Concentric stone citadel: outer bailey, inner fortress ring, central keep, 4 watchtowers
        carveRect(grid, 2, 2, 53, 35, RTILES.COURTYARD);
        // 4 Corner Watchtowers
        buildRoomWalls(grid, 3, 3, 12, 11, [[12, 7], [7, 11]], RTILES.WOOD);
        buildRoomWalls(grid, 43, 3, 52, 11, [[43, 7], [48, 11]], RTILES.WOOD);
        buildRoomWalls(grid, 3, 26, 12, 34, [[12, 30], [7, 26]], RTILES.WOOD);
        buildRoomWalls(grid, 43, 26, 52, 34, [[43, 30], [48, 26]], RTILES.WOOD);
        // Inner Fortress Curtain Wall with 8 wide arches
        buildRoomWalls(grid, 15, 7, 40, 30, [
          [21, 7], [34, 7], [21, 30], [34, 30],
          [15, 13], [15, 24], [40, 13], [40, 24]
        ], RTILES.FLOOR);
        // Central Royal Keep
        buildRoomWalls(grid, 22, 14, 33, 23, [[27, 14], [27, 23], [22, 18], [33, 18]], RTILES.WOOD);

        // Floor 2: Citadel Battlements & Central Flag Keep
        carveRect(grid2, 2, 2, 53, 35, RTILES.COURTYARD);
        buildRoomWalls(grid2, 21, 13, 34, 24, [[27, 13], [27, 24], [21, 18], [34, 18]], RTILES.WOOD);
        buildRoomWalls(grid2, 10, 8, 45, 29, [
          [27, 8], [27, 29], [10, 18], [45, 18],
          [17, 8], [38, 8], [17, 29], [38, 29]
        ], RTILES.FLOOR);
        // Re-apply inner keep cleanly inside the ring
        buildRoomWalls(grid2, 21, 13, 34, 24, [[27, 13], [27, 24], [21, 18], [34, 18]], RTILES.WOOD);
        break;
      }

      case 'ga_tau': {
        // Midnight Train Station: North ticket hall, 2 traversable haunted trains, South depot
        carveRect(grid, 2, 2, 53, 35, RTILES.COURTYARD);
        buildRoomWalls(grid, 14, 3, 41, 9, [[20, 9], [35, 9], [14, 6], [41, 6]], RTILES.WOOD);
        buildRoomWalls(grid, 14, 28, 41, 34, [[20, 28], [35, 28], [14, 31], [41, 31]], RTILES.WOOD);
        // Train 1 (North track, 3 connected railcars you can juke through!)
        buildRoomWalls(grid, 4, 13, 18, 17, [[4, 15], [18, 15], [10, 13], [10, 17]], RTILES.WOOD);
        buildRoomWalls(grid, 20, 13, 35, 17, [[20, 15], [35, 15], [27, 13], [27, 17]], RTILES.WOOD);
        buildRoomWalls(grid, 37, 13, 51, 17, [[37, 15], [51, 15], [44, 13], [44, 17]], RTILES.WOOD);
        // Train 2 (South track, 3 connected railcars!)
        buildRoomWalls(grid, 4, 20, 18, 24, [[4, 22], [18, 22], [10, 20], [10, 24]], RTILES.WOOD);
        buildRoomWalls(grid, 20, 20, 35, 24, [[20, 22], [35, 22], [27, 20], [27, 24]], RTILES.WOOD);
        buildRoomWalls(grid, 37, 20, 51, 24, [[37, 22], [51, 22], [44, 20], [44, 24]], RTILES.WOOD);

        // Floor 2: Elevated Station Overpass & Signal Tower
        carveRect(grid2, 2, 2, 53, 35, RTILES.FLOOR);
        buildRoomWalls(grid2, 22, 13, 33, 24, [[27, 13], [27, 24], [22, 18], [33, 18]], RTILES.COURTYARD);
        buildRoomWalls(grid2, 4, 4, 16, 12, [[16, 8], [10, 12]], RTILES.WOOD);
        buildRoomWalls(grid2, 39, 4, 51, 12, [[39, 8], [45, 12]], RTILES.WOOD);
        buildRoomWalls(grid2, 4, 25, 16, 33, [[16, 29], [10, 25]], RTILES.WOOD);
        buildRoomWalls(grid2, 39, 25, 51, 33, [[39, 29], [45, 25]], RTILES.WOOD);
        setPillars(grid2, [[19, 10], [36, 10], [19, 27], [36, 27], [8, 15], [8, 22], [47, 15], [47, 22]]);
        break;
      }

      case 'nha_hat': {
        // Grand Opera House: North Stage + Backstage + Auditorium seating aisles + Foyer
        carveRect(grid, 14, 11, 41, 27, RTILES.COURTYARD);
        buildRoomWalls(grid, 15, 3, 40, 10, [[20, 10], [34, 10], [15, 6], [40, 6]], RTILES.WOOD); // Grand Stage
        buildRoomWalls(grid, 3, 3, 12, 14, [[12, 8], [7, 14]], RTILES.WOOD); // Dressing Rooms W
        buildRoomWalls(grid, 43, 3, 52, 14, [[43, 8], [48, 14]], RTILES.WOOD); // Dressing Rooms E
        buildRoomWalls(grid, 3, 22, 12, 34, [[12, 28], [7, 22]], RTILES.WOOD); // Lobby W
        buildRoomWalls(grid, 43, 22, 52, 34, [[43, 28], [48, 22]], RTILES.WOOD); // Prop Storage E
        buildRoomWalls(grid, 16, 29, 39, 34, [[22, 29], [33, 29], [16, 31], [39, 31]], RTILES.WOOD); // Entrance Foyer
        // Auditorium Velvet Seating Rows (with 3 wide aisles!)
        const seats = [];
        [14, 17, 21, 24].forEach(y => {
          for (let x = 18; x <= 37; x++) {
            if (x === 23 || x === 24 || x === 27 || x === 28 || x === 31 || x === 32) continue;
            seats.push([x, y]);
          }
        });
        setPillars(grid, seats);

        // Floor 2: VIP Opera Balcony Boxes + Stage Lighting Catwalk + Projection Booth
        carveRect(grid2, 15, 11, 40, 27, RTILES.FLOOR);
        buildRoomWalls(grid2, 16, 3, 39, 10, [[22, 10], [33, 10], [16, 6], [39, 6]], RTILES.WOOD);
        buildRoomWalls(grid2, 16, 28, 39, 34, [[22, 28], [33, 28], [16, 31], [39, 31]], RTILES.WOOD);
        buildRoomWalls(grid2, 3, 5, 13, 16, [[13, 10], [8, 16]], RTILES.WOOD);
        buildRoomWalls(grid2, 3, 21, 13, 32, [[13, 26], [8, 21]], RTILES.WOOD);
        buildRoomWalls(grid2, 42, 5, 52, 16, [[42, 10], [47, 16]], RTILES.WOOD);
        buildRoomWalls(grid2, 42, 21, 52, 32, [[42, 26], [47, 21]], RTILES.WOOD);
        // Chandelier pit railings
        buildRoomWalls(grid2, 22, 15, 33, 23, [[27, 15], [27, 23], [22, 18], [33, 18]], RTILES.COURTYARD);
        break;
      }

      case 'chung_cu': {
        // Old Apartment Block: Central lightwell courtyard + ring corridor + 8 exterior apartment units
        carveRect(grid, 17, 12, 38, 25, RTILES.COURTYARD);
        // 8 Apartments wrapping around perimeter
        buildRoomWalls(grid, 3, 3, 14, 13, [[14, 8], [8, 13]], RTILES.WOOD);
        buildRoomWalls(grid, 16, 3, 26, 10, [[21, 10], [16, 6]], RTILES.WOOD);
        buildRoomWalls(grid, 29, 3, 39, 10, [[34, 10], [39, 6]], RTILES.WOOD);
        buildRoomWalls(grid, 41, 3, 52, 13, [[41, 8], [46, 13]], RTILES.WOOD);
        buildRoomWalls(grid, 3, 24, 14, 34, [[14, 29], [8, 24]], RTILES.WOOD);
        buildRoomWalls(grid, 16, 27, 26, 34, [[21, 27], [16, 30]], RTILES.WOOD);
        buildRoomWalls(grid, 29, 27, 39, 34, [[34, 27], [39, 30]], RTILES.WOOD);
        buildRoomWalls(grid, 41, 24, 52, 34, [[41, 29], [46, 24]], RTILES.WOOD);
        // Courtyard concrete planters & bike shed pillars
        setPillars(grid, [[21, 15], [22, 15], [33, 15], [34, 15], [21, 22], [22, 22], [33, 22], [34, 22], [27, 18], [28, 18]]);

        // Floor 2: Breached-wall interconnected apartments around airwell!
        carveRect(grid2, 16, 11, 39, 26, RTILES.FLOOR);
        buildRoomWalls(grid2, 3, 3, 14, 14, [[14, 8], [8, 14]], RTILES.WOOD);
        buildRoomWalls(grid2, 14, 3, 26, 10, [[14, 6], [20, 10], [26, 6]], RTILES.WOOD);
        buildRoomWalls(grid2, 29, 3, 41, 10, [[29, 6], [35, 10], [41, 6]], RTILES.WOOD);
        buildRoomWalls(grid2, 41, 3, 52, 14, [[41, 8], [46, 14]], RTILES.WOOD);
        buildRoomWalls(grid2, 3, 23, 14, 34, [[14, 28], [8, 23]], RTILES.WOOD);
        buildRoomWalls(grid2, 14, 27, 26, 34, [[14, 30], [20, 27], [26, 30]], RTILES.WOOD);
        buildRoomWalls(grid2, 29, 27, 41, 34, [[29, 30], [35, 27], [41, 30]], RTILES.WOOD);
        buildRoomWalls(grid2, 41, 23, 52, 34, [[41, 28], [46, 23]], RTILES.WOOD);
        buildRoomWalls(grid2, 22, 15, 33, 22, [[27, 15], [27, 22], [22, 18], [33, 18]], RTILES.COURTYARD);
        break;
      }

      case 'rung_thieng': {
        // Cursed Forest & Hunting Lodge: Central Lodge + 4 Cabins + Organic Ancient Tree Groves
        carveRect(grid, 2, 2, 53, 35, RTILES.FLOOR);
        buildRoomWalls(grid, 20, 13, 35, 24, [[27, 13], [27, 24], [20, 18], [35, 18]], RTILES.WOOD);
        buildRoomWalls(grid, 3, 3, 12, 11, [[12, 7], [7, 11]], RTILES.WOOD);
        buildRoomWalls(grid, 43, 3, 52, 11, [[43, 7], [48, 11]], RTILES.WOOD);
        buildRoomWalls(grid, 3, 26, 12, 34, [[12, 30], [7, 26]], RTILES.WOOD);
        buildRoomWalls(grid, 43, 26, 52, 34, [[43, 30], [48, 26]], RTILES.WOOD);
        // Sculpted ancient tree clusters forming atmospheric forest lanes
        const groves = [
          [16, 6], [17, 6], [16, 7], [38, 6], [39, 6], [39, 7],
          [16, 30], [17, 30], [16, 31], [38, 30], [39, 30], [39, 31],
          [7, 16], [8, 16], [7, 17], [7, 21], [8, 21],
          [47, 16], [48, 16], [48, 17], [47, 21], [48, 21],
          [24, 6], [25, 6], [30, 6], [31, 6], [24, 31], [25, 31], [30, 31], [31, 31]
        ];
        setPillars(grid, groves);

        // Floor 2: Hunting Lodge Attic + 4 Treetop Watch Platforms linked by wooden bridges!
        carveRect(grid2, 2, 2, 53, 35, RTILES.FLOOR);
        buildRoomWalls(grid2, 20, 13, 35, 24, [[27, 13], [27, 24], [20, 18], [35, 18]], RTILES.WOOD);
        buildRoomWalls(grid2, 4, 4, 14, 13, [[14, 8], [9, 13]], RTILES.WOOD);
        buildRoomWalls(grid2, 41, 4, 51, 13, [[41, 8], [46, 13]], RTILES.WOOD);
        buildRoomWalls(grid2, 4, 24, 14, 33, [[14, 28], [9, 24]], RTILES.WOOD);
        buildRoomWalls(grid2, 41, 24, 51, 33, [[41, 28], [46, 24]], RTILES.WOOD);
        // Wooden canopy walkways across Floor 2
        carveRect(grid2, 14, 17, 20, 20, RTILES.WOOD);
        carveRect(grid2, 35, 17, 41, 20, RTILES.WOOD);
        carveRect(grid2, 26, 4, 29, 13, RTILES.WOOD);
        carveRect(grid2, 26, 24, 29, 33, RTILES.WOOD);
        setPillars(grid2, [[17, 10], [38, 10], [17, 27], [38, 27], [10, 17], [45, 17], [10, 20], [45, 20]]);
        break;
      }

      default:
        buildArchitecture('nha_co', grid, grid2, rng);
        break;
    }

    // Subtle seeded cover pillars in wide open areas so no two runs feel identical!
    const extraCandidates = [];
    for (let y = 3; y < ROWS - 3; y++) {
      for (let x = 3; x < COLS - 3; x++) {
        if (grid[y][x] === RTILES.FLOOR && rng() < 0.032) {
          let wallsAround = 0;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (grid[y + dy][x + dx] === RTILES.WALL) wallsAround++;
            }
          }
          if (wallsAround === 0) extraCandidates.push([x, y]);
        }
      }
    }
    for (const [ex, ey] of extraCandidates.slice(0, 12)) {
      grid[ey][ex] = RTILES.WALL;
    }
  }

  function generateRitualMap(mapIdx, seed) {
    const COLS = RCFG.COLS;
    const ROWS = RCFG.ROWS;
    const safeIdx = ((mapIdx || 0) % RITUAL_MAPS.length + RITUAL_MAPS.length) % RITUAL_MAPS.length;
    const theme = RITUAL_MAPS[safeIdx];
    const rng = RN.seededRng(seed || 12345);

    const grid = Array.from({ length: ROWS }, (_, y) =>
      Array.from({ length: COLS }, (_, x) =>
        (x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1) ? RTILES.WALL : RTILES.FLOOR
      )
    );
    const grid2 = Array.from({ length: ROWS }, (_, y) =>
      Array.from({ length: COLS }, (_, x) =>
        (x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1) ? RTILES.WALL : RTILES.WOOD
      )
    );

    buildArchitecture(theme.arch, grid, grid2, rng);

    // Exit Gates (2 gates on Floor 1 — North & South perimeter walls!)
    const gateCol = Math.floor(COLS / 2) - 1; // 27..28
    const gates = [
      { id: 0, floor: 0, x: gateCol + 1, y: 1.5, gx: gateCol, gy: 0, side: 'top', progress: 0, open: false },
      { id: 1, floor: 0, x: gateCol + 1, y: ROWS - 1.5, gx: gateCol, gy: ROWS - 1, side: 'bottom', progress: 0, open: false }
    ];
    for (const g of gates) {
      grid[g.gy][g.gx] = RTILES.GATE_TILE;
      grid[g.gy][g.gx + 1] = RTILES.GATE_TILE;
      const inY = g.side === 'top' ? 1 : ROWS - 2;
      grid[inY][g.gx] = RTILES.COURTYARD;
      grid[inY][g.gx + 1] = RTILES.COURTYARD;
      const inY2 = g.side === 'top' ? 2 : ROWS - 3;
      if (grid[inY2][g.gx] === RTILES.WALL) grid[inY2][g.gx] = RTILES.COURTYARD;
      if (grid[inY2][g.gx + 1] === RTILES.WALL) grid[inY2][g.gx + 1] = RTILES.COURTYARD;
    }

    // 3 Matching Staircases (Floor 1 <-> Floor 2)
    const stairs = [
      { id: 0, x: 14.5, y: 18.5, name: 'Cầu Thang Tây' },
      { id: 1, x: 27.5, y: 11.5, name: 'Cầu Thang Giữa' },
      { id: 2, x: 41.5, y: 18.5, name: 'Cầu Thang Đông' }
    ];
    for (const st of stairs) {
      const sx = Math.floor(st.x), sy = Math.floor(st.y);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = sx + dx, ny = sy + dy;
          if (nx > 1 && ny > 1 && nx < COLS - 2 && ny < ROWS - 2) {
            if (grid[ny][nx] === RTILES.WALL) grid[ny][nx] = RTILES.WOOD;
            if (grid2[ny][nx] === RTILES.WALL) grid2[ny][nx] = RTILES.WOOD;
          }
        }
      }
    }

    // 5 Ritual Altars (3 on Floor 1 + 2 on Floor 2 — +2 more prayer zones!)
    const f1Pool = theme.altarF1;
    const f2Pool = theme.altarF2;
    const dropIdx = Math.floor(rng() * f1Pool.length);
    const chosenF1 = f1Pool.filter((_, idx) => idx !== dropIdx).slice(0, 3);
    const chosenF2 = f2Pool.slice(0, 2);
    const chosenAltars = [...chosenF1, ...chosenF2];

    const altars = [];
    chosenAltars.forEach((a, i) => {
      const targetGrid = a.floor === 1 ? grid2 : grid;
      const ax = Math.floor(a.x), ay = Math.floor(a.y);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = ax + dx, ny = ay + dy;
          if (nx > 1 && ny > 1 && nx < COLS - 2 && ny < ROWS - 2 && targetGrid[ny][nx] === RTILES.WALL) {
            targetGrid[ny][nx] = RTILES.WOOD;
          }
        }
      }
      targetGrid[ay][ax] = RTILES.WOOD;
      altars.push({
        id: i,
        floor: a.floor,
        x: a.x,
        y: a.y,
        name: a.name,
        progress: 0,
        done: false,
        relicsOffered: 0,
        beingWorked: false,
        noiseTimer: 0
      });
    });

    // Spawn Points (all start on Floor 1: Warden center, 4 Runners at 4 far corners!)
    const wardenSpawn = theme.wardenSpawn ? theme.wardenSpawn.slice() : [27.5, 19.5];
    const runnerSpawns = [
      [2.5, 2.5],
      [COLS - 2.5, 2.5],
      [2.5, ROWS - 2.5],
      [COLS - 2.5, ROWS - 2.5]
    ];
    [wardenSpawn, ...runnerSpawns].forEach(([sx, sy]) => {
      const cx = Math.floor(sx), cy = Math.floor(sy);
      grid[cy][cx] = RTILES.FLOOR;
      for (const [dx, dy] of DIRS) {
        const nx = cx + dx, ny = cy + dy;
        if (nx > 0 && ny > 0 && nx < COLS - 1 && ny < ROWS - 1 && grid[ny][nx] === RTILES.WALL) {
          grid[ny][nx] = RTILES.FLOOR;
        }
      }
    });

    // Guarantee 100% reachability across ALL key points on BOTH Floor 1 and Floor 2!
    ensureConnected(
      grid,
      Math.floor(wardenSpawn[0]),
      Math.floor(wardenSpawn[1]),
      [
        ...runnerSpawns,
        ...stairs.map(s => [s.x, s.y]),
        ...altars.filter(a => a.floor === 0).map(a => [a.x, a.y]),
        [gateCol, 1],
        [gateCol, ROWS - 2]
      ],
      RTILES.FLOOR
    );
    ensureConnected(
      grid2,
      Math.floor(stairs[0].x),
      Math.floor(stairs[0].y),
      [
        ...stairs.map(s => [s.x, s.y]),
        ...altars.filter(a => a.floor === 1).map(a => [a.x, a.y])
      ],
      RTILES.WOOD
    );

    const shuffleArr = (arr) => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    };

    const reach0 = bfsRitual(grid, Math.floor(wardenSpawn[0]), Math.floor(wardenSpawn[1]));
    const open0 = shuffleArr(reach0.cells.filter(([x, y]) => {
      const near =
        altars.some(a => a.floor === 0 && Math.hypot(x + 0.5 - a.x, y + 0.5 - a.y) < 2.6) ||
        gates.some(g => Math.hypot(x + 0.5 - g.x, y + 0.5 - g.y) < 2.8) ||
        stairs.some(s => Math.hypot(x + 0.5 - s.x, y + 0.5 - s.y) < 2.4) ||
        [wardenSpawn, ...runnerSpawns].some(([sx, sy]) => Math.hypot(x + 0.5 - sx, y + 0.5 - sy) < 2.6);
      return !near;
    }));

    const reach1 = bfsRitual(grid2, Math.floor(stairs[0].x), Math.floor(stairs[0].y));
    const open1 = shuffleArr(reach1.cells.filter(([x, y]) => {
      const near =
        altars.some(a => a.floor === 1 && Math.hypot(x + 0.5 - a.x, y + 0.5 - a.y) < 2.6) ||
        stairs.some(s => Math.hypot(x + 0.5 - s.x, y + 0.5 - s.y) < 2.4);
      return !near;
    }));

    // Place 22 Chests (12 on Floor 1 + 10 on Floor 2) with Relics + all 8 collectible Gear items!
    const chests = [];
    const relicBag = ['nen', 'bua_co', 'lu_huong', 'ngoc', 'nen', 'bua_co', 'lu_huong', 'ngoc', 'nen'];
    const gearBag = ['gay', 'bua', 'phao', 'thuoc', 'vong_tran', 'kinh_tam_linh', 'ho_phu_xung_kich', 'huong_hoi_sinh', 'bua', 'thuoc', 'vong_tran', 'ho_phu_xung_kich', 'huong_hoi_sinh'];
    const contents = shuffleArr([
      ...relicBag.map(id => ({ kind: 'relic', id })),
      ...gearBag.map(id => ({ kind: 'gear', id }))
    ]);

    let c0 = 0, c1 = 0;
    while (chests.length < 12 && c0 < open0.length) {
      const [cx, cy] = open0[c0++];
      if (chests.some(c => c.floor === 0 && Math.hypot(c.x - (cx + 0.5), c.y - (cy + 0.5)) < 4.8)) continue;
      chests.push({ id: chests.length, floor: 0, x: cx + 0.5, y: cy + 0.5, loot: contents[chests.length], opened: false, progress: 0, respawnTimer: 0 });
    }
    while (chests.length < contents.length && c1 < open1.length) {
      const [cx, cy] = open1[c1++];
      if (chests.some(c => c.floor === 1 && Math.hypot(c.x - (cx + 0.5), c.y - (cy + 0.5)) < 4.8)) continue;
      chests.push({ id: chests.length, floor: 1, x: cx + 0.5, y: cy + 0.5, loot: contents[chests.length], opened: false, progress: 0, respawnTimer: 0 });
    }

    // 18 Map-Specific Hiding Spots (10 T1 + 8 T2 — unique architecture props!)
    const closets = [];
    const propDefs = HIDING_PROPS_BY_ARCH[theme.arch] || HIDING_PROPS_BY_ARCH.nha_co;
    const placeClosets = (floorIdx, targetGrid, openList, startCursor, targetCount) => {
      let placed = 0;
      const wallAdj = [];
      const fallback = [];
      for (let i = startCursor; i < openList.length; i++) {
        const [x, y] = openList[i];
        const hasWall = DIRS.some(([dx, dy]) => targetGrid[y + dy] && targetGrid[y + dy][x + dx] === RTILES.WALL);
        if (hasWall) wallAdj.push([x, y]);
        else fallback.push([x, y]);
      }
      const pool = [...wallAdj, ...fallback];
      for (const [cx, cy] of pool) {
        if (placed >= targetCount) break;
        if (chests.some(c => c.floor === floorIdx && Math.hypot(c.x - (cx + 0.5), c.y - (cy + 0.5)) < 2.8)) continue;
        if (closets.some(cl => cl.floor === floorIdx && Math.hypot(cl.x - (cx + 0.5), cl.y - (cy + 0.5)) < 5.6)) continue;
        const prop = propDefs[(closets.length + floorIdx) % propDefs.length];
        closets.push({
          id: closets.length,
          floor: floorIdx,
          x: cx + 0.5,
          y: cy + 0.5,
          occupant: -1,
          style: prop.style,
          name: prop.name,
          icon: prop.icon
        });
        placed++;
      }
    };
    placeClosets(0, grid, open0, c0, 10);
    placeClosets(1, grid2, open1, c1, 8);

    // Place Hiding Bushes (more in Forest & Cemetery!) & Puddles
    const bushTarget = (theme.arch === 'rung_thieng' || theme.arch === 'nghia_trang') ? 34 : 22;
    let bushes = 0;
    while (bushes < bushTarget && c0 < open0.length) {
      const [bx, by] = open0[c0++];
      if (grid[by][bx] !== RTILES.FLOOR && grid[by][bx] !== RTILES.COURTYARD) continue;
      if (chests.some(c => c.floor === 0 && Math.hypot(c.x - (bx + 0.5), c.y - (by + 0.5)) < 2.2)) continue;
      if (closets.some(cl => cl.floor === 0 && Math.hypot(cl.x - (bx + 0.5), cl.y - (by + 0.5)) < 2.2)) continue;
      grid[by][bx] = RTILES.BUSH;
      bushes++;
      if (rng() < 0.55) {
        for (const [dx, dy] of DIRS) {
          const nx = bx + dx, ny = by + dy;
          if (nx > 1 && ny > 1 && nx < COLS - 2 && ny < ROWS - 2 && grid[ny][nx] === RTILES.FLOOR) {
            grid[ny][nx] = RTILES.BUSH;
            break;
          }
        }
      }
    }

    const mudTarget = theme.weather === 'storm' ? 20 : 12;
    let muds = 0;
    while (muds < mudTarget && c0 < open0.length) {
      const [mx, my] = open0[c0++];
      if (grid[my][mx] !== RTILES.FLOOR && grid[my][mx] !== RTILES.COURTYARD) continue;
      grid[my][mx] = RTILES.MUD;
      muds++;
    }

    // Flickering lanterns per floor
    const buildLanterns = (g) => {
      const arr = [];
      for (let y = 2; y < ROWS - 2; y += 5) {
        for (let x = 3; x < COLS - 3; x += 6) {
          if (g[y][x] === RTILES.WALL && rng() < 0.65) {
            arr.push({ x: x + 0.5, y: y + 0.45, phase: rng() * 6.28 });
          }
        }
      }
      return arr;
    };
    const lanterns = [buildLanterns(grid), buildLanterns(grid2)];

    // Ambient haunted floor decals per floor (blood stains, cracks, spirit circles, candles)
    const buildDecals = (g, openCells) => {
      const arr = [];
      const count = Math.min(28, openCells.length);
      for (let i = 0; i < count; i++) {
        const idx = Math.floor(rng() * openCells.length);
        const [dx, dy] = openCells[idx];
        const kindRoll = rng();
        const kind = kindRoll < 0.34 ? 'crack' : (kindRoll < 0.64 ? 'stain' : (kindRoll < 0.86 ? 'candle' : 'rune'));
        arr.push({
          x: dx + 0.25 + rng() * 0.5,
          y: dy + 0.25 + rng() * 0.5,
          kind,
          rot: rng() * Math.PI * 2,
          scale: 0.75 + rng() * 0.6
        });
      }
      return arr;
    };
    const decals = [buildDecals(grid, open0), buildDecals(grid2, open1)];

    return {
      mapIdx: safeIdx,
      seed: seed || 12345,
      theme,
      cols: COLS,
      rows: ROWS,
      grid,
      floors: [grid, grid2],
      stairs,
      closets,
      altars,
      gates,
      chests,
      lanterns,
      decals,
      wardenSpawn,
      runnerSpawns
    };
  }

  RN.RitualData = {
    CFG: RCFG,
    TILES: RTILES,
    RUNNER_ROLES,
    ROLE_BY_ID,
    RUNNER_APPEARANCE,
    makeAppearancePreset,
    normalizeAppearance,
    encodeAppearance,
    appearanceToVisualDef,
    WARDENS,
    WARDEN_BY_ID,
    RELICS,
    GEAR_ITEMS,
    GEAR_POOL,
    HIDING_PROPS_BY_ARCH,
    GATE_PUZZLES,
    ARCHETYPES,
    MAPS: RITUAL_MAPS,
    bfs: bfsRitual,
    generateMap: generateRitualMap
  };
})(window);
