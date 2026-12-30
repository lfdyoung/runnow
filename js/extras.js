(function (g) {
  'use strict';
  const RN = g.RunNow;
  if (!RN || !RN.Maps || !RN.CFG) return;
  const B = RN.Maps.BIOMES;
  const { COLS, ROWS, TILE } = RN.CFG;
  const TAU = Math.PI * 2;

  /* ===== 40 map đuổi bắt bổ sung (tổng 48 map Cổ Điển): 10 bố cục x 8 cảnh x 5 thời điểm ===== */
  const mx = x => Math.min(x, COLS - 1 - x);
  const my = y => Math.min(y, ROWS - 1 - y);
  const LAYOUTS = [
    ['Bàn Cờ', (x, y) => x % 3 === 0 && y % 3 === 0],
    ['Xương Cá', (x, y) => (x % 4 === 0 && my(y) > 1 && y !== 7) || (y === 7 && x % 4 === 2)],
    ['Vòng Thành', (x, y) => ((mx(x) === 3 && my(y) >= 3) || (my(y) === 3 && mx(x) >= 3)) && x !== 11 && y !== 7],
    ['Chữ Thập', (x, y) => (mx(x) === 6 && my(y) >= 2 && my(y) <= 5) || (my(y) === 4 && mx(x) >= 4 && mx(x) <= 8)],
    ['Ziczac', (x, y) => y % 3 === 0 && (x + y * 3) % 9 > 2],
    ['Tổ Ong', (x, y) => y % 2 === 0 && (x + (y % 4 ? 0 : 3)) % 6 < 2],
    ['Xoáy Ốc', (x, y) => (y === 3 && x > 3 && x < 17) || (x === 18 && y > 2 && y < 11) || (y === 11 && x > 5 && x < 19) || (x === 4 && y > 4 && y < 12)],
    ['Bốn Sân', (x, y) => (x === 11 && y % 7 > 2) || (y === 7 && x % 6 > 2)],
    ['Đường Chéo', (x, y) => (mx(x) + my(y)) % 5 === 0 && mx(x) % 3 !== 0],
    ['Mê Cung', (x, y, r) => x % 2 === 0 && (y % 2 === 0 ? r() < 0.7 : r() < 0.28)]
  ];
  const MOODS = [
    ['Sớm Sương', '#cfe8f0', 0.30, 'cool', '🌫️'],
    ['Hoàng Hôn', '#ff7a3d', 0.28, 'warm', '🌇'],
    ['Đêm Trăng', '#101a4a', 0.55, 'night', '🌙'],
    ['Ngày Tuyết', '#ffffff', 0.45, 'cool', '❄️'],
    ['Mùa Nước Nổi', '#127a8c', 0.30, 'cool', '🌊']
  ];
  const mix = (a, b, t) => '#' + [1, 3, 5].map(i =>
    Math.round(parseInt(a.substr(i, 2), 16) * (1 - t) + parseInt(b.substr(i, 2), 16) * t)
      .toString(16).padStart(2, '0')
  ).join('');

  const base = B.slice(0, 8);
  let n = 0;
  MOODS.forEach(([mood, tint, t, ambient, icon]) => base.forEach(b => {
    const [lname, fn] = LAYOUTS[(n + Math.floor(n / 10)) % 10];
    const m = Object.assign({}, b, {
      id: 'x' + n++,
      icon,
      ambient,
      name: `${b.name.split(' ').slice(0, 3).join(' ')} • ${mood}`,
      subtitle: `Bố cục ${lname}, cảnh ${mood.toLowerCase()}`,
      genWall: (x, y, r) => fn(x, y, r) || r() < 0.025
    });
    ['floorA', 'floorB', 'wallTop', 'wallFront', 'bushColor', 'bushHi', 'mudColor'].forEach(k => {
      m[k] = mix(b[k], tint, t);
    });
    B.push(m);
  }));

  /* ===== Hiệu ứng vận động + tuyệt chiêu cho chế độ Cổ Điển (không làm méo chữ!) ===== */
  const mem = new WeakMap();
  const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, TAU); c.fill(); };
  const ring = (c, x, y, r, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, TAU); c.stroke(); };

  function track(p, time) {
    let s = mem.get(p);
    if (!s) mem.set(p, s = { x: p.x, y: p.y, t: time, cd: p.skillCd || 0, v: 0, dust: [], cast: 0, last: 0 });
    const dt = time - s.t;
    if (dt > 0) {
      const v = Math.hypot(p.x - s.x, p.y - s.y) / dt;
      s.v += ((v > 30 ? 0 : v) - s.v) * 0.25;
      if ((p.skillCd || 0) > s.cd + 2) s.cast = time;
      if (s.v > 2 && time - s.last > (s.v > 5.5 ? 0.055 : 0.14)) {
        s.dust.push({ x: p.x, y: p.y, t: time });
        s.last = time;
      }
      s.x = p.x; s.y = p.y; s.t = time; s.cd = p.skillCd || 0;
    }
    s.dust = s.dust.filter(d => time - d.t < 0.48);
    return s;
  }

  function skillFx(c, id, x, y, a) {
    c.save();
    c.globalAlpha *= (1 - a);
    const col = { ti: '#ffca28', bong: '#ff80ab', teo: '#ffee58', meo: '#ffab91', ut: '#80deea', vang: '#ffd54f' }[id] || '#fff';
    ring(c, x, y, 12 + a * (id === 'ut' ? 120 : 54), col, 5 * (1 - a) + 1);
    if (id === 'vang') [0.2, 0.4].forEach(d => ring(c, x, y, (a + d) * 98, col, 2));
    for (let i = 0; i < 10; i++) {
      const q = (i * TAU) / 10 + (id === 'ut' ? a * 6 : 0);
      const r = 14 + a * 50;
      const px = x + Math.cos(q) * r;
      const py = y + Math.sin(q) * r;
      if (id === 'ti') {
        c.strokeStyle = col; c.lineWidth = 3;
        c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(q + 0.5) * 14, py + Math.sin(q + 0.5) * 14); c.stroke();
      } else if (id === 'meo') {
        dot(c, px, py, 4, col);
        for (let k = -1; k < 2; k++) dot(c, px + k * 4, py - 6, 2, col);
      } else {
        dot(c, px, py - (id === 'teo' ? Math.sin(a * Math.PI) * 22 : 0), 4.2 * (1 - a) + 1, col);
      }
    }
    c.restore();
  }

  if (RN.Renderer && RN.Renderer.GameRenderer) {
    const GR = RN.Renderer.GameRenderer.prototype;
    const origDrawP = GR.drawPlayer;
    GR.drawPlayer = function (c, p, viewer, map, time, state) {
      const gy = RN.clamp(Math.floor(p.y), 0, ROWS - 1);
      const gx = RN.clamp(Math.floor(p.x), 0, COLS - 1);
      const tile = map.grid[gy] && map.grid[gy][gx];
      const visible = p === viewer || p.revealedTimer > 0 || (tile !== RN.TILES.BUSH && !(p.stealthTimer > 0));
      const s = track(p, time);
      if (visible && !(p.stealthTimer > 0)) {
        for (const d of s.dust) {
          const a = (time - d.t) * 2.1;
          dot(c, d.x * TILE, d.y * TILE + 13 - a * 5, 2.8 + a * 4.5, `rgba(225,210,180,${(0.38 * (1 - a)).toFixed(2)})`);
        }
      }
      origDrawP.call(this, c, p, viewer, map, time, state);
      const a = (time - s.cast) / 0.68;
      if (visible && s.cast && a >= 0 && a < 1) {
        skillFx(c, p.charId, p.x * TILE, p.y * TILE, a);
      }
    };
  }
})(window);
