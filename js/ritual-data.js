(function (global) {
  'use strict';
  const RN = (global.RunNow = global.RunNow || {});

  const RCFG = {
    COLS: 56,
    ROWS: 38,
    TILE: 44,
    VIEW_W: RN.CFG.WIDTH,   // 1012
    VIEW_H: RN.CFG.HEIGHT,  // 660
    MATCH_TIME: 390,        // 6m30s for large map, longer chests/rituals & rescues
    ENDGAME_TIME: 85,       // 85s escape phase once 3/3 rituals done
    RITUAL_TARGET: 3,       // 3 Altars to complete
    RUNNER_SPEED: 4.55,
    WARDEN_SPEED: 4.76,
    CRAWL_SPEED: 1.55,
    SPRINT_MULT: 1.38,
    STAMINA_MAX: 100,
    STAMINA_DRAIN: 36,
    STAMINA_REGEN: 24,
    STAMINA_FATIGUE: 18,
    PLAYER_RADIUS: 0.34,
    BLEEDOUT_TIME: 46,      // Downed bleedout seconds before capture/death
    CAPTURE_TIME: 2.3,      // Warden holds [F] on downed runner to Capture (1st) or Kill (2nd)
    CAPTURE_SURVIVE_TIME: 52, // Captured (1st strike) runner survives 52s waiting for rescue!
    REVIVE_TIME: 3.0,       // Base rescue/revive seconds
    MAX_CAPTURES: 2,        // 1st capture = trói phong ấn (đồng đội cứu được), 2nd capture = CHẾT!
    STUN_IMMUNE_AFTER: 3.8, // Warden brief stun-immunity after recovering to prevent stunlock!
    CHEST_SEARCH_TIME: 13.5,// Longer chest opening time (sped up by Green Zone Skill Checks)
    RITUAL_BASE_TIME: 34.0, // Longer praying/ritual duration (sped up by Relic + Skill Checks)
    RELIC_BONUS_PCT: 0.25,  // Offering a ritual relic adds +25% immediately
    GATE_OPEN_TIME: 11.0,   // Gate unseal duration (sped up by Green Zone Skill Checks)
    WARDEN_MAX_HP: 260,     // Warden HP (if depleted -> 5.5s Banish Stun!)
    WARDEN_BANISH_STUN: 5.5,
    VISION_RUNNER: 6.8,
    VISION_WARDEN: 7.8,
    FLASHLIGHT_RANGE: 10.5,
    FLASHLIGHT_HALF_ANGLE: 0.56,
    TERROR_RADIUS: 9.8,
    BUSH_HIDE_DIST: 2.6
  };

  const RTILES = {
    FLOOR: 0,
    WALL: 1,
    BUSH: 2,      // Bụi rậm / Tủ gỗ ẩn thân
    MUD: 3,       // Vũng nước / Bùn rêu
    WOOD: 4,      // Sàn gỗ nhà cổ / hành lang
    COURTYARD: 5, // Sân gạch cổ
    GATE_TILE: 6  // Ô cửa thoát hiểm (khóa cho tới Endgame)
  };

  // ==================== 4 RUNNER ROLES (PHE CHẠY) ====================
  const RUNNER_ROLES = [
    {
      id: 'phap_su',
      name: 'Pháp Sư Trẻ',
      roleLabel: 'Giải Ấn',
      title: 'Bậc Thầy Nghi Thức',
      icon: '🔮',
      color: '#ab47bc',
      accent: '#ffe082',
      robe: '#4a148c',
      trim: '#ffd54f',
      skin: '#f6d2b0',
      hair: '#1c1824',
      maxHp: 100,
      speedMult: 1.0,
      ritualSpeed: 1.42,
      reviveSpeed: 1.0,
      visionBonus: 0,
      skillName: 'Vòng Trấn Tà',
      skillIcon: '☯️',
      skillDesc: 'Tạo kết giới 4.5s quanh mình: làm nghi thức +50% tốc độ & làm chậm Ác Linh bước vào.',
      cooldown: 20
    },
    {
      id: 'trinh_sat',
      name: 'Trinh Sát Đêm',
      roleLabel: 'Trinh Sát',
      title: 'Đôi Mắt Bóng Đêm',
      icon: '🔦',
      color: '#29b6f6',
      accent: '#80deea',
      robe: '#1b4965',
      trim: '#4fc3f7',
      skin: '#f9d8bc',
      hair: '#261e18',
      maxHp: 95,
      speedMult: 1.07,
      ritualSpeed: 1.0,
      reviveSpeed: 1.05,
      visionBonus: 1.6,
      skillName: 'Cảm Ứng Tâm Linh',
      skillIcon: '👁️',
      skillDesc: 'Quét 5.5s hiện vị trí Rương nghi thức, Tế Đàn & lộ hào quang Ác Linh cho cả nhóm gần đó.',
      cooldown: 20
    },
    {
      id: 'chien_binh',
      name: 'Thợ Săn Làng',
      roleLabel: 'Chống Trả',
      title: 'Lá Chắn Đánh Lạc Hướng',
      icon: '🛡️',
      color: '#ef5350',
      accent: '#ffca28',
      robe: '#7f1d1d',
      trim: '#ffb74d',
      skin: '#edc095',
      hair: '#1e1612',
      maxHp: 120,
      speedMult: 1.0,
      ritualSpeed: 0.9,
      reviveSpeed: 1.0,
      visionBonus: 0.2,
      skillName: 'Xung Kích Trừ Ma',
      skillIcon: '💥',
      skillDesc: 'Lao vọt húc văng & làm choáng Ác Linh 1.7s (+35 sát thương trừ tà), hồi chiêu 22s.',
      cooldown: 22
    },
    {
      id: 'ho_tro',
      name: 'Y Sĩ Thảo Dược',
      roleLabel: 'Hỗ Trợ',
      title: 'Cứu Thương Bất Tử',
      icon: '💚',
      color: '#26a69a',
      accent: '#a7ffeb',
      robe: '#14532d',
      trim: '#69f0ae',
      skin: '#fde0c5',
      hair: '#231b16',
      maxHp: 105,
      speedMult: 1.01,
      ritualSpeed: 1.05,
      reviveSpeed: 1.95,
      visionBonus: 0.4,
      skillName: 'Khói Hương Hồi Sinh',
      skillIcon: '🌿',
      skillDesc: 'Tỏa khói thảo dược hồi +38 HP cho bản thân & đồng đội trong 4.8 ô, xóa làm chậm!',
      cooldown: 22
    }
  ];

  // ==================== 3 WARDENS / CHASERS (PHE ĐUỔI) ====================
  const WARDENS = [
    {
      id: 'co_hon',
      name: 'Cô Hồn Áo Trắng',
      title: 'Oán Linh Đình Cổ',
      icon: '👻',
      color: '#e0f7fa',
      accent: '#ff5252',
      cloak: '#dce7eb',
      glow: '#80deea',
      speedMult: 1.02,
      attackRange: 1.58,
      attackDmg: 32,
      attackCd: 1.65,
      skill1Name: 'Độn Thổ Xuyên Tường',
      skill1Icon: '💨',
      skill1Desc: 'Hóa bóng ma lướt cực nhanh 0.55s XUYÊN QUA TƯỜNG để đột kích & cắt góc! (Hồi 16s)',
      skill1Cd: 16,
      skill2Name: 'Tiếng Khóc Đoạt Hồn',
      skill2Icon: '🔊',
      skill2Desc: 'Hét sóng oán linh bán kính 9 ô: làm lộ vị trí 4.5s & làm chậm Người Chạy 2.2s. (Hồi 24s)',
      skill2Cd: 24
    },
    {
      id: 'ong_ke',
      name: 'Ông Kẹ Gác Đền',
      title: 'Bậc Thầy Đặt Bẫy',
      icon: '👹',
      color: '#ff7043',
      accent: '#ffd54f',
      cloak: '#3e2723',
      glow: '#ff7043',
      speedMult: 0.99,
      attackRange: 1.68,
      attackDmg: 38,
      attackCd: 1.80,
      skill1Name: 'Bẫy Chạc Ma',
      skill1Icon: '🕸️',
      skill1Desc: 'Đặt bẫy linh hồn ẩn (tối đa 3): Người Chạy dẫm phải bị trói 2.4s, mất 20 HP & báo động! (Hồi 15s)',
      skill1Cd: 15,
      skill2Name: 'Hồn Nhãn Truy Tung',
      skill2Icon: '👁️',
      skill2Desc: 'Cảm nhận hào quang đỏ của mọi Người Chạy trong 5s + tăng tốc săn mồi +14%. (Hồi 26s)',
      skill2Cd: 26
    },
    {
      id: 'ma_troi',
      name: 'Ma Trơi Huyết Đèn',
      title: 'Ác Linh Bóng Tối',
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
      skill1Desc: 'Phóng cầu lửa ma xanh bay xa 8 ô: trúng đích gây 26 DMG + làm chậm 2s! (Hồi 14s)',
      skill1Cd: 14,
      skill2Name: 'Màn Đêm Tắt Đèn',
      skill2Icon: '🌑',
      skill2Desc: 'Dập tắt đèn pin Phe Chạy trong 4.8s + tăng tốc Ác Linh +18%! (Hồi 28s)',
      skill2Cd: 28
    }
  ];

  // ==================== RITUAL RELICS & COMBAT/SUPPORT GEAR ====================
  const RELICS = [
    { id: 'nen', name: 'Nến Huyết Cổ', icon: '🕯️', color: '#ffab40' },
    { id: 'bua_co', name: 'Sắc Lệnh Cổ', icon: '📜', color: '#ffd54f' },
    { id: 'lu_huong', name: 'Lư Hương Đồng', icon: '⚱️', color: '#ce93d8' },
    { id: 'ngoc', name: 'Ngọc Âm Dương', icon: '🔮', color: '#4fc3f7' }
  ];

  const GEAR_ITEMS = {
    gay: {
      id: 'gay',
      name: 'Gậy Trừ Tà',
      icon: '🎋',
      color: '#ffb74d',
      desc: 'Đánh cận chiến đẩy lùi & làm choáng Ác Linh 1.9s (+55 sát thương)'
    },
    bua: {
      id: 'bua',
      name: 'Bùa Định Thân',
      icon: '🧿',
      color: '#ffeb3b',
      desc: 'Phóng bùa tầm trung trói & choáng Ác Linh 2.4s (+45 sát thương)'
    },
    phao: {
      id: 'phao',
      name: 'Pháo Lạc Hướng',
      icon: '🧨',
      color: '#ff5252',
      desc: 'Ném pháo nổ dụ Ác Linh sang hướng khác & làm mù choáng nếu nổ gần'
    },
    thuoc: {
      id: 'thuoc',
      name: 'Thuốc Thảo Dược',
      icon: '🍵',
      color: '#69f0ae',
      desc: 'Uống hồi ngay +55 HP & tăng tốc thoát thân trong 2.2s'
    }
  };
  const GEAR_POOL = ['gay', 'bua', 'phao', 'thuoc', 'bua', 'thuoc'];

  // ==================== 2 VIETNAMESE SPIRITUAL HORROR MAPS ====================
  const RITUAL_MAPS = [
    {
      id: 'nha_co',
      name: 'Ngôi Nhà Cổ Ba Gian',
      icon: '🏚️',
      subtitle: 'Nhà gỗ lim trăm tuổi, sân gạch rêu phong & hành lang u ám',
      floorA: '#26222c',
      floorB: '#211d27',
      woodA: '#433025',
      woodB: '#3a291f',
      yardA: '#352e34',
      yardB: '#2e272d',
      wallTop: '#563c2e',
      wallFront: '#2f1e17',
      wallTrim: '#b38b59',
      bushColor: '#214734',
      bushHi: '#397352',
      mudColor: '#1e2c35',
      fogColor: 'rgba(7, 8, 15, 0.90)',
      ambientTint: 'rgba(20, 14, 34, 0.16)',
      lanternColor: '#ff9e40',
      altarGlow: '#4fc3f7'
    },
    {
      id: 'den_mieu',
      name: 'Đền Miếu Làng Cổ',
      icon: '⛩️',
      subtitle: 'Sân miếu hoang tàn, cây đa rậm rạp & ánh đèn dầu leo lét',
      floorA: '#1d2825',
      floorB: '#18221f',
      woodA: '#3b2b27',
      woodB: '#31231f',
      yardA: '#2b3332',
      yardB: '#242c2b',
      wallTop: '#6b3228',
      wallFront: '#3d1914',
      wallTrim: '#d4a147',
      bushColor: '#1b4730',
      bushHi: '#32784b',
      mudColor: '#1b2b38',
      fogColor: 'rgba(5, 11, 14, 0.91)',
      ambientTint: 'rgba(10, 26, 24, 0.18)',
      lanternColor: '#ff7043',
      altarGlow: '#69f0ae'
    }
  ];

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

  function buildRoomWalls(grid, x1, y1, x2, y2, doors) {
    for (let x = x1; x <= x2; x++) {
      grid[y1][x] = RTILES.WALL;
      grid[y2][x] = RTILES.WALL;
    }
    for (let y = y1; y <= y2; y++) {
      grid[y][x1] = RTILES.WALL;
      grid[y][x2] = RTILES.WALL;
    }
    carveRect(grid, x1 + 1, y1 + 1, x2 - 1, y2 - 1, RTILES.WOOD);
    for (const [dx, dy] of doors) {
      if (dy > 0 && dy < RCFG.ROWS - 1 && dx > 0 && dx < RCFG.COLS - 1) {
        grid[dy][dx] = RTILES.WOOD;
        // Make doorways 2 tiles wide so chases never feel cramped!
        if (dx === x1 || dx === x2) {
          if (dy + 1 < y2) grid[dy + 1][dx] = RTILES.WOOD;
        } else {
          if (dx + 1 < x2) grid[dy][dx + 1] = RTILES.WOOD;
        }
      }
    }
  }

  function generateRitualMap(mapIdx, seed) {
    const COLS = RCFG.COLS;
    const ROWS = RCFG.ROWS;
    const theme = RITUAL_MAPS[mapIdx % RITUAL_MAPS.length];
    const rng = RN.seededRng(seed);

    const grid = Array.from({ length: ROWS }, (_, y) =>
      Array.from({ length: COLS }, (_, x) =>
        (x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1) ? RTILES.WALL : RTILES.FLOOR
      )
    );

    // Large 56x38 multi-wing Vietnamese haunted architecture!
    if (theme.id === 'nha_co') {
      // Sân gạch trung tâm rộng lớn (Grand Central Courtyard)
      carveRect(grid, 17, 12, 38, 25, RTILES.COURTYARD);

      // Gian Chính Bắc (Grand Ancestral Hall — North Wing)
      buildRoomWalls(grid, 15, 3, 40, 10, [[20, 10], [34, 10], [15, 6], [40, 6], [27, 3]]);
      // Nhà Ngang Tây Bắc (Northwest Old Bedrooms)
      buildRoomWalls(grid, 3, 3, 12, 14, [[12, 7], [12, 11], [7, 14]]);
      // Nhà Kho Tây Nam (Southwest Storage & Workshop)
      buildRoomWalls(grid, 3, 21, 13, 34, [[13, 25], [13, 30], [7, 21]]);
      // Khu Bếp Đông Bắc (Northeast Kitchen & Pantry)
      buildRoomWalls(grid, 43, 3, 52, 14, [[43, 7], [43, 11], [47, 14]]);
      // Gian Thờ Phụ Đông Nam (Southeast Shrine & Study)
      buildRoomWalls(grid, 42, 21, 52, 34, [[42, 25], [42, 30], [47, 21]]);
      // Nhà Khách Nam (South Reception Hall)
      buildRoomWalls(grid, 17, 28, 38, 34, [[22, 28], [32, 28], [17, 31], [38, 31]]);

      // Inner courtyard corridors & stone pillars (great chase loops!)
      [[21, 15], [22, 15], [33, 15], [34, 15],
       [21, 22], [22, 22], [33, 22], [34, 22],
       [27, 18], [28, 18], [8, 17], [47, 17]].forEach(([px, py]) => {
        grid[py][px] = RTILES.WALL;
      });
    } else {
      // Đền Miếu Làng Cổ (56x38): Chính Điện giữa, 4 Miếu Góc, Hành Lang Đá & Vườn Cổ Thụ
      carveRect(grid, 18, 12, 37, 25, RTILES.COURTYARD);
      // Chính Điện trung tâm với 4 cửa lớn
      buildRoomWalls(grid, 21, 13, 34, 24, [[27, 13], [27, 24], [21, 18], [34, 18]]);
      // 4 Khu Đền / Miếu Góc rộng rãi
      buildRoomWalls(grid, 3, 3, 14, 12, [[14, 7], [8, 12]]);
      buildRoomWalls(grid, 41, 3, 52, 12, [[41, 7], [46, 12]]);
      buildRoomWalls(grid, 3, 25, 14, 34, [[14, 29], [8, 25]]);
      buildRoomWalls(grid, 41, 25, 52, 34, [[41, 29], [46, 25]]);
      // 2 Đình Phụ Bắc & Nam (North & South Pavilions)
      buildRoomWalls(grid, 20, 4, 35, 9, [[20, 6], [35, 6], [27, 9]]);
      buildRoomWalls(grid, 20, 28, 35, 33, [[20, 30], [35, 30], [27, 28]]);

      // Stone garden ruin walls & shrines for tense juking
      [[10, 17], [10, 18], [10, 19], [45, 17], [45, 18], [45, 19],
       [17, 11], [38, 11], [17, 26], [38, 26],
       [6, 18], [49, 18]].forEach(([px, py]) => {
        grid[py][px] = RTILES.WALL;
      });
    }

    // Add seeded extra cover blocks in open hallways (keeping corridors roomy & connected!)
    const extraCandidates = [];
    for (let y = 3; y < ROWS - 3; y++) {
      for (let x = 3; x < COLS - 3; x++) {
        if (grid[y][x] === RTILES.FLOOR && rng() < 0.028) {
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
    for (const [ex, ey] of extraCandidates.slice(0, 14)) {
      grid[ey][ex] = RTILES.WALL;
    }

    // Exit Gates (2 gates on opposite North & South perimeter walls!)
    const gateCol = Math.floor(COLS / 2) - 1; // 27..28
    const gates = [
      { id: 0, x: gateCol + 1, y: 1.5, gx: gateCol, gy: 0, side: 'top', progress: 0, open: false },
      { id: 1, x: gateCol + 1, y: ROWS - 1.5, gx: gateCol, gy: ROWS - 1, side: 'bottom', progress: 0, open: false }
    ];
    for (const g of gates) {
      grid[g.gy][g.gx] = RTILES.GATE_TILE;
      grid[g.gy][g.gx + 1] = RTILES.GATE_TILE;
      const inY = g.side === 'top' ? 1 : ROWS - 2;
      grid[inY][g.gx] = RTILES.COURTYARD;
      grid[inY][g.gx + 1] = RTILES.COURTYARD;
    }

    // 3 Strategic Ritual Altars spread far apart across the large 56x38 map!
    const altarCandidates = theme.id === 'nha_co'
      ? [
          { x: 27.5, y: 6.5, name: 'Bàn Thờ Tổ' },
          { x: 8.5, y: 27.5, name: 'Tế Đàn Kho Tây' },
          { x: 47.5, y: 8.5, name: 'Tế Đàn Bếp Đông' },
          { x: 7.5, y: 8.5, name: 'Miếu Gian Tây' },
          { x: 47.5, y: 27.5, name: 'Thư Phòng Đông' }
        ]
      : [
          { x: 27.5, y: 18.5, name: 'Chính Điện Cổ' },
          { x: 8.5, y: 7.5, name: 'Am Tây Bắc' },
          { x: 46.5, y: 29.5, name: 'Miếu Đông Nam' },
          { x: 46.5, y: 7.5, name: 'Tháp Chuông Đông' },
          { x: 8.5, y: 29.5, name: 'Đàn Cúng Tây Nam' }
        ];

    const altars = [];
    const pickOrder = rng() < 0.5 ? [0, 1, 2] : [0, 3, 4];
    pickOrder.forEach((idx, i) => {
      const a = altarCandidates[idx];
      const ax = Math.floor(a.x), ay = Math.floor(a.y);
      grid[ay][ax] = RTILES.WOOD;
      altars.push({
        id: i,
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

    // Spawn Points: Warden near central courtyard, 4 Runners in 4 distant corners!
    const wardenSpawn = theme.id === 'nha_co' ? [27.5, 20.5] : [27.5, 11.5];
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

    // BFS check from Warden spawn to collect all reachable cells
    const reach = bfsRitual(grid, Math.floor(wardenSpawn[0]), Math.floor(wardenSpawn[1]));
    const openCells = reach.cells.filter(([x, y]) => {
      const nearImportant =
        altars.some(a => Math.hypot(x + 0.5 - a.x, y + 0.5 - a.y) < 2.6) ||
        gates.some(g => Math.hypot(x + 0.5 - g.x, y + 0.5 - g.y) < 2.8) ||
        [wardenSpawn, ...runnerSpawns].some(([sx, sy]) => Math.hypot(x + 0.5 - sx, y + 0.5 - sy) < 2.6);
      return !nearImportant;
    });

    for (let i = openCells.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = openCells[i]; openCells[i] = openCells[j]; openCells[j] = t;
    }

    // Place 16 Chests (Rương Cổ) across the larger map: 7 Relics + 9 Combat/Support Gear!
    const chests = [];
    const relicBag = ['nen', 'bua_co', 'lu_huong', 'ngoc', 'nen', 'bua_co', 'ngoc'];
    const gearBag = ['gay', 'bua', 'phao', 'thuoc', 'gay', 'bua', 'thuoc', 'phao', 'thuoc'];
    const contents = [
      ...relicBag.map(id => ({ kind: 'relic', id })),
      ...gearBag.map(id => ({ kind: 'gear', id }))
    ];
    for (let i = contents.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = contents[i]; contents[i] = contents[j]; contents[j] = t;
    }

    let cursor = 0;
    while (chests.length < contents.length && cursor < openCells.length) {
      const [cx, cy] = openCells[cursor++];
      if (chests.some(c => Math.hypot(c.x - (cx + 0.5), c.y - (cy + 0.5)) < 6.0)) continue;
      chests.push({
        id: chests.length,
        x: cx + 0.5,
        y: cy + 0.5,
        loot: contents[chests.length],
        opened: false,
        progress: 0
      });
    }

    // Place Hiding Bushes (26 clumps) & Mossy Mud Puddles (16)
    let bushes = 0;
    while (bushes < 26 && cursor < openCells.length) {
      const [bx, by] = openCells[cursor++];
      if (grid[by][bx] !== RTILES.FLOOR && grid[by][bx] !== RTILES.COURTYARD) continue;
      if (chests.some(c => Math.hypot(c.x - (bx + 0.5), c.y - (by + 0.5)) < 2.2)) continue;
      grid[by][bx] = RTILES.BUSH;
      bushes++;
      if (rng() < 0.58) {
        for (const [dx, dy] of DIRS) {
          const nx = bx + dx, ny = by + dy;
          if (nx > 1 && ny > 1 && nx < COLS - 2 && ny < ROWS - 2 && grid[ny][nx] === RTILES.FLOOR) {
            grid[ny][nx] = RTILES.BUSH;
            break;
          }
        }
      }
    }

    let muds = 0;
    while (muds < 16 && cursor < openCells.length) {
      const [mx, my] = openCells[cursor++];
      if (grid[my][mx] !== RTILES.FLOOR) continue;
      grid[my][mx] = RTILES.MUD;
      muds++;
    }

    // Place eerie flickering Vietnamese oil lanterns
    const lanterns = [];
    for (let y = 2; y < ROWS - 2; y += 5) {
      for (let x = 3; x < COLS - 3; x += 6) {
        if (grid[y][x] === RTILES.WALL && rng() < 0.62) {
          lanterns.push({ x: x + 0.5, y: y + 0.45, phase: rng() * 6.28 });
        }
      }
    }

    return {
      mapIdx: mapIdx % RITUAL_MAPS.length,
      seed,
      theme,
      cols: COLS,
      rows: ROWS,
      grid,
      altars,
      gates,
      chests,
      lanterns,
      wardenSpawn,
      runnerSpawns
    };
  }

  RN.RitualData = {
    CFG: RCFG,
    TILES: RTILES,
    RUNNER_ROLES,
    ROLE_BY_ID,
    WARDENS,
    WARDEN_BY_ID,
    RELICS,
    GEAR_ITEMS,
    GEAR_POOL,
    MAPS: RITUAL_MAPS,
    bfs: bfsRitual,
    generateMap: generateRitualMap
  };
})(window);
