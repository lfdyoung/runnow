(function (global) {
  'use strict';
  const RN = (global.RunNow = global.RunNow || {});

  RN.CFG = {
    COLS: 23,
    ROWS: 15,
    TILE: 44,
    WIDTH: 23 * 44,   // 1012
    HEIGHT: 15 * 44,  // 660
    BASE_RUNNER_SPEED: 4.55,
    BASE_CHASER_SPEED: 4.82,
    SPRINT_MULT: 1.36,
    STAMINA_MAX: 100,
    STAMINA_DRAIN: 44,
    STAMINA_REGEN: 24,
    STAMINA_FATIGUE_THRESHOLD: 18,
    TAG_RADIUS: 0.72,
    PLAYER_RADIUS: 0.33,
    NEAR_MISS_DIST: 1.25,
    BUSH_HIDE_DIST: 2.95,
    ROUND_TIME_CLASSIC: 50,
    ROUND_TIME_TAGSWAP: 65,
    ROUND_TIME_SURVIVAL: 60,
    TAG_SWAP_IMMUNITY: 1.85,
    MAP_SHIFT_DEFAULT: 11,
    PREVIEW_LEAD_TIME: 2.8,
    ITEM_SPAWN_INTERVAL: 5.5,
    MAX_ITEMS: 3
  };

  RN.TILES = {
    FLOOR: 0,
    WALL: 1,
    BUSH: 2,
    MUD: 3,
    PAD: 4
  };

  RN.MODES = {
    classic: {
      id: 'classic',
      name: 'Đuổi Bắt Cổ Điển',
      short: 'Cổ Điển',
      desc: 'Đấu nhiều hiệp (BO3/BO5). Bắt được trước khi hết 50s là thắng hiệp, đổi vai mỗi hiệp!'
    },
    tagswap: {
      id: 'tagswap',
      name: 'Chuyền Lửa Đổi Vai',
      short: 'Đổi Vai',
      desc: 'Bị bắt sẽ ĐỔI VAI NGAY trong 65s! Ai không phải người đuổi lúc hết giờ (hoặc né lâu hơn) thắng!'
    },
    survival: {
      id: 'survival',
      name: 'Sinh Tồn Xóm Làng',
      short: 'Sinh Tồn',
      desc: 'Một mình chống nhiều Bot (1v2 / 1v3) trên bản đồ biến đổi liên tục!'
    },
    ritual: {
      id: 'ritual',
      name: 'Đêm Nghi Thức',
      short: 'Nghi Thức',
      desc: 'Tùy chọn tối đa 5 người (1–2 Boss hút máu & mạnh dần theo nghi lễ vs 1–4 Chạy) • 48 map 2 tầng đổi map nửa trận, chỗ trốn theo map, đèn pin, 8 đạo cụ rương & nối mạch mở cổng!'
    }
  };

  RN.CHARS = [
    {
      id: 'ti',
      name: 'Tí Lém',
      title: 'Tia Chớp Xóm Nhỏ',
      color: '#e53935',
      accent: '#ffca28',
      shirt: '#e53935',
      pants: '#283593',
      hair: '#261c15',
      skin: '#f8cba6',
      skillName: 'Nước Rút Tuổi Thơ',
      skillIcon: '⚡',
      skillDesc: 'Bứt tốc 1.62x + hồi 35 thể lực trong 1.6s',
      cooldown: 7.5
    },
    {
      id: 'bong',
      name: 'Bống Nhí',
      title: 'Bậc Thầy Lách Góc',
      color: '#ec407a',
      accent: '#fff59d',
      shirt: '#f06292',
      pants: '#880e4f',
      hair: '#2b1b17',
      skin: '#fde0c5',
      skillName: 'Nhảy Lò Cò',
      skillIcon: '💨',
      skillDesc: 'Lướt vọt tức thì 2.5 ô theo hướng chạy, vượt bùn và bẫy',
      cooldown: 6.2
    },
    {
      id: 'teo',
      name: 'Cu Tèo',
      title: 'Vua Nghịch Ngợm',
      color: '#fb8c00',
      accent: '#ffe082',
      shirt: '#8d6e63',
      pants: '#4e342e',
      hair: '#1e1610',
      skin: '#edc095',
      skillName: 'Quăng Vỏ Chuối',
      skillIcon: '🍌',
      skillDesc: 'Đặt bẫy vỏ chuối siêu trơn ngay sau lưng làm đối thủ trượt 1.3s',
      cooldown: 7.5
    },
    {
      id: 'meo',
      name: 'Mèo Mướp',
      title: 'Bóng Ma Thấm Thoắt',
      color: '#ff7043',
      accent: '#ffe0b2',
      shirt: '#ff8a65',
      pants: '#455a64',
      hair: '#d84315',
      skin: '#ffe0bd',
      skillName: 'Bước Chân Mèo',
      skillIcon: '🐾',
      skillDesc: 'Tàng hình mờ ảo 2.5s (khó thấy với đối thủ) + tăng tốc nhẹ',
      cooldown: 9.0
    },
    {
      id: 'ut',
      name: 'Út Kính',
      title: 'Quân Sư Lớp Trưởng',
      color: '#1e88e5',
      accent: '#80deea',
      shirt: '#29b6f6',
      pants: '#1a237e',
      hair: '#1b1d29',
      skin: '#f9d4b4',
      skillName: 'Xung Đẩy Gió',
      skillIcon: '🌀',
      skillDesc: 'Phát sóng gió đẩy văng đối thủ gần (< 3 ô) & làm chậm ngắn',
      cooldown: 8.5
    },
    {
      id: 'vang',
      name: 'Cậu Vàng',
      title: 'Cún Con Nhanh Nhẹn',
      color: '#f9a825',
      accent: '#ef5350',
      shirt: '#ffb300',
      pants: '#e65100',
      hair: '#f57f17',
      skin: '#ffd54f',
      skillName: 'Sủa Vang Xóm',
      skillIcon: '🔊',
      skillDesc: 'Đánh hơi hiện rõ đối thủ trong bụi/tàng hình + làm giật mình chậm 1.8s',
      cooldown: 8.0
    }
  ];

  RN.CHAR_BY_ID = {};
  RN.CHARS.forEach(c => { RN.CHAR_BY_ID[c.id] = c; });

  RN.ITEMS = {
    dep: {
      id: 'dep',
      name: 'Tăng tốc chạy',
      mapLabel: 'Tăng tốc',
      icon: '⚡',
      color: '#ffca28',
      glow: 'rgba(255, 202, 40, 0.55)',
      desc: 'Tăng tốc +42% & hồi đầy thể lực (3.5s)'
    },
    chuoi: {
      id: 'chuoi',
      name: 'Bẫy làm choáng',
      mapLabel: 'Bẫy choáng',
      icon: '⚠️',
      color: '#ffee58',
      glow: 'rgba(255, 238, 88, 0.55)',
      desc: 'Thả bẫy sau lưng làm đối thủ trượt choáng 1.25s'
    },
    khoi: {
      id: 'khoi',
      name: 'Tạo khói mù',
      mapLabel: 'Khói mù',
      icon: '🌫️',
      color: '#cfd8dc',
      glow: 'rgba(207, 216, 220, 0.55)',
      desc: 'Tung màn khói che tầm nhìn đối thủ 4.2s'
    },
    khien: {
      id: 'khien',
      name: 'Khiên chặn bắt',
      mapLabel: 'Khiên đỡ',
      icon: '🛡️',
      color: '#66bb6a',
      glow: 'rgba(102, 187, 106, 0.55)',
      desc: 'Chặn 1 lần bị bắt & bật ngược (Người đuổi nhặt: Tăng tốc cuồng nộ!)'
    },
    tra: {
      id: 'tra',
      name: 'Hồi thể lực',
      mapLabel: 'Đầy pin',
      icon: '🔋',
      color: '#26c6da',
      glow: 'rgba(38, 198, 218, 0.55)',
      desc: 'Hồi 100% thể lực & giảm 65% hồi chiêu kỹ năng'
    },
    cong: {
      id: 'cong',
      name: 'Dịch chuyển',
      mapLabel: 'Dịch chuyển',
      icon: '🌀',
      color: '#ab47bc',
      glow: 'rgba(171, 71, 188, 0.55)',
      desc: 'Dịch chuyển tức thì sang vị trí chiến lược!'
    }
  };

  RN.ITEM_POOL = ['dep', 'dep', 'chuoi', 'khoi', 'khien', 'tra', 'cong'];

  RN.EMOTES = [
    { key: '1', icon: '😜', text: 'Lêu lêu!' },
    { key: '2', icon: '😱', text: 'Ối giời ơi!' },
    { key: '3', icon: '🔥', text: 'Đứng lại!' },
    { key: '4', icon: '👏', text: 'Đỉnh quá!' }
  ];

  RN.EVENTS = [
    { id: 'speed', name: '⚡ GIỜ TĂNG TỐC!', desc: 'Mọi người chạy nhanh hơn 16%!', color: '#ffca28' },
    { id: 'rain', name: '🌧️ MƯA RÀO CHỢT ĐẾN!', desc: 'Trời mát rượi, hồi thể lực siêu nhanh!', color: '#4fc3f7' },
    { id: 'slippers', name: '⚡ MƯA TĂNG TỐC!', desc: '3 vật phẩm Tăng tốc chạy rơi khắp bản đồ!', color: '#ff8a65' },
    { id: 'twilight', name: '🌆 HOÀNG HÔN MỜ ẢO!', desc: 'Trời sập tối dần, cẩn thận góc khuất!', color: '#ce93d8' }
  ];

  RN.seededRng = function (seed) {
    let s = seed >>> 0;
    return function () {
      s += 0x6D2B79F5;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  RN.clamp = function (v, a, b) {
    return v < a ? a : v > b ? b : v;
  };

  RN.lerp = function (a, b, t) {
    return a + (b - a) * t;
  };

  // Polyfill Canvas roundRect for older mobile / Zalo / Messenger WebViews
  if (typeof global.CanvasRenderingContext2D !== 'undefined' && !global.CanvasRenderingContext2D.prototype.roundRect) {
    global.CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const rad = typeof r === 'number' ? r : (Array.isArray(r) ? r[0] : 0);
      const rr = Math.min(rad, Math.abs(w) / 2, Math.abs(h) / 2);
      this.moveTo(x + rr, y);
      this.arcTo(x + w, y, x + w, y + h, rr);
      this.arcTo(x + w, y + h, x, y + h, rr);
      this.arcTo(x, y + h, x, y, rr);
      this.arcTo(x, y, x + w, y, rr);
      this.closePath();
      return this;
    };
  }
})(window);
