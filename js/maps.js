(function (global) {
  'use strict';
  const RN = (global.RunNow = global.RunNow || {});
  const { COLS, ROWS, TILE, WIDTH, HEIGHT } = RN.CFG;
  const T = RN.TILES;
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  const BIOMES = [
    {
      id: 'san_dinh',
      name: 'Sân Đình Làng Quê',
      icon: '🏛️',
      subtitle: 'Gạch bát tràng, cột đình đỏ & đèn lồng ấm áp',
      ambient: 'warm',
      floorA: '#dfb17a',
      floorB: '#d6a46b',
      grout: 'rgba(122, 69, 34, 0.22)',
      wallTop: '#b7422d',
      wallFront: '#7d2618',
      wallTrim: '#f2b84b',
      bushColor: '#3f8a41',
      bushHi: '#6bc459',
      mudColor: '#7a5a3a',
      particle: '#ffd56b',
      bushCount: 4,
      mudCount: 2,
      padCount: 2,
      wallStyle: 'temple',
      genWall: (x, y, rng) => {
        if (x % 4 === 2 && y % 3 !== 0 && y > 1 && y < ROWS - 2) return true;
        if ((y === 4 || y === ROWS - 5) && (x === 5 || x === COLS - 6)) return true;
        return rng() < 0.06;
      }
    },
    {
      id: 'dong_lua',
      name: 'Cánh Đồng Lúa Chín',
      icon: '🌾',
      subtitle: 'Bờ ruộng quanh co, ụ rơm vàng & bụi lúa ẩn nấp',
      ambient: 'day',
      floorA: '#c6d96a',
      floorB: '#b9ce5b',
      grout: 'rgba(92, 118, 34, 0.16)',
      wallTop: '#dca838',
      wallFront: '#9c6c19',
      wallTrim: '#ffe07d',
      bushColor: '#e2bd3a',
      bushHi: '#fff08a',
      mudColor: '#6d5836',
      particle: '#fff199',
      bushCount: 7,
      mudCount: 4,
      padCount: 2,
      wallStyle: 'haystack',
      genWall: (x, y, rng) => {
        if ((x + y) % 5 === 0 && rng() < 0.65) return true;
        return rng() < 0.18;
      }
    },
    {
      id: 'ngo_nho',
      name: 'Ngõ Nhỏ Phố Cũ',
      icon: '🏮',
      subtitle: 'Tường vàng rêu phong, mái ngói đỏ & lối tắt ngoắt ngoéo',
      ambient: 'warm',
      floorA: '#c9c4b8',
      floorB: '#beb8ab',
      grout: 'rgba(70, 66, 58, 0.22)',
      wallTop: '#e0b354',
      wallFront: '#a67b2e',
      wallTrim: '#b8422b',
      bushColor: '#488c4b',
      bushHi: '#7cc26b',
      mudColor: '#5c6b73',
      particle: '#ffb74d',
      bushCount: 3,
      mudCount: 3,
      padCount: 2,
      wallStyle: 'alley',
      genWall: (x, y, rng) => {
        if (x % 2 === 0 && y % 2 === 0 && rng() < 0.72) return true;
        if ((x % 2 === 0 || y % 2 === 0) && rng() < 0.15) return true;
        return false;
      }
    },
    {
      id: 'san_truong',
      name: 'Sân Trường Giờ Ra Chơi',
      icon: '🏫',
      subtitle: 'Kẻ ô nhảy lò cò, dãy lớp học & hoa phượng đỏ rơi',
      ambient: 'day',
      floorA: '#e8d8b2',
      floorB: '#dfd0a8',
      grout: 'rgba(130, 114, 82, 0.15)',
      wallTop: '#3f9599',
      wallFront: '#256166',
      wallTrim: '#f7ead0',
      bushColor: '#43964d',
      bushHi: '#77cc6d',
      mudColor: '#698a96',
      particle: '#ff5252',
      bushCount: 4,
      mudCount: 2,
      padCount: 3,
      wallStyle: 'school',
      genWall: (x, y, rng) => {
        if ((y === 3 || y === 7 || y === 11) && x % 6 !== 3 && x % 6 !== 0 && x > 1 && x < COLS - 2) return true;
        return rng() < 0.05;
      }
    },
    {
      id: 'ao_lang',
      name: 'Ao Làng Hoa Sen',
      icon: '🪷',
      subtitle: 'Cầu tre qua ao, mặt nước lấp lánh & hoa sen hồng',
      ambient: 'day',
      floorA: '#9ed17f',
      floorB: '#91c772',
      grout: 'rgba(56, 108, 42, 0.14)',
      wallTop: '#3b95d4',
      wallFront: '#216194',
      wallTrim: '#8be0ff',
      bushColor: '#3a8c4c',
      bushHi: '#6ed478',
      mudColor: '#6b5c3e',
      particle: '#ffb3d9',
      bushCount: 5,
      mudCount: 4,
      padCount: 2,
      wallStyle: 'water',
      genWall: (x, y, rng) => {
        const d1 = Math.hypot((x - 6) * 0.95, (y - 7) * 1.15);
        const d2 = Math.hypot((x - 16) * 0.95, (y - 7) * 1.15);
        if (d1 < 2.7 || d2 < 2.7) return true;
        if (Math.abs(x - 11) <= 1 && (y === 3 || y === 11)) return true;
        return rng() < 0.05;
      }
    },
    {
      id: 'cho_que',
      name: 'Chợ Quê Cuối Tuần',
      icon: '🧺',
      subtitle: 'Lều bạt sặc sỡ, sạp trái cây & hẻm chợ nhộn nhịp',
      ambient: 'warm',
      floorA: '#d9c5a0',
      floorB: '#cfb991',
      grout: 'rgba(105, 84, 54, 0.18)',
      wallTop: '#e35d42',
      wallFront: '#9c3120',
      wallTrim: '#fff3d1',
      bushColor: '#4b9944',
      bushHi: '#88d669',
      mudColor: '#786246',
      particle: '#ffab40',
      bushCount: 3,
      mudCount: 3,
      padCount: 3,
      wallStyle: 'market',
      genWall: (x, y, rng) => {
        if ((x % 5 === 2 || x % 5 === 3) && (y % 4 === 2) && x > 1 && x < COLS - 2) return true;
        if ((y === 5 || y === 9) && (x === 11)) return true;
        return rng() < 0.09;
      }
    },
    {
      id: 'rung_tre',
      name: 'Rừng Tre Xanh Mát',
      icon: '🎋',
      subtitle: 'Khóm tre đung đưa, tán lá rậm rạp tha hồ phục kích',
      ambient: 'cool',
      floorA: '#8ec474',
      floorB: '#81b868',
      grout: 'rgba(38, 84, 34, 0.14)',
      wallTop: '#338547',
      wallFront: '#1b522a',
      wallTrim: '#a5e68c',
      bushColor: '#2d7a42',
      bushHi: '#69c96c',
      mudColor: '#5c5338',
      particle: '#c5f799',
      bushCount: 8,
      mudCount: 3,
      padCount: 2,
      wallStyle: 'bamboo',
      genWall: (x, y, rng) => {
        const wave = Math.sin(x * 0.65) * 2.2 + 7;
        if (Math.abs(y - wave) < 1.2 && x % 3 !== 0) return true;
        return rng() < 0.17;
      }
    },
    {
      id: 'trung_thu',
      name: 'Đêm Hội Trung Thu',
      icon: '🌕',
      subtitle: 'Đèn ông sao rực sáng trong đêm hội — siêu hồi hộp!',
      ambient: 'night',
      floorA: '#2a3559',
      floorB: '#242e4f',
      grout: 'rgba(130, 154, 230, 0.14)',
      wallTop: '#5e3d78',
      wallFront: '#38204d',
      wallTrim: '#ffd15c',
      bushColor: '#255c52',
      bushHi: '#42a38a',
      mudColor: '#1f3654',
      particle: '#ffe066',
      bushCount: 5,
      mudCount: 2,
      padCount: 3,
      wallStyle: 'lantern',
      genWall: (x, y, rng) => {
        if ((x === 6 || x === 16) && y >= 3 && y <= 11 && y !== 7) return true;
        if ((y === 4 || y === 10) && x >= 9 && x <= 13 && x !== 11) return true;
        return rng() < 0.10;
      }
    }
  ];

  function bfs(grid, sx, sy) {
    const dist = Array.from({ length: ROWS }, () => new Int16Array(COLS).fill(999));
    const q = [];
    if (!grid[sy] || grid[sy][sx] === T.WALL) return { dist, cells: q };
    dist[sy][sx] = 0;
    q.push([sx, sy]);
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i];
      const nd = dist[y][x] + 1;
      for (let d = 0; d < 4; d++) {
        const nx = x + DIRS[d][0];
        const ny = y + DIRS[d][1];
        if (nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS && grid[ny][nx] !== T.WALL && dist[ny][nx] > nd) {
          dist[ny][nx] = nd;
          q.push([nx, ny]);
        }
      }
    }
    return { dist, cells: q };
  }

  function generateMapData(biomeIdx, seed, protectedCells) {
    const biome = BIOMES[biomeIdx % BIOMES.length];
    const rng = RN.seededRng(seed);
    const keep = protectedCells && protectedCells.length ? protectedCells : [[2, 2], [COLS - 3, ROWS - 3]];

    let grid = null;
    let reachable = [];

    for (let attempt = 0; attempt < 45; attempt++) {
      grid = Array.from({ length: ROWS }, (_, y) =>
        Array.from({ length: COLS }, (_, x) => {
          if (x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1) return T.WALL;
          if (attempt > 38) return rng() < 0.10 ? T.WALL : T.FLOOR;
          return biome.genWall(x, y, rng) ? T.WALL : T.FLOOR;
        })
      );

      // Keep safe breathing space around every player so nobody gets walled in
      for (const [px, py] of keep) {
        const cx = RN.clamp(Math.floor(px), 1, COLS - 2);
        const cy = RN.clamp(Math.floor(py), 1, ROWS - 2);
        grid[cy][cx] = T.FLOOR;
        for (const [dx, dy] of DIRS) {
          const nx = cx + dx, ny = cy + dy;
          if (nx > 0 && ny > 0 && nx < COLS - 1 && ny < ROWS - 1) {
            if (rng() < 0.85) grid[ny][nx] = T.FLOOR;
          }
        }
      }

      // Reduce frustrating dead ends so chases have fun loops
      for (let y = 1; y < ROWS - 1; y++) {
        for (let x = 1; x < COLS - 1; x++) {
          if (grid[y][x] === T.WALL) continue;
          let open = 0;
          const walls = [];
          for (const [dx, dy] of DIRS) {
            const nx = x + dx, ny = y + dy;
            if (grid[ny][nx] !== T.WALL) open++;
            else if (nx > 0 && ny > 0 && nx < COLS - 1 && ny < ROWS - 1) walls.push([nx, ny]);
          }
          if (open <= 1 && walls.length && rng() < 0.72) {
            const pick = walls[Math.floor(rng() * walls.length)];
            grid[pick[1]][pick[0]] = T.FLOOR;
          }
        }
      }

      const p0 = [RN.clamp(Math.floor(keep[0][0]), 1, COLS - 2), RN.clamp(Math.floor(keep[0][1]), 1, ROWS - 2)];
      const res = bfs(grid, p0[0], p0[1]);
      let allConnected = true;
      for (const [px, py] of keep) {
        const cx = RN.clamp(Math.floor(px), 1, COLS - 2);
        const cy = RN.clamp(Math.floor(py), 1, ROWS - 2);
        if (res.dist[cy][cx] >= 999) { allConnected = false; break; }
      }
      if (allConnected && res.cells.length >= 165) {
        // Fill disconnected islands as walls
        for (let y = 1; y < ROWS - 1; y++) {
          for (let x = 1; x < COLS - 1; x++) {
            if (res.dist[y][x] >= 999) grid[y][x] = T.WALL;
          }
        }
        reachable = res.cells;
        break;
      }
    }

    // Place interactive tiles (bushes, mud puddles, jump pads) away from protected spots
    const isProtected = (x, y) => keep.some(([px, py]) => Math.hypot(x - px, y - py) < 1.8);
    const candidates = reachable.filter(([x, y]) => !isProtected(x, y));
    const shuffle = (arr) => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
      }
      return arr;
    };
    shuffle(candidates);

    let cursor = 0;
    // Place bushes (clusters of 1-2 tiles for exciting hiding!)
    let placedBushes = 0;
    while (placedBushes < biome.bushCount && cursor < candidates.length) {
      const [bx, by] = candidates[cursor++];
      if (grid[by][bx] !== T.FLOOR) continue;
      grid[by][bx] = T.BUSH;
      placedBushes++;
      // Try adding an adjacent bush to form a cozy clump
      if (rng() < 0.6) {
        for (const [dx, dy] of DIRS) {
          const nx = bx + dx, ny = by + dy;
          if (nx > 0 && ny > 0 && nx < COLS - 1 && ny < ROWS - 1 && grid[ny][nx] === T.FLOOR && !isProtected(nx, ny)) {
            grid[ny][nx] = T.BUSH;
            break;
          }
        }
      }
    }

    // Place mud puddles
    let placedMuds = 0;
    while (placedMuds < biome.mudCount && cursor < candidates.length) {
      const [mx, my] = candidates[cursor++];
      if (grid[my][mx] !== T.FLOOR) continue;
      grid[my][mx] = T.MUD;
      placedMuds++;
    }

    // Place jump pads spaced nicely apart
    const pads = [];
    while (pads.length < biome.padCount && cursor < candidates.length) {
      const [jx, jy] = candidates[cursor++];
      if (grid[jy][jx] !== T.FLOOR) continue;
      if (pads.some(([ox, oy]) => Math.hypot(jx - ox, jy - oy) < 5)) continue;
      grid[jy][jx] = T.PAD;
      pads.push([jx, jy]);
    }

    return buildVisualMeta({ biomeIdx: biomeIdx % BIOMES.length, seed, grid });
  }

  function buildVisualMeta(mapState) {
    const biome = BIOMES[mapState.biomeIdx % BIOMES.length];
    const rng = RN.seededRng((mapState.seed ^ 0x9e3779b9) >>> 0);
    const lanterns = [];
    const decors = [];
    const awningColors = {};

    for (let y = 1; y < ROWS - 1; y++) {
      for (let x = 1; x < COLS - 1; x++) {
        const v = mapState.grid[y][x];
        if (v === T.WALL) {
          if ((biome.wallStyle === 'lantern' || biome.wallStyle === 'temple' || biome.wallStyle === 'alley') && rng() < 0.22) {
            lanterns.push({ x: x + 0.5, y: y + 0.4, phase: rng() * 6.28, color: rng() < 0.5 ? '#ffca28' : '#ff6b6b' });
          }
          if (biome.wallStyle === 'water' && rng() < 0.34) {
            decors.push({ type: 'lotus', x: x + 0.25 + rng() * 0.5, y: y + 0.25 + rng() * 0.5, hasFlower: rng() < 0.52, phase: rng() * 6.28 });
          }
          if (biome.wallStyle === 'market') {
            awningColors[`${x},${y}`] = ['#e53935', '#1e88e5', '#fb8c00', '#43a047'][(x + y) % 4];
          }
        } else if (v === T.FLOOR && rng() < 0.12) {
          decors.push({ type: 'pebble', x: x + 0.2 + rng() * 0.6, y: y + 0.2 + rng() * 0.6, r: 1.5 + rng() * 2.5, rot: rng() * 6.28 });
        }
      }
    }
    // Guarantee at least 4 lanterns in Night Lantern festival
    if (biome.ambient === 'night' && lanterns.length < 5) {
      for (let i = 0; i < 6; i++) {
        lanterns.push({
          x: 3 + (i % 3) * 8 + rng() * 2,
          y: 3 + Math.floor(i / 3) * 8 + rng() * 2,
          phase: rng() * 6.28,
          color: i % 2 === 0 ? '#ffd54f' : '#ff7043'
        });
      }
    }

    mapState.biome = biome;
    mapState.lanterns = lanterns;
    mapState.decors = decors;
    mapState.awningColors = awningColors;
    return mapState;
  }

  class MapRenderer {
    constructor() {
      this.floorCanvas = document.createElement('canvas');
      this.floorCanvas.width = WIDTH;
      this.floorCanvas.height = HEIGHT;
      this.floorCtx = this.floorCanvas.getContext('2d');

      this.lightCanvas = document.createElement('canvas');
      this.lightCanvas.width = WIDTH;
      this.lightCanvas.height = HEIGHT;
      this.lightCtx = this.lightCanvas.getContext('2d');

      this.cachedKey = '';
      this.ambientParticles = [];
      this.rustleMap = new Map(); // "x,y" -> rustle intensity 0..1
    }

    triggerRustle(tx, ty) {
      this.rustleMap.set(`${tx},${ty}`, 1.0);
    }

    initAmbient(biome) {
      this.ambientParticles = [];
      const count = biome.ambient === 'night' ? 28 : 22;
      for (let i = 0; i < count; i++) {
        this.ambientParticles.push({
          x: Math.random() * WIDTH,
          y: Math.random() * HEIGHT,
          vx: 10 + Math.random() * 18,
          vy: 6 + Math.random() * 14,
          size: 2.5 + Math.random() * 3.5,
          phase: Math.random() * 6.28
        });
      }
    }

    bakeFloor(mapState) {
      const key = `${mapState.biomeIdx}_${mapState.seed}`;
      if (this.cachedKey === key) return;
      this.cachedKey = key;

      const ctx = this.floorCtx;
      const biome = mapState.biome;
      const grid = mapState.grid;
      const rng = RN.seededRng(mapState.seed + 777);
      this.initAmbient(biome);

      // Checkerboard textured floor tiles
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          const px = x * TILE, py = y * TILE;
          ctx.fillStyle = (x + y) % 2 === 0 ? biome.floorA : biome.floorB;
          ctx.fillRect(px, py, TILE, TILE);

          // Subtle tile border / grout
          ctx.strokeStyle = biome.grout;
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);

          // Biome-specific ground detailing
          if (biome.id === 'san_dinh' && rng() < 0.25) {
            ctx.fillStyle = 'rgba(130, 62, 24, 0.08)';
            ctx.fillRect(px + 4, py + 4, TILE - 8, TILE - 8);
          } else if (biome.id === 'dong_lua' || biome.id === 'rung_tre' || biome.id === 'ao_lang') {
            if (rng() < 0.45) {
              ctx.strokeStyle = 'rgba(42, 92, 34, 0.18)';
              ctx.beginPath();
              const gx = px + 8 + rng() * (TILE - 16);
              const gy = py + 14 + rng() * (TILE - 20);
              ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 7);
              ctx.moveTo(gx, gy); ctx.lineTo(gx + 3, gy - 6);
              ctx.stroke();
            }
          } else if (biome.id === 'ngo_nho') {
            // Cobblestone arcs
            ctx.fillStyle = 'rgba(255,255,255,0.08)';
            ctx.beginPath();
            ctx.roundRect(px + 4, py + 4, 16, 14, 4);
            ctx.roundRect(px + 23, py + 22, 16, 15, 4);
            ctx.fill();
          }
        }
      }

      // Schoolyard hopscotch chalk drawing in center
      if (biome.id === 'san_truong') {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 3]);
        const cx = 10 * TILE + 8, cy = 5 * TILE + 6;
        for (let i = 0; i < 4; i++) {
          ctx.strokeRect(cx + i * 32, cy, 30, 30);
        }
        ctx.beginPath();
        ctx.arc(cx + 145, cy + 15, 16, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
        ctx.restore();
      }

      // Pebbles & floor accents
      for (const d of mapState.decors) {
        if (d.type === 'pebble') {
          ctx.fillStyle = 'rgba(0,0,0,0.09)';
          ctx.beginPath();
          ctx.ellipse(d.x * TILE, d.y * TILE, d.r * 1.3, d.r * 0.85, d.rot, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Soft ground drop shadow beneath walls for 2.5D depth
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          if (grid[y][x] === T.WALL && y + 1 < ROWS && grid[y + 1][x] !== T.WALL) {
            const grad = ctx.createLinearGradient(0, (y + 1) * TILE, 0, (y + 1) * TILE + 12);
            grad.addColorStop(0, 'rgba(0,0,0,0.28)');
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = grad;
            ctx.fillRect(x * TILE, (y + 1) * TILE, TILE, 12);
          }
        }
      }

      // Static Mud puddles
      for (let y = 1; y < ROWS - 1; y++) {
        for (let x = 1; x < COLS - 1; x++) {
          if (grid[y][x] === T.MUD) {
            const cx = (x + 0.5) * TILE, cy = (y + 0.5) * TILE;
            ctx.save();
            ctx.fillStyle = biome.mudColor;
            ctx.globalAlpha = 0.78;
            ctx.beginPath();
            ctx.ellipse(cx, cy + 2, TILE * 0.43, TILE * 0.33, 0.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(cx + 11, cy - 6, TILE * 0.22, TILE * 0.16, -0.3, 0, Math.PI * 2);
            ctx.fill();
            // Wet sheen
            ctx.fillStyle = 'rgba(255,255,255,0.22)';
            ctx.beginPath();
            ctx.ellipse(cx - 6, cy - 3, 9, 4, -0.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }
    }

    drawBase(ctx, mapState, time, morphProgress) {
      this.bakeFloor(mapState);
      ctx.drawImage(this.floorCanvas, 0, 0);

      // Decay bush rustles
      for (const [k, v] of this.rustleMap.entries()) {
        if (v <= 0.02) this.rustleMap.delete(k);
        else this.rustleMap.set(k, v * 0.91);
      }

      const grid = mapState.grid;
      const biome = mapState.biome;
      const pop = morphProgress < 1 ? (1 - Math.pow(1 - morphProgress, 3)) : 1;

      // Jump pads (animated straw/bounce mat)
      for (let y = 1; y < ROWS - 1; y++) {
        for (let x = 1; x < COLS - 1; x++) {
          if (grid[y][x] === T.PAD) {
            const cx = (x + 0.5) * TILE, cy = (y + 0.5) * TILE;
            const pulse = 1 + Math.sin(time * 6 + x + y) * 0.06;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.scale(pulse, pulse);
            // Outer glow
            ctx.fillStyle = 'rgba(255, 193, 7, 0.25)';
            ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
            // Woven cushion
            ctx.fillStyle = '#ff9800';
            ctx.strokeStyle = '#fff3e0';
            ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            // Animated bounce chevrons
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2.6;
            ctx.lineCap = 'round';
            const off = Math.sin(time * 7) * 2;
            ctx.beginPath();
            ctx.moveTo(-6, 3 + off); ctx.lineTo(0, -3 + off); ctx.lineTo(6, 3 + off);
            ctx.moveTo(-4, 7 + off); ctx.lineTo(0, 3 + off); ctx.lineTo(4, 7 + off);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // 2.5D Walls
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          if (grid[y][x] !== T.WALL) continue;
          this.drawWallTile(ctx, biome, grid, x, y, time, pop, mapState);
        }
      }

      // Water lotus decors on top of water walls
      if (biome.wallStyle === 'water') {
        for (const d of mapState.decors) {
          if (d.type !== 'lotus') continue;
          const lx = d.x * TILE, ly = d.y * TILE + Math.sin(time * 2.2 + d.phase) * 1.5;
          ctx.save();
          ctx.fillStyle = '#389c4c';
          ctx.beginPath();
          ctx.arc(lx, ly, 10, 0.25, Math.PI * 2 - 0.25);
          ctx.lineTo(lx, ly);
          ctx.closePath();
          ctx.fill();
          if (d.hasFlower) {
            ctx.fillStyle = '#ff85b3';
            for (let p = 0; p < 5; p++) {
              const a = (p / 5) * Math.PI * 2 + d.phase;
              ctx.beginPath();
              ctx.ellipse(lx + Math.cos(a) * 3.5, ly + Math.sin(a) * 3.5, 4.2, 2.4, a, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.fillStyle = '#ffe066';
            ctx.beginPath(); ctx.arc(lx, ly, 2.5, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }
      }
    }

    drawWallTile(ctx, biome, grid, x, y, time, pop, mapState) {
      const px = x * TILE, py = y * TILE;
      const isBorder = x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1;
      const scale = isBorder ? 1 : pop;
      const cx = px + TILE * 0.5, cy = py + TILE * 0.5;

      ctx.save();
      if (scale < 0.999) {
        ctx.translate(cx, cy);
        ctx.scale(scale, scale);
        ctx.translate(-cx, -cy);
      }

      if (biome.wallStyle === 'water') {
        // Animated shimmering pond tile
        ctx.fillStyle = biome.wallTop;
        ctx.fillRect(px, py, TILE, TILE);
        // Shoreline foam where touching land
        ctx.fillStyle = 'rgba(204, 242, 255, 0.45)';
        if (y > 0 && grid[y - 1][x] !== T.WALL) ctx.fillRect(px, py, TILE, 5);
        if (y < ROWS - 1 && grid[y + 1][x] !== T.WALL) ctx.fillRect(px, py + TILE - 4, TILE, 4);
        if (x > 0 && grid[y][x - 1] !== T.WALL) ctx.fillRect(px, py, 4, TILE);
        if (x < COLS - 1 && grid[y][x + 1] !== T.WALL) ctx.fillRect(px + TILE - 4, py, 4, TILE);
        // Ripple wave
        const wave = Math.sin(time * 2.5 + x * 0.8 + y * 0.6) * 4;
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(px + 9 + wave, py + 22);
        ctx.quadraticCurveTo(px + 18 + wave, py + 18, px + 27 + wave, py + 22);
        ctx.stroke();
        ctx.restore();
        return;
      }

      if (biome.wallStyle === 'haystack' && !isBorder) {
        // Cute round golden haystack!
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath(); ctx.ellipse(cx, cy + 14, 19, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = biome.wallFront;
        ctx.beginPath(); ctx.arc(cx, cy + 2, 18, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = biome.wallTop;
        ctx.beginPath(); ctx.arc(cx, cy - 3, 17, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = biome.wallTrim;
        ctx.beginPath(); ctx.arc(cx - 4, cy - 7, 8, 0, Math.PI * 2); ctx.fill();
        // Straw lines
        ctx.strokeStyle = '#9e6b1b';
        ctx.lineWidth = 1.3;
        for (let i = 0; i < 6; i++) {
          const a = i * 1.05;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * 5, cy - 3 + Math.sin(a) * 5);
          ctx.lineTo(cx + Math.cos(a) * 15, cy - 3 + Math.sin(a) * 15);
          ctx.stroke();
        }
        ctx.restore();
        return;
      }

      if (biome.wallStyle === 'bamboo' && !isBorder) {
        // Swaying emerald bamboo cluster
        const sway = Math.sin(time * 2.2 + x + y) * 2.2;
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath(); ctx.ellipse(cx, cy + 14, 17, 7, 0, 0, Math.PI * 2); ctx.fill();
        const stalks = [[-8, 6], [7, 5], [0, -3], [-6, -7], [8, -6]];
        for (const [ox, oy] of stalks) {
          ctx.fillStyle = '#1f5e2e';
          ctx.beginPath(); ctx.arc(cx + ox, cy + oy + 2, 7.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#3ca655';
          ctx.beginPath(); ctx.arc(cx + ox + sway * 0.4, cy + oy - 2, 7, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#9cf089';
          ctx.beginPath(); ctx.arc(cx + ox - 2 + sway * 0.4, cy + oy - 4, 2.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
        return;
      }

      // 2.5D Extruded architectural block (Sân Đình, Ngõ Nhỏ, Sân Trường, Chợ Quê, Trung Thu, Borders)
      const frontH = 12;
      // Front face (darker)
      ctx.fillStyle = biome.wallFront;
      ctx.beginPath();
      ctx.roundRect(px + 1, py + 4, TILE - 2, TILE - 5, 6);
      ctx.fill();

      // Top cap (brighter)
      let topColor = biome.wallTop;
      if (biome.wallStyle === 'market' && !isBorder && mapState.awningColors) {
        const aw = mapState.awningColors[`${x},${y}`];
        if (aw) topColor = aw;
      }
      ctx.fillStyle = topColor;
      ctx.beginPath();
      ctx.roundRect(px + 1, py + 1, TILE - 2, TILE - frontH, 6);
      ctx.fill();

      // Roof/trim accent stripe
      if (biome.wallStyle === 'market' && !isBorder) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(px + 9, py + 2, 7, TILE - frontH - 2);
        ctx.fillRect(px + 25, py + 2, 7, TILE - frontH - 2);
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(px + 5, py + 3, TILE - 10, 4);
        if (biome.wallStyle === 'temple' || biome.wallStyle === 'alley') {
          // Subtle tiled roof ribs
          ctx.fillStyle = 'rgba(0,0,0,0.12)';
          for (let rx = 8; rx < TILE - 6; rx += 9) {
            ctx.fillRect(px + rx, py + 7, 3, TILE - frontH - 8);
          }
        }
      }

      // Gold trim line along front ridge
      ctx.fillStyle = biome.wallTrim;
      ctx.globalAlpha = 0.65;
      ctx.fillRect(px + 3, py + TILE - frontH - 1, TILE - 6, 2);
      ctx.restore();
    }

    // Drawn AFTER players so players stepping in bushes look partially concealed!
    drawBushesAndCanopy(ctx, mapState, time, players, localIndex) {
      const grid = mapState.grid;
      const biome = mapState.biome;

      for (let y = 1; y < ROWS - 1; y++) {
        for (let x = 1; x < COLS - 1; x++) {
          if (grid[y][x] !== T.BUSH) continue;
          const cx = (x + 0.5) * TILE, cy = (y + 0.5) * TILE;
          const rustle = this.rustleMap.get(`${x},${y}`) || 0;
          const sway = Math.sin(time * (3 + rustle * 18) + x * 1.7 + y) * (1.8 + rustle * 4.5);

          // Slightly translucent if local player is inside so they can still see themselves clearly!
          let alpha = 0.94;
          if (players && players[localIndex]) {
            const lp = players[localIndex];
            if (Math.hypot(lp.x - (x + 0.5), lp.y - (y + 0.5)) < 1.1) alpha = 0.55;
          }

          ctx.save();
          ctx.globalAlpha = alpha;
          // Shadow
          ctx.fillStyle = 'rgba(0,0,0,0.18)';
          ctx.beginPath(); ctx.ellipse(cx, cy + 12, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
          // Leaf puffs
          ctx.fillStyle = biome.bushColor;
          ctx.beginPath();
          ctx.arc(cx - 9 + sway * 0.5, cy + 2, 12, 0, Math.PI * 2);
          ctx.arc(cx + 9 + sway * 0.5, cy + 3, 11.5, 0, Math.PI * 2);
          ctx.arc(cx + sway, cy - 6, 13, 0, Math.PI * 2);
          ctx.fill();
          // Highlight puffs
          ctx.fillStyle = biome.bushHi;
          ctx.beginPath();
          ctx.arc(cx - 5 + sway, cy - 8, 6.5, 0, Math.PI * 2);
          ctx.arc(cx + 7 + sway * 0.8, cy - 3, 5.5, 0, Math.PI * 2);
          ctx.fill();
          // Rustle indicator leaves when disturbed
          if (rustle > 0.25) {
            ctx.fillStyle = '#fff9c4';
            ctx.beginPath();
            ctx.arc(cx + Math.sin(time * 25) * 14, cy - 14 - rustle * 8, 3, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // Hanging glowing lanterns
      for (const l of mapState.lanterns) {
        const lx = l.x * TILE, ly = l.y * TILE;
        const glow = 0.65 + Math.sin(time * 3.5 + l.phase) * 0.2;
        ctx.save();
        const rad = ctx.createRadialGradient(lx, ly, 2, lx, ly, biome.ambient === 'night' ? 42 : 24);
        rad.addColorStop(0, l.color);
        rad.addColorStop(1, 'rgba(255,200,80,0)');
        ctx.globalAlpha = glow * (biome.ambient === 'night' ? 0.55 : 0.35);
        ctx.fillStyle = rad;
        ctx.beginPath(); ctx.arc(lx, ly, biome.ambient === 'night' ? 42 : 24, 0, Math.PI * 2); ctx.fill();

        ctx.globalAlpha = 1;
        ctx.fillStyle = l.color;
        ctx.beginPath(); ctx.ellipse(lx, ly, 6, 7.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fffde7';
        ctx.beginPath(); ctx.arc(lx, ly, 2.6, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    drawGhostPreview(ctx, nextMap, time, timeLeft) {
      if (!nextMap) return;
      const pulse = 0.35 + Math.sin(time * 12) * 0.22;
      ctx.save();
      for (let y = 1; y < ROWS - 1; y++) {
        for (let x = 1; x < COLS - 1; x++) {
          if (nextMap.grid[y][x] === T.WALL) {
            const px = x * TILE, py = y * TILE;
            ctx.fillStyle = `rgba(255, 213, 79, ${pulse * 0.35})`;
            ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
            ctx.strokeStyle = `rgba(255, 241, 118, ${0.55 + pulse * 0.4})`;
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 4]);
            ctx.strokeRect(px + 4, py + 4, TILE - 8, TILE - 8);
          }
        }
      }
      ctx.restore();
    }

    drawAtmosphere(ctx, mapState, players, event, dt, time) {
      const biome = mapState.biome;

      // Drifting ambient leaves / petals / fireflies
      ctx.save();
      for (const p of this.ambientParticles) {
        p.x += (p.vx + Math.sin(time + p.phase) * 8) * dt;
        p.y += p.vy * dt;
        if (p.x > WIDTH + 10) p.x = -10;
        if (p.y > HEIGHT + 10) p.y = -10;
        ctx.fillStyle = biome.particle;
        ctx.globalAlpha = biome.ambient === 'night' ? (0.45 + Math.sin(time * 4 + p.phase) * 0.35) : 0.55;
        ctx.beginPath();
        if (biome.ambient === 'night') {
          ctx.arc(p.x, p.y, p.size * 0.7, 0, Math.PI * 2);
        } else {
          ctx.ellipse(p.x, p.y, p.size, p.size * 0.5, time + p.phase, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      ctx.restore();

      // Rain mini-event streaks
      if (event && event.id === 'rain') {
        ctx.save();
        ctx.strokeStyle = 'rgba(180, 230, 255, 0.38)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < 45; i++) {
          const rx = ((i * 97 + time * 420) % (WIDTH + 60)) - 30;
          const ry = ((i * 53 + time * 760) % (HEIGHT + 60)) - 30;
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 7, ry + 16);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Warm afternoon sunlit tint
      if (biome.ambient === 'warm' && !(event && event.id === 'twilight')) {
        ctx.save();
        const grad = ctx.createRadialGradient(WIDTH * 0.2, HEIGHT * 0.1, 40, WIDTH * 0.5, HEIGHT * 0.5, WIDTH * 0.8);
        grad.addColorStop(0, 'rgba(255, 224, 130, 0.14)');
        grad.addColorStop(1, 'rgba(255, 138, 101, 0.06)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        ctx.restore();
      }

      // Night Festival / Twilight Dynamic Spotlight Mask!
      const isDark = biome.ambient === 'night' || (event && event.id === 'twilight');
      if (isDark) {
        const lctx = this.lightCtx;
        lctx.clearRect(0, 0, WIDTH, HEIGHT);
        lctx.fillStyle = biome.ambient === 'night' ? 'rgba(12, 16, 36, 0.56)' : 'rgba(32, 16, 46, 0.38)';
        lctx.fillRect(0, 0, WIDTH, HEIGHT);

        lctx.globalCompositeOperation = 'destination-out';
        const punch = (cx, cy, r) => {
          const g = lctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r);
          g.addColorStop(0, 'rgba(0,0,0,1)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          lctx.fillStyle = g;
          lctx.beginPath(); lctx.arc(cx, cy, r, 0, Math.PI * 2); lctx.fill();
        };

        for (const p of players) {
          punch(p.x * TILE, p.y * TILE, 145);
        }
        for (const l of mapState.lanterns) {
          punch(l.x * TILE, l.y * TILE, 95);
        }
        lctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(this.lightCanvas, 0, 0);
      }
    }
  }

  RN.Maps = {
    BIOMES,
    bfs,
    generateMapData,
    buildVisualMeta,
    MapRenderer
  };
})(window);
