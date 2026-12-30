(function (global) {
  'use strict';
  const RN = (global.RunNow = global.RunNow || {});

  // ==================== PROCEDURAL 2.5D SPRITES: RUNNER ROLES & WARDENS ====================
  function drawRitualRunnerSprite(ctx, roleDef, x, y, opts) {
    const {
      facingX = 1, facingY = 0, moving = false, animTime = 0,
      downed = false, trapped = false, hurt = false, scale = 1
    } = opts || {};

    const bob = downed ? 0 : (moving ? Math.abs(Math.sin(animTime * 14)) * 3.5 : Math.sin(animTime * 3) * 1.0);
    const stride = downed ? 0 : (moving ? Math.sin(animTime * 14) * 5 : 0);

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 14, downed ? 17 : 13.5, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    if (downed) {
      ctx.rotate(Math.PI * 0.42);
      ctx.translate(4, 2);
    } else {
      ctx.translate(0, -bob);
    }

    // Feet
    ctx.fillStyle = '#261b18';
    ctx.beginPath();
    ctx.ellipse(-4.8 + stride * 0.4, 11, 4.2, 3, 0, 0, Math.PI * 2);
    ctx.ellipse(4.8 - stride * 0.4, 11, 4.2, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Vietnamese Traditional Tunic / Cloak
    ctx.fillStyle = hurt ? '#ff5252' : roleDef.robe;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-9, -3);
    ctx.lineTo(9, -3);
    ctx.lineTo(12, 10);
    ctx.lineTo(-12, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Role Sash / Emblem
    ctx.fillStyle = roleDef.trim;
    ctx.fillRect(-3, -2, 6, 11);

    // Role Held Tool (Staff / Flashlight / Shield / Herb Satchel)
    const handX = facingX >= 0 ? 11 : -11;
    if (roleDef.id === 'phap_su') {
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(handX, -10); ctx.lineTo(handX, 11); ctx.stroke();
      ctx.fillStyle = '#ab47bc';
      ctx.beginPath(); ctx.arc(handX, -11, 3.8, 0, Math.PI * 2); ctx.fill();
    } else if (roleDef.id === 'trinh_sat') {
      ctx.fillStyle = '#cfd8dc';
      ctx.fillRect(handX - 3, 0, 7, 4);
      ctx.fillStyle = '#fff59d';
      ctx.beginPath(); ctx.arc(handX + (facingX >= 0 ? 4 : -4), 2, 2.5, 0, Math.PI * 2); ctx.fill();
    } else if (roleDef.id === 'chien_binh') {
      ctx.strokeStyle = '#ffb74d';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(handX - 2, -13); ctx.lineTo(handX + 3, 12); ctx.stroke();
    } else if (roleDef.id === 'ho_tro') {
      ctx.fillStyle = '#69f0ae';
      ctx.beginPath(); ctx.roundRect(handX - 4, 0, 8, 8, 2); ctx.fill();
      ctx.fillStyle = '#14532d';
      ctx.fillRect(handX - 1, 1.5, 2, 5);
      ctx.fillRect(handX - 2.5, 3, 5, 2);
    }

    // Head
    ctx.fillStyle = roleDef.skin;
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -10, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Headgear per role
    if (roleDef.id === 'phap_su') {
      // Khăn đóng Pháp Sư
      ctx.fillStyle = '#4a148c';
      ctx.beginPath(); ctx.roundRect(-12, -22, 24, 10, 4); ctx.fill();
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath(); ctx.arc(0, -17, 3.2, 0, Math.PI * 2); ctx.fill();
    } else if (roleDef.id === 'trinh_sat') {
      // Hood / Cap with band
      ctx.fillStyle = '#1b4965';
      ctx.beginPath(); ctx.arc(0, -13, 11.8, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4fc3f7';
      ctx.fillRect(-11, -15, 22, 3);
    } else if (roleDef.id === 'chien_binh') {
      // Khăn rằn buộc trán
      ctx.fillStyle = roleDef.hair;
      ctx.beginPath(); ctx.arc(0, -13, 11.8, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ef5350';
      ctx.fillRect(-11.5, -16, 23, 3.5);
    } else {
      // Búi tóc & trâm lá thảo dược
      ctx.fillStyle = roleDef.hair;
      ctx.beginPath(); ctx.arc(0, -13, 11.6, Math.PI, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -23, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#69f0ae';
      ctx.beginPath(); ctx.ellipse(5, -23, 4, 2, -0.4, 0, Math.PI * 2); ctx.fill();
    }

    // Eyes
    const lx = RN.clamp(facingX * 2.2, -2.4, 2.4);
    const ly = RN.clamp(facingY * 1.4, -1.4, 1.4);
    if (downed) {
      ctx.strokeStyle = '#222'; ctx.lineWidth = 1.6;
      [-4, 4].forEach(ex => {
        ctx.beginPath();
        ctx.moveTo(ex - 2, -11); ctx.lineTo(ex + 2, -8);
        ctx.moveTo(ex + 2, -11); ctx.lineTo(ex - 2, -8);
        ctx.stroke();
      });
    } else {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-4 + lx * 0.5, -10 + ly * 0.4, 2.7, 0, Math.PI * 2);
      ctx.arc(4 + lx * 0.5, -10 + ly * 0.4, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.arc(-4 + lx * 0.85, -10 + ly * 0.6, 1.5, 0, Math.PI * 2);
      ctx.arc(4 + lx * 0.85, -10 + ly * 0.6, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Trapped ghostly ropes
    if (trapped) {
      ctx.strokeStyle = '#ff7043';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 2, 15, 7, 0.25, 0, Math.PI * 2);
      ctx.ellipse(0, 5, 14, 6, -0.25, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawWardenSprite(ctx, wDef, x, y, opts) {
    const {
      facingX = 0, facingY = 1, animTime = 0,
      stunned = false, banished = false, ghostDash = false, attackAnim = 0, scale = 1
    } = opts || {};

    const hover = Math.sin(animTime * 4.5) * 3.8;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale * 1.16, scale * 1.16);
    if (ghostDash) ctx.globalAlpha *= 0.55;
    if (banished) ctx.globalAlpha *= 0.35;

    // Dark eerie shadow + terror aura
    const aura = ctx.createRadialGradient(0, 6, 3, 0, 6, 26);
    aura.addColorStop(0, wDef.glow + '55');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(0, 6, 26, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath(); ctx.ellipse(0, 15, 16, 6.5, 0, 0, Math.PI * 2); ctx.fill();

    ctx.translate(0, -hover - 2);

    if (wDef.id === 'co_hon') {
      // Cô Hồn Áo Trắng: flowing white spectral gown + long black hair + glowing red eyes
      ctx.fillStyle = '#e0f2f1';
      ctx.strokeStyle = 'rgba(128, 222, 234, 0.7)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-10, -6);
      ctx.lineTo(10, -6);
      ctx.lineTo(15 + Math.sin(animTime * 6) * 2, 13);
      ctx.lineTo(5, 10);
      ctx.lineTo(0, 15);
      ctx.lineTo(-5, 10);
      ctx.lineTo(-15 + Math.cos(animTime * 6) * 2, 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Long dark hair behind head
      ctx.fillStyle = '#14131c';
      ctx.beginPath();
      ctx.ellipse(0, -8, 14, 15, 0, 0, Math.PI * 2);
      ctx.fill();

      // Pale face
      ctx.fillStyle = '#e8f5f5';
      ctx.beginPath(); ctx.arc(0, -11, 10.5, 0, Math.PI * 2); ctx.fill();

      // Hanging bangs over forehead
      ctx.fillStyle = '#14131c';
      ctx.beginPath();
      ctx.arc(0, -14, 11, Math.PI * 1.05, Math.PI * 1.95);
      ctx.lineTo(9, -8); ctx.lineTo(4, -13); ctx.lineTo(0, -7); ctx.lineTo(-4, -13); ctx.lineTo(-9, -8);
      ctx.closePath();
      ctx.fill();
    } else if (wDef.id === 'ong_ke') {
      // Ông Kẹ Gác Đền: broad dark tunic, carved wooden demon mask, spiked club
      ctx.fillStyle = '#3e2723';
      ctx.strokeStyle = '#ff7043';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-14, -4, 28, 17, 6);
      ctx.fill(); ctx.stroke();

      // Wooden club
      const swing = attackAnim > 0 ? Math.sin(attackAnim * 18) * 0.9 : 0;
      ctx.save();
      ctx.translate(facingX >= 0 ? 14 : -14, 2);
      ctx.rotate(swing);
      ctx.fillStyle = '#5d4037';
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.roundRect(-3, -18, 6, 22, 3); ctx.fill(); ctx.stroke();
      ctx.restore();

      // Demon Wooden Mask Head + Horns
      ctx.fillStyle = '#8d3221';
      ctx.strokeStyle = '#261410';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, -11, 12.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Horns
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.moveTo(-9, -19); ctx.lineTo(-14, -29); ctx.lineTo(-4, -21);
      ctx.moveTo(9, -19); ctx.lineTo(14, -29); ctx.lineTo(4, -21);
      ctx.fill();
    } else {
      // Ma Trơi Huyết Đèn: dark hooded wraith + floating ghostly green-red lantern
      ctx.fillStyle = '#151c30';
      ctx.strokeStyle = '#69f0ae';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-11, -8); ctx.lineTo(11, -8);
      ctx.lineTo(16, 13); ctx.lineTo(0, 9); ctx.lineTo(-16, 13);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Pointed Spirit Hood
      ctx.fillStyle = '#1a233a';
      ctx.beginPath();
      ctx.moveTo(-12, -8); ctx.lineTo(0, -27); ctx.lineTo(12, -8);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Dark face void
      ctx.fillStyle = '#090b12';
      ctx.beginPath(); ctx.arc(0, -11, 8.8, 0, Math.PI * 2); ctx.fill();

      // Floating Blood-Green Spirit Lantern beside wraith
      const lx = (facingX >= 0 ? 15 : -15);
      const ly = -2 + Math.sin(animTime * 8) * 3;
      const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, 13);
      lg.addColorStop(0, '#b2ff59');
      lg.addColorStop(0.5, 'rgba(118, 255, 3, 0.45)');
      lg.addColorStop(1, 'rgba(118, 255, 3, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(lx, ly, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#76ff03';
      ctx.beginPath(); ctx.arc(lx, ly, 4.5, 0, Math.PI * 2); ctx.fill();
    }

    // Glowing Eerie Eyes
    const exOff = RN.clamp(facingX * 2, -2, 2);
    ctx.fillStyle = stunned ? '#ffeb3b' : (wDef.id === 'ma_troi' ? '#76ff03' : '#ff1744');
    ctx.beginPath();
    ctx.arc(-4 + exOff, -11, 2.6, 0, Math.PI * 2);
    ctx.arc(4 + exOff, -11, 2.6, 0, Math.PI * 2);
    ctx.fill();

    // Attack claw slash arc
    if (attackAnim > 0) {
      const ang = Math.atan2(facingY, facingX);
      ctx.strokeStyle = '#ff5252';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -2, 24, ang - 0.9, ang + 0.9);
      ctx.stroke();
    }

    // Stunned talisman spinning stars
    if (stunned || banished) {
      for (let i = 0; i < 3; i++) {
        const a = animTime * 7 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = '#ffeb3b';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 14, -26 + Math.sin(a) * 4, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  function renderRitualPortrait(canvas, kind, id, time = 0) {
    const ctx = canvas.getContext('2d');
    const D = RN.RitualData;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const cx = canvas.width / 2, cy = canvas.height / 2 + 8;

    const def = kind === 'warden' ? (D.WARDEN_BY_ID[id] || D.WARDENS[0]) : (D.ROLE_BY_ID[id] || D.RUNNER_ROLES[0]);
    const g = ctx.createRadialGradient(cx, cy - 6, 4, cx, cy - 6, canvas.width * 0.48);
    g.addColorStop(0, (kind === 'warden' ? def.glow : def.color) + '66');
    g.addColorStop(1, '#12101c');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy - 6, canvas.width * 0.46, 0, Math.PI * 2); ctx.fill();

    if (kind === 'warden') {
      drawWardenSprite(ctx, def, cx, cy + 4, {
        facingX: Math.sin(time * 1.4) * 0.7,
        facingY: 0.25,
        animTime: time * 0.9,
        scale: canvas.width / 60
      });
    } else {
      drawRitualRunnerSprite(ctx, def, cx, cy + 4, {
        facingX: Math.sin(time * 1.4) * 0.7,
        facingY: 0.25,
        moving: true,
        animTime: time * 0.7,
        scale: canvas.width / 54
      });
    }
  }

  // ==================== MAIN 2.5D FOG-OF-WAR RENDERER ====================
  class RitualRenderer {
    constructor() {
      this.baseCanvas = document.createElement('canvas');
      this.baseCtx = this.baseCanvas.getContext('2d');
      this.cachedKey = '';

      this.fogCanvas = document.createElement('canvas');
      this.fogCtx = this.fogCanvas.getContext('2d');
    }

    bakeBase(map) {
      const C = RN.RitualData.CFG;
      const T = RN.RitualData.TILES;
      const key = `${map.mapIdx}_${map.seed}`;
      if (this.cachedKey === key) return;
      this.cachedKey = key;

      const W = map.cols * C.TILE;
      const H = map.rows * C.TILE;
      this.baseCanvas.width = W;
      this.baseCanvas.height = H;
      const ctx = this.baseCtx;
      const th = map.theme;
      const TILE = C.TILE;

      // 1. Floor Tiles
      for (let y = 0; y < map.rows; y++) {
        for (let x = 0; x < map.cols; x++) {
          const v = map.grid[y][x];
          const px = x * TILE, py = y * TILE;
          const checker = (x + y) % 2 === 0;
          if (v === T.WOOD) {
            ctx.fillStyle = checker ? th.woodA : th.woodB;
            ctx.fillRect(px, py, TILE, TILE);
            ctx.strokeStyle = 'rgba(0,0,0,0.25)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(px, py + TILE * 0.33); ctx.lineTo(px + TILE, py + TILE * 0.33);
            ctx.moveTo(px, py + TILE * 0.66); ctx.lineTo(px + TILE, py + TILE * 0.66);
            ctx.stroke();
          } else if (v === T.COURTYARD) {
            ctx.fillStyle = checker ? th.yardA : th.yardB;
            ctx.fillRect(px, py, TILE, TILE);
            ctx.strokeStyle = 'rgba(0,0,0,0.22)';
            ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
          } else {
            ctx.fillStyle = checker ? th.floorA : th.floorB;
            ctx.fillRect(px, py, TILE, TILE);
          }

          if (v === T.MUD) {
            ctx.fillStyle = th.mudColor;
            ctx.beginPath();
            ctx.ellipse(px + TILE / 2, py + TILE / 2, TILE * 0.44, TILE * 0.34, 0.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(120, 175, 190, 0.14)';
            ctx.beginPath();
            ctx.ellipse(px + TILE * 0.42, py + TILE * 0.42, TILE * 0.18, TILE * 0.11, -0.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // 2. 2.5D Extruded Walls
      const wallDepth = 13;
      for (let y = 0; y < map.rows; y++) {
        for (let x = 0; x < map.cols; x++) {
          if (map.grid[y][x] !== T.WALL) continue;
          const px = x * TILE, py = y * TILE;
          const hasWallBelow = y + 1 < map.rows && map.grid[y + 1][x] === T.WALL;

          // Drop shadow
          if (!hasWallBelow) {
            ctx.fillStyle = 'rgba(0,0,0,0.34)';
            ctx.fillRect(px + 2, py + TILE, TILE, 8);
          }

          // Front face
          ctx.fillStyle = th.wallFront;
          ctx.fillRect(px, py + TILE - wallDepth, TILE, wallDepth);

          // Top roof face
          ctx.fillStyle = th.wallTop;
          ctx.fillRect(px, py - 4, TILE, TILE - wallDepth + 5);

          // Subtle Vietnamese tiled roof rib accent
          ctx.fillStyle = th.wallTrim;
          ctx.fillRect(px, py + TILE - wallDepth - 2, TILE, 2.5);
          ctx.fillStyle = 'rgba(255,255,255,0.08)';
          ctx.fillRect(px + 3, py - 2, TILE - 6, 4);
        }
      }
    }

    render(ctx, engine, time, dt) {
      const st = engine.state;
      if (!st) return;
      const D = RN.RitualData;
      const C = D.CFG;
      const T = D.TILES;
      const TILE = C.TILE;
      const VW = C.VIEW_W, VH = C.VIEW_H;

      this.bakeBase(st.map);

      const viewer = st.players[st.spectateSlot] || st.players[st.mySlot] || st.players[0];
      const self = st.players[st.mySlot] || st.players[0];

      ctx.save();
      ctx.fillStyle = '#07080f';
      ctx.fillRect(0, 0, VW, VH);

      // Camera transform + screen shake
      const shakeX = st.shake > 0.2 ? (Math.random() - 0.5) * st.shake : 0;
      const shakeY = st.shake > 0.2 ? (Math.random() - 0.5) * st.shake : 0;
      const viewLeft = st.camX - VW / 2;
      const viewTop = st.camY - VH / 2;

      ctx.save();
      ctx.translate(-viewLeft + shakeX, -viewTop + shakeY);

      // 1. Baked 2.5D Base Floor & Walls
      ctx.drawImage(this.baseCanvas, 0, 0);

      // 2. Exit Gates (top & bottom)
      for (const g of st.map.gates) {
        const gx = g.gx * TILE, gy = g.gy * TILE;
        const w = TILE * 2, h = TILE;
        ctx.save();
        if (g.open) {
          const glow = ctx.createRadialGradient(g.x * TILE, g.y * TILE, 6, g.x * TILE, g.y * TILE, 72);
          glow.addColorStop(0, 'rgba(105, 240, 174, 0.85)');
          glow.addColorStop(1, 'rgba(105, 240, 174, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath(); ctx.arc(g.x * TILE, g.y * TILE, 72, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#1b5e20';
          ctx.strokeStyle = '#69f0ae';
          ctx.lineWidth = 3;
          ctx.fillRect(gx + 2, gy + 2, w - 4, h - 4);
          ctx.strokeRect(gx + 2, gy + 2, w - 4, h - 4);
        } else {
          ctx.fillStyle = st.endgame ? '#4e342e' : '#261b18';
          ctx.strokeStyle = st.endgame ? '#ffd54f' : '#795548';
          ctx.lineWidth = 2.5;
          ctx.fillRect(gx + 2, gy + 2, w - 4, h - 4);
          ctx.strokeRect(gx + 2, gy + 2, w - 4, h - 4);
          // Iron bars
          ctx.strokeStyle = st.endgame ? '#ffca28' : '#5d4037';
          for (let i = 1; i <= 5; i++) {
            ctx.beginPath();
            ctx.moveTo(gx + (w * i) / 6, gy + 3);
            ctx.lineTo(gx + (w * i) / 6, gy + h - 3);
            ctx.stroke();
          }
        }
        ctx.fillStyle = g.open ? '#a7ffeb' : (st.endgame ? '#ffd54f' : '#9e9e9e');
        ctx.font = '800 12px "Baloo 2", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(g.open ? '🚪 THOÁT HIỂM!' : (st.endgame ? `🔒 CỔNG (${Math.round(g.progress * 100)}%)` : '🔒 KHÓA'), gx + w / 2, gy + h / 2 + 4);
        ctx.restore();
      }

      // 3. Pháp Sư Ward Circles
      for (const wd of st.wards) {
        const wx = wd.x * TILE, wy = wd.y * TILE, rad = wd.radius * TILE;
        ctx.save();
        ctx.strokeStyle = '#ce93d8';
        ctx.fillStyle = 'rgba(171, 71, 188, 0.16)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 5]);
        ctx.beginPath(); ctx.arc(wx, wy, rad, time * 1.2, time * 1.2 + Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // 4. Ông Kẹ Spirit Traps
      for (const tr of st.traps) {
        const tx = tr.x * TILE, ty = tr.y * TILE;
        const distV = Math.hypot(tr.x - viewer.x, tr.y - viewer.y);
        if (!viewer.isWarden && distV > 3.2) continue; // Hidden to far runners!
        ctx.save();
        ctx.globalAlpha = viewer.isWarden ? 0.92 : RN.clamp(1 - (distV - 1.5) / 1.8, 0.15, 0.75);
        ctx.strokeStyle = '#ff7043';
        ctx.fillStyle = 'rgba(255, 112, 67, 0.22)';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(tx, ty, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.font = '18px "Segoe UI Emoji", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('🕸️', tx, ty);
        ctx.restore();
      }

      // 5. Chests (Rương Cổ)
      for (const ch of st.map.chests) {
        const cx = ch.x * TILE, cy = ch.y * TILE;
        ctx.save();
        if (!ch.opened) {
          const glow = 0.25 + Math.sin(time * 4 + ch.id) * 0.12;
          ctx.fillStyle = `rgba(255, 213, 79, ${glow.toFixed(2)})`;
          ctx.beginPath(); ctx.arc(cx, cy, 22, 0, Math.PI * 2); ctx.fill();
        }
        // Wooden chest box
        ctx.fillStyle = ch.opened ? '#3e2723' : '#795548';
        ctx.strokeStyle = ch.opened ? '#5d4037' : '#ffd54f';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(cx - 15, cy - 11, 30, 22, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = ch.opened ? '#1c120f' : '#ffca28';
        ctx.fillRect(cx - 4, cy - 3, 8, 6);
        if (!ch.opened && ch.progress > 0) {
          ctx.fillStyle = 'rgba(0,0,0,0.65)';
          ctx.fillRect(cx - 18, cy - 22, 36, 5);
          ctx.fillStyle = '#ffd54f';
          ctx.fillRect(cx - 18, cy - 22, 36 * ch.progress, 5);
        }
        ctx.restore();
      }

      // 6. Ritual Altars (3 Tế Đàn Nghi Thức)
      for (const al of st.map.altars) {
        const ax = al.x * TILE, ay = al.y * TILE;
        ctx.save();
        const auraR = al.done ? 46 : (34 + Math.sin(time * 5 + al.id) * 5);
        const ag = ctx.createRadialGradient(ax, ay, 4, ax, ay, auraR);
        ag.addColorStop(0, al.done ? 'rgba(105, 240, 174, 0.55)' : (al.beingWorked ? 'rgba(255, 213, 79, 0.55)' : 'rgba(79, 195, 247, 0.35)'));
        ag.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = ag;
        ctx.beginPath(); ctx.arc(ax, ay, auraR, 0, Math.PI * 2); ctx.fill();

        // Stone Ritual Pedestal
        ctx.fillStyle = '#372b38';
        ctx.strokeStyle = al.done ? '#69f0ae' : (al.beingWorked ? '#ffd54f' : '#4fc3f7');
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(ax, ay, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        // Circular progress arc
        if (al.progress > 0 && !al.done) {
          ctx.strokeStyle = '#ffd54f';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.arc(ax, ay, 25, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * al.progress);
          ctx.stroke();
        }

        ctx.font = '20px "Segoe UI Emoji", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(al.done ? '☯️' : '🕯️', ax, ay);

        ctx.font = '800 11px "Baloo 2", sans-serif';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        const lbl = al.done ? `✓ ${al.name}` : `${al.name} ${Math.round(al.progress * 100)}%`;
        ctx.strokeText(lbl, ax, ay + 34);
        ctx.fillStyle = al.done ? '#69f0ae' : '#e0f7fa';
        ctx.fillText(lbl, ax, ay + 34);
        ctx.restore();
      }

      // 7. Shockwave Rings
      for (const r of st.rings) {
        const prog = 1 - r.life / r.maxLife;
        const curR = RN.lerp(r.r0, r.r1, prog) * TILE;
        ctx.save();
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = (1 - prog) * 0.85;
        ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(r.x * TILE, r.y * TILE, curR, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      // 8. Players (sorted by Y for true 2.5D overlap)
      const sorted = st.players.slice().sort((a, b) => a.y - b.y);
      for (const p of sorted) {
        if (p.status === 'escaped' || p.status === 'dead') continue;
        this.drawRitualPlayer(ctx, p, viewer, st, time);
      }

      // 9. Hiding Bushes / Dark Alcoves OVER players!
      const th = st.map.theme;
      for (let y = 1; y < st.map.rows - 1; y++) {
        for (let x = 1; x < st.map.cols - 1; x++) {
          if (st.map.grid[y][x] !== T.BUSH) continue;
          const bx = (x + 0.5) * TILE, by = (y + 0.5) * TILE;
          const viewerInside = Math.floor(viewer.x) === x && Math.floor(viewer.y) === y;
          ctx.save();
          ctx.globalAlpha = viewerInside ? 0.52 : 0.94;
          const sway = Math.sin(time * 2.2 + x + y) * 1.5;
          ctx.fillStyle = th.bushColor;
          ctx.beginPath();
          ctx.arc(bx - 10 + sway, by + 2, 13, 0, Math.PI * 2);
          ctx.arc(bx + 10 - sway, by + 2, 13, 0, Math.PI * 2);
          ctx.arc(bx, by - 7 + sway * 0.5, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = th.bushHi;
          ctx.beginPath();
          ctx.arc(bx - 4, by - 10, 7, 0, Math.PI * 2);
          ctx.arc(bx + 6, by - 4, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 10. Projectiles (Bùa, Pháo, Cầu lửa Ma Trơi)
      for (const pr of st.projectiles) {
        const px = pr.x * TILE, py = pr.y * TILE;
        ctx.save();
        const g = ctx.createRadialGradient(px, py, 2, px, py, 18);
        g.addColorStop(0, pr.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(px, py, 18, 0, Math.PI * 2); ctx.fill();
        ctx.font = '18px "Segoe UI Emoji", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(pr.kind === 'talisman' ? '🧿' : (pr.kind === 'firecracker' ? '🧨' : '🔥'), px, py);
        ctx.restore();
      }

      // 11. Particles
      for (const pt of st.particles) {
        ctx.save();
        ctx.globalAlpha = RN.clamp(pt.life / pt.maxLife, 0, 1);
        ctx.fillStyle = pt.color;
        ctx.beginPath(); ctx.arc(pt.x * TILE, pt.y * TILE, pt.size, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // 12. Flickering Lantern Lights (world space)
      for (const ln of st.map.lanterns) {
        const lx = ln.x * TILE, ly = ln.y * TILE;
        const flick = 0.85 + Math.sin(time * 7 + ln.phase) * 0.15;
        const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, 42 * flick);
        g.addColorStop(0, 'rgba(255, 167, 64, 0.55)');
        g.addColorStop(1, 'rgba(255, 120, 40, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(lx, ly, 42 * flick, 0, Math.PI * 2); ctx.fill();
      }

      ctx.restore(); // End world-space transform

      // 13. FOG OF WAR + FLASHLIGHT CONE (Screen-space offscreen composite!)
      this.drawFogOfWar(ctx, st, viewer, viewLeft, viewTop, time);

      // 14. THROUGH-FOG X-RAY INDICATORS (SOS, Noise Pings, Revealed Auras, Sense Mode, Callouts!)
      ctx.save();
      ctx.translate(-viewLeft + shakeX, -viewTop + shakeY);

      // Noise Pings (visible through fog!)
      for (const np of st.noisePings) {
        const prog = 1 - np.life / np.maxLife;
        const nx = np.x * TILE, ny = np.y * TILE;
        ctx.save();
        ctx.globalAlpha = RN.clamp(1 - prog, 0, 1);
        ctx.strokeStyle = np.color;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(nx, ny, 14 + prog * 48, 0, Math.PI * 2); ctx.stroke();
        ctx.font = '800 12px "Baloo 2", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = np.color;
        ctx.fillText(np.label, nx, ny - 18 - prog * 12);
        ctx.restore();
      }

      // Through-fog Player Auras (Captured / Downed SOS for allies, Revealed/Hunt Aura!)
      for (const p of st.players) {
        if (p === viewer || p.status === 'escaped' || p.status === 'dead') continue;
        const isCaptured = !viewer.isWarden && !p.isWarden && p.status === 'captured';
        const showDowned = !viewer.isWarden && !p.isWarden && p.status === 'downed';
        const showRevealed = p.revealedTimer > 0 && (p.isWarden !== viewer.isWarden);
        if (isCaptured || showDowned || showRevealed) {
          const px = p.x * TILE, py = p.y * TILE;
          const pulse = 20 + Math.sin(time * 10) * 4;
          ctx.save();
          ctx.strokeStyle = isCaptured ? '#ff9100' : (showDowned ? '#ff5252' : '#ffd54f');
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 4]);
          ctx.beginPath(); ctx.arc(px, py - 4, pulse, 0, Math.PI * 2); ctx.stroke();
          ctx.font = '800 12.5px "Baloo 2", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = isCaptured ? '#ffd180' : (showDowned ? '#ff8a80' : '#ffd54f');
          const txt = isCaptured
            ? `⛓️ GIẢI CỨU ${p.name} (${Math.ceil(p.captureTimer)}s)!`
            : (showDowned ? `🆘 CỨU ${p.name} (${Math.ceil(p.bleedTimer)}s)` : `👁️ ${p.name}`);
          ctx.fillText(txt, px, py - 30);
          ctx.restore();
        }
      }

      // Trinh Sát Sense: highlight unopened chests & unfinished altars through darkness!
      if (!viewer.isWarden && viewer.senseTimer > 0) {
        for (const ch of st.map.chests) {
          if (ch.opened) continue;
          ctx.save();
          ctx.strokeStyle = ch.loot && ch.loot.kind === 'relic' ? '#ffd54f' : '#80deea';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(ch.x * TILE, ch.y * TILE, 18 + Math.sin(time * 8) * 3, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
      }

      // Floating Comic/Horror Callouts
      for (const c of st.callouts) {
        const prog = 1 - c.life / c.maxLife;
        const alpha = prog < 0.7 ? 1 : (1 - prog) / 0.3;
        ctx.save();
        ctx.globalAlpha = RN.clamp(alpha, 0, 1);
        ctx.font = '800 14.5px "Baloo 2", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(10, 8, 16, 0.9)';
        const cy = c.y * TILE - prog * 34;
        ctx.strokeText(c.text, c.x * TILE, cy);
        ctx.fillStyle = c.color || '#ffd54f';
        ctx.fillText(c.text, c.x * TILE, cy);
        ctx.restore();
      }
      ctx.restore();

      // 15. Off-screen Edge Pointers for important Objectives (Altars / Gates / SOS Downed Ally)
      this.drawObjectiveArrows(ctx, st, viewer, viewLeft, viewTop, time);

      // 16. Heartbeat Terror Red Vignette
      if (st.tension > 0.05 && (st.phase === 'ritual' || st.phase === 'endgame')) {
        const beat = 0.65 + Math.sin(time * (7 + st.tension * 11)) * 0.35;
        const alpha = st.tension * 0.48 * beat;
        const grad = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.32, VW / 2, VH / 2, VW * 0.58);
        grad.addColorStop(0, 'rgba(200,0,0,0)');
        grad.addColorStop(1, `rgba(190, 0, 20, ${alpha.toFixed(3)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, VW, VH);
      }

      // 17. Tactical Explored Minimap (Top-Right)
      this.drawMinimap(ctx, engine, viewer, time);

      // 18. Bottom Action & Inventory HUD Bar (In-Canvas)
      this.drawBottomActionBar(ctx, engine, st, self, viewer);

      // 18.5 Home Sweet Home-style 3-Ring Green Zone Skill Check Overlay!
      if (engine.skillCheck && (engine.skillCheck.active || engine.skillCheck.resultTimer > 0)) {
        this.drawSkillCheckUI(ctx, engine, st, time);
      }

      // 19. Role Reveal Overlay (First 3.4s of match!)
      if (st.phase === 'reveal') {
        this.drawRoleRevealOverlay(ctx, st, self);
      }

      ctx.restore();
    }

    drawRitualPlayer(ctx, p, viewer, st, time) {
      const D = RN.RitualData;
      const C = D.CFG;
      const TILE = C.TILE;
      const px = p.x * TILE, py = p.y * TILE;
      const isSelf = p === viewer;
      const dist = Math.hypot(p.x - viewer.x, p.y - viewer.y);
      const gx = RN.clamp(Math.floor(p.x), 0, C.COLS - 1);
      const gy = RN.clamp(Math.floor(p.y), 0, C.ROWS - 1);
      const inBush = st.map.grid[gy] && st.map.grid[gy][gx] === D.TILES.BUSH;

      // Bush stealth against opposing side
      let alpha = 1;
      if (inBush && !isSelf && p.isWarden !== viewer.isWarden && p.revealedTimer <= 0) {
        if (dist > C.BUSH_HIDE_DIST) alpha = 0.06;
        else alpha = RN.lerp(0.95, 0.06, RN.clamp((dist - 1.1) / (C.BUSH_HIDE_DIST - 1.1), 0, 1));
      }

      ctx.save();
      ctx.globalAlpha = alpha;

      // Motion afterimages
      if (p.trail && p.trail.length) {
        for (let i = 0; i < p.trail.length; i++) {
          ctx.save();
          ctx.globalAlpha = alpha * ((i + 1) / (p.trail.length + 1)) * 0.25;
          ctx.fillStyle = p.isWarden ? '#ff5252' : '#4fc3f7';
          ctx.beginPath(); ctx.arc(p.trail[i].x * TILE, p.trail[i].y * TILE - 4, 11, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }

      if (p.isWarden) {
        const wDef = D.WARDEN_BY_ID[p.wardenId] || D.WARDENS[0];
        drawWardenSprite(ctx, wDef, px, py, {
          facingX: p.facingX,
          facingY: p.facingY,
          animTime: time,
          stunned: p.stunTimer > 0,
          banished: p.banishedTimer > 0,
          ghostDash: p.ghostDashTimer > 0,
          attackAnim: p.attackAnim
        });
      } else {
        const rDef = D.ROLE_BY_ID[p.roleId] || D.RUNNER_ROLES[0];
        // Spirit Seal Circle under Captured Runner (1st capture!)
        if (p.status === 'captured') {
          ctx.save();
          const sealR = 25 + Math.sin(time * 6) * 2.5;
          ctx.fillStyle = 'rgba(213, 0, 0, 0.22)';
          ctx.strokeStyle = '#ff5252';
          ctx.lineWidth = 2.6;
          ctx.setLineDash([6, 4]);
          ctx.beginPath(); ctx.arc(px, py + 4, sealR, time * 1.4, time * 1.4 + Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
        drawRitualRunnerSprite(ctx, rDef, px, py, {
          facingX: p.facingX,
          facingY: p.facingY,
          moving: p.moving,
          animTime: p.animTime,
          downed: p.status === 'downed',
          trapped: p.trappedTimer > 0 || p.status === 'captured',
          hurt: p.hurtFlash > 0
        });
        if (p.status === 'captured') {
          ctx.font = '18px "Segoe UI Emoji", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('⛓️', px, py - 28 + Math.sin(time * 7) * 2);
        }
      }

      // HP Bar & Nameplate (only when not hidden in bush)
      if (alpha > 0.2) {
        const bw = 38, bh = 5;
        const barY = py + 20;
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.beginPath(); ctx.roundRect(px - bw / 2, barY, bw, bh, 2.5); ctx.fill();
        const hpPct = p.status === 'captured'
          ? RN.clamp(p.captureTimer / C.CAPTURE_SURVIVE_TIME, 0, 1)
          : (p.status === 'downed'
            ? RN.clamp(p.bleedTimer / C.BLEEDOUT_TIME, 0, 1)
            : RN.clamp(p.hp / p.maxHp, 0, 1));
        ctx.fillStyle = p.isWarden ? '#ff5252' : (p.status === 'captured' ? '#ff6d00' : (p.status === 'downed' ? '#ff9100' : (hpPct > 0.45 ? '#69f0ae' : '#ff5252')));
        ctx.beginPath(); ctx.roundRect(px - bw / 2, barY, bw * hpPct, bh, 2.5); ctx.fill();

        // Carried Relic badge above head
        if (!p.isWarden && p.relic && p.status !== 'captured') {
          const rObj = D.RELICS.find(r => r.id === p.relic);
          if (rObj) {
            ctx.font = '15px "Segoe UI Emoji", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(rObj.icon, px, py - 30 + Math.sin(time * 6) * 2);
          }
        }

        // Name & Role (show 1/2 warning strike if already captured once!)
        ctx.font = '700 11px "Baloo 2", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.9)';
        const strike = (!p.isWarden && p.captureCount >= 1) ? ' ⚠️1/2' : '';
        const lbl = p.isWarden ? `👻 ${p.name}` : `${p.name}${strike}`;
        ctx.strokeText(lbl, px, barY + 15);
        ctx.fillStyle = p.isWarden ? '#ff8a80' : (p.captureCount >= 1 ? '#ffab40' : (isSelf ? '#ffd54f' : '#ffffff'));
        ctx.fillText(lbl, px, barY + 15);
      }

      // Emote bubble
      if (p.emote && p.emoteTimer > 0 && alpha > 0.2) {
        ctx.save();
        ctx.font = '800 12px "Baloo 2", sans-serif';
        const txt = `${p.emote.icon} ${p.emote.text}`;
        const tw = ctx.measureText(txt).width + 14;
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = '#1b1d29';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(px - tw / 2, py - 52, tw, 22, 10); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1b1d29';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(txt, px, py - 41);
        ctx.restore();
      }

      ctx.restore();
    }



    drawFogOfWar(ctx, st, viewer, viewLeft, viewTop, time) {
      const D = RN.RitualData;
      const C = D.CFG;
      const VW = C.VIEW_W, VH = C.VIEW_H;
      const TILE = C.TILE;

      if (this.fogCanvas.width !== VW || this.fogCanvas.height !== VH) {
        this.fogCanvas.width = VW;
        this.fogCanvas.height = VH;
      }
      const fctx = this.fogCtx;

      // Fill entire viewport with haunted Vietnamese night darkness
      fctx.globalCompositeOperation = 'source-over';
      fctx.clearRect(0, 0, VW, VH);
      const blackout = !viewer.isWarden && st.blackoutTimer > 0;
      fctx.fillStyle = blackout ? 'rgba(4, 4, 10, 0.96)' : st.map.theme.fogColor;
      fctx.fillRect(0, 0, VW, VH);

      // Cut soft visibility holes using destination-out
      fctx.globalCompositeOperation = 'destination-out';

      const vx = viewer.x * TILE - viewLeft;
      const vy = viewer.y * TILE - viewTop;

      const roleDef = D.ROLE_BY_ID[viewer.roleId] || D.RUNNER_ROLES[0];
      let baseVis = viewer.isWarden ? C.VISION_WARDEN : (C.VISION_RUNNER + roleDef.visionBonus);
      if (blackout) baseVis *= 0.48;
      if (viewer.status === 'downed') baseVis *= 0.62;
      const visPx = baseVis * TILE;

      // Personal radial aura
      const aura = fctx.createRadialGradient(vx, vy, visPx * 0.22, vx, vy, visPx);
      aura.addColorStop(0, 'rgba(0,0,0,1)');
      aura.addColorStop(0.68, 'rgba(0,0,0,0.78)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      fctx.fillStyle = aura;
      fctx.beginPath(); fctx.arc(vx, vy, visPx, 0, Math.PI * 2); fctx.fill();

      // Directional Flashlight / Spirit Vision Cone
      if (!blackout) {
        const ang = Math.atan2(viewer.facingY, viewer.facingX);
        const range = (viewer.isWarden ? C.FLASHLIGHT_RANGE * 0.95 : (C.FLASHLIGHT_RANGE + roleDef.visionBonus * 1.1)) * TILE;
        const half = C.FLASHLIGHT_HALF_ANGLE;
        const cg = fctx.createRadialGradient(vx, vy, 12, vx, vy, range);
        cg.addColorStop(0, 'rgba(0,0,0,0.98)');
        cg.addColorStop(0.7, 'rgba(0,0,0,0.68)');
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        fctx.fillStyle = cg;
        fctx.beginPath();
        fctx.moveTo(vx, vy);
        fctx.arc(vx, vy, range, ang - half, ang + half);
        fctx.closePath();
        fctx.fill();
      }

      // Soft dim ambient glow around Ritual Altars & Open Gates so they look mysterious in the fog
      for (const al of st.map.altars) {
        const ax = al.x * TILE - viewLeft, ay = al.y * TILE - viewTop;
        const r = al.done ? 95 : 68;
        const ag = fctx.createRadialGradient(ax, ay, 4, ax, ay, r);
        ag.addColorStop(0, 'rgba(0,0,0,0.65)');
        ag.addColorStop(1, 'rgba(0,0,0,0)');
        fctx.fillStyle = ag;
        fctx.beginPath(); fctx.arc(ax, ay, r, 0, Math.PI * 2); fctx.fill();
      }
      if (st.endgame) {
        for (const g of st.map.gates) {
          const gx = g.x * TILE - viewLeft, gy = g.y * TILE - viewTop;
          const gg = fctx.createRadialGradient(gx, gy, 8, gx, gy, 115);
          gg.addColorStop(0, 'rgba(0,0,0,0.85)');
          gg.addColorStop(1, 'rgba(0,0,0,0)');
          fctx.fillStyle = gg;
          fctx.beginPath(); fctx.arc(gx, gy, 115, 0, Math.PI * 2); fctx.fill();
        }
      }

      // Flickering oil lanterns punch tiny warm holes
      for (const ln of st.map.lanterns) {
        const lx = ln.x * TILE - viewLeft, ly = ln.y * TILE - viewTop;
        if (lx < -80 || ly < -80 || lx > VW + 80 || ly > VH + 80) continue;
        const r = 46 + Math.sin(time * 6 + ln.phase) * 5;
        const lg = fctx.createRadialGradient(lx, ly, 2, lx, ly, r);
        lg.addColorStop(0, 'rgba(0,0,0,0.52)');
        lg.addColorStop(1, 'rgba(0,0,0,0)');
        fctx.fillStyle = lg;
        fctx.beginPath(); fctx.arc(lx, ly, r, 0, Math.PI * 2); fctx.fill();
      }

      fctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(this.fogCanvas, 0, 0);
    }

    drawObjectiveArrows(ctx, st, viewer, viewLeft, viewTop, time) {
      const C = RN.RitualData.CFG;
      const TILE = C.TILE;
      const VW = C.VIEW_W, VH = C.VIEW_H;
      const targets = [];

      if (st.endgame) {
        st.map.gates.forEach(g => targets.push({ x: g.x, y: g.y, color: '#69f0ae', icon: '🚪' }));
      } else {
        st.map.altars.filter(a => !a.done).forEach(a => targets.push({ x: a.x, y: a.y, color: '#4fc3f7', icon: '🕯️' }));
      }
      if (!viewer.isWarden) {
        st.players.filter(p => !p.isWarden && (p.status === 'downed' || p.status === 'captured')).forEach(p => {
          targets.push({ x: p.x, y: p.y, color: p.status === 'captured' ? '#ff9100' : '#ff5252', icon: p.status === 'captured' ? '⛓️' : '🆘' });
        });
      }

      for (const tg of targets) {
        const sx = tg.x * TILE - viewLeft;
        const sy = tg.y * TILE - viewTop;
        if (sx > 30 && sx < VW - 30 && sy > 30 && sy < VH - 70) continue;
        const ang = Math.atan2(sy - VH / 2, sx - VW / 2);
        const ex = RN.clamp(VW / 2 + Math.cos(ang) * (VW * 0.45), 34, VW - 34);
        const ey = RN.clamp(VH / 2 + Math.sin(ang) * (VH * 0.41), 34, VH - 92);

        ctx.save();
        ctx.translate(ex, ey);
        const pulse = 1 + Math.sin(time * 7) * 0.1;
        ctx.scale(pulse, pulse);
        ctx.fillStyle = 'rgba(14, 16, 28, 0.85)';
        ctx.strokeStyle = tg.color;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.font = '14px "Segoe UI Emoji", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(tg.icon, 0, 1);
        ctx.restore();
      }
    }

    drawMinimap(ctx, engine, viewer, time) {
      const st = engine.state;
      const C = RN.RitualData.CFG;
      const T = RN.RitualData.TILES;
      const scale = 3.1;
      const mw = Math.round(C.COLS * scale);
      const mh = Math.round(C.ROWS * scale);
      const mx = C.VIEW_W - mw - 14;
      const my = 12;

      ctx.save();
      ctx.fillStyle = 'rgba(10, 12, 22, 0.82)';
      ctx.strokeStyle = 'rgba(255, 213, 79, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(mx - 4, my - 4, mw + 8, mh + 8, 10); ctx.fill(); ctx.stroke();

      for (let y = 0; y < C.ROWS; y++) {
        for (let x = 0; x < C.COLS; x++) {
          const explored = engine.explored && engine.explored[y][x];
          if (!explored && !viewer.isWarden) continue;
          const v = st.map.grid[y][x];
          if (v === T.WALL) ctx.fillStyle = explored ? '#5c4b51' : '#2c2530';
          else if (v === T.WOOD) ctx.fillStyle = explored ? '#3d302a' : '#1b161b';
          else ctx.fillStyle = explored ? '#242938' : '#121520';
          ctx.fillRect(mx + x * scale, my + y * scale, scale, scale);
        }
      }

      // Altars
      for (const al of st.map.altars) {
        ctx.fillStyle = al.done ? '#69f0ae' : '#4fc3f7';
        ctx.beginPath(); ctx.arc(mx + al.x * scale, my + al.y * scale, 3.6, 0, Math.PI * 2); ctx.fill();
      }
      // Gates (Endgame)
      if (st.endgame) {
        for (const g of st.map.gates) {
          ctx.fillStyle = g.open ? '#69f0ae' : '#ffd54f';
          ctx.fillRect(mx + g.gx * scale - 1, my + g.gy * scale - 1, scale * 2 + 2, scale + 2);
        }
      }
      // Noise pings
      for (const np of st.noisePings) {
        ctx.strokeStyle = np.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(mx + np.x * scale, my + np.y * scale, 5 + Math.sin(time * 12) * 2, 0, Math.PI * 2); ctx.stroke();
      }
      // Players on minimap (Teammates for Runners, revealed players for Warden)
      for (const p of st.players) {
        if (p.status === 'escaped' || p.status === 'dead') continue;
        const show = (p === viewer) || (!viewer.isWarden && !p.isWarden) || p.revealedTimer > 0;
        if (!show) continue;
        ctx.fillStyle = p === viewer ? '#ffd54f' : (p.isWarden ? '#ff1744' : ((p.status === 'downed' || p.status === 'captured') ? '#ff9100' : '#80deea'));
        ctx.beginPath(); ctx.arc(mx + p.x * scale, my + p.y * scale, p === viewer ? 3.8 : 2.8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }



    drawBottomActionBar(ctx, engine, st, self, viewer) {
      const D = RN.RitualData;
      const C = D.CFG;
      const VW = C.VIEW_W, VH = C.VIEW_H;

      // Contextual Interact Prompt centered above action bar (hide when 3-ring Skill Check is open)
      const scOpen = engine.skillCheck && engine.skillCheck.active;
      if (!scOpen && self && self.interactLabel && (st.phase === 'ritual' || st.phase === 'endgame')) {
        const pw = 360, ph = 38, px = (VW - pw) / 2, py = VH - 114;
        ctx.save();
        ctx.fillStyle = 'rgba(16, 18, 30, 0.90)';
        ctx.strokeStyle = '#ffd54f';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 12); ctx.fill(); ctx.stroke();
        if (self.interactProg > 0) {
          ctx.fillStyle = 'rgba(105, 240, 174, 0.28)';
          ctx.beginPath(); ctx.roundRect(px + 2, py + 2, (pw - 4) * self.interactProg, ph - 4, 10); ctx.fill();
        }
        ctx.fillStyle = '#fff8e1';
        ctx.font = '800 14px "Baloo 2", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(self.interactLabel, VW / 2, py + ph / 2);
        ctx.restore();
      }

      // Captured Banner if self is currently trapped in 1st-strike spirit chains
      if (self && self.status === 'captured') {
        ctx.save();
        const bw = 490, bh = 40, bx = (VW - bw) / 2, by = VH - 116;
        ctx.fillStyle = 'rgba(38, 12, 14, 0.92)';
        ctx.strokeStyle = '#ff9100';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 12); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffd180';
        ctx.font = '800 14.5px "Baloo 2", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(`⛓️ BỊ BẮT TRÓI HỒN (Lần 1/2 • Còn ${Math.ceil(self.captureTimer)}s) — Chờ đồng đội giữ [F] giải cứu!`, VW / 2, by + bh / 2);
        ctx.restore();
      }

      // Spectating banner if self already escaped or died
      if (self && (self.status === 'escaped' || self.status === 'dead')) {
        ctx.save();
        const bw = 370, bh = 36, bx = (VW - bw) / 2, by = VH - 60;
        ctx.fillStyle = 'rgba(16, 18, 30, 0.88)';
        ctx.strokeStyle = self.status === 'escaped' ? '#69f0ae' : '#ff5252';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 12); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = '800 14px "Baloo 2", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(
          self.status === 'escaped'
            ? `🎉 Bạn đã thoát hiểm! Đang xem ${viewer.name}`
            : `💀 Bạn đã bị phong ấn! Đang quan sát ${viewer.name}`,
          VW / 2, by + bh / 2
        );
        ctx.restore();
        return;
      }

      if (!self) return;

      // Action bar panel
      const bw = 590, bh = 58, bx = (VW - bw) / 2, by = VH - bh - 10;
      ctx.save();
      ctx.fillStyle = 'rgba(14, 16, 28, 0.88)';
      ctx.strokeStyle = self.isWarden ? 'rgba(255, 82, 82, 0.65)' : 'rgba(128, 222, 234, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 14); ctx.fill(); ctx.stroke();

      // HP & Stamina meters on left
      ctx.font = '800 12px "Baloo 2", sans-serif';
      ctx.fillStyle = '#ff8a80';
      ctx.textAlign = 'left';
      ctx.fillText(`❤️ HP ${Math.ceil(self.hp)}/${self.maxHp}`, bx + 14, by + 20);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.roundRect(bx + 14, by + 25, 130, 8, 4); ctx.fill();
      ctx.fillStyle = self.isWarden ? '#ff5252' : '#69f0ae';
      ctx.beginPath(); ctx.roundRect(bx + 14, by + 25, 130 * RN.clamp(self.hp / self.maxHp, 0, 1), 8, 4); ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.roundRect(bx + 14, by + 39, 130, 6, 3); ctx.fill();
      ctx.fillStyle = self.fatigued ? '#ff5252' : '#4fc3f7';
      ctx.beginPath(); ctx.roundRect(bx + 14, by + 39, 130 * RN.clamp(self.stamina / C.STAMINA_MAX, 0, 1), 6, 3); ctx.fill();

      const drawSlot = (sx, title, sub, ready, accent) => {
        ctx.fillStyle = ready ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.4)';
        ctx.strokeStyle = ready ? accent : 'rgba(255,255,255,0.2)';
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.roundRect(sx, by + 7, 134, 44, 10); ctx.fill(); ctx.stroke();
        ctx.fillStyle = ready ? '#ffffff' : '#90a4ae';
        ctx.font = '800 12px "Baloo 2", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(title, sx + 67, by + 24);
        ctx.fillStyle = ready ? accent : '#78909c';
        ctx.font = '700 11px "Baloo 2", sans-serif';
        ctx.fillText(sub, sx + 67, by + 40);
      };

      if (self.isWarden) {
        const wDef = D.WARDEN_BY_ID[self.wardenId] || D.WARDENS[0];
        drawSlot(bx + 158, `[Space/Click] Đánh`, self.attackCd <= 0.05 ? `Sẵn sàng (${wDef.attackDmg} DMG)` : `${self.attackCd.toFixed(1)}s`, self.attackCd <= 0.05, '#ff5252');
        drawSlot(bx + 300, `[E] ${wDef.skill1Icon} ${wDef.skill1Name.slice(0, 11)}`, self.skill1Cd <= 0.05 ? 'Sẵn sàng!' : `Hồi ${self.skill1Cd.toFixed(1)}s`, self.skill1Cd <= 0.05, '#ffd54f');
        drawSlot(bx + 442, `[R] ${wDef.skill2Icon} ${wDef.skill2Name.slice(0, 11)}`, self.skill2Cd <= 0.05 ? 'Sẵn sàng!' : `Hồi ${self.skill2Cd.toFixed(1)}s`, self.skill2Cd <= 0.05, '#ce93d8');
      } else {
        const rDef = D.ROLE_BY_ID[self.roleId] || D.RUNNER_ROLES[0];
        const relicObj = self.relic ? D.RELICS.find(r => r.id === self.relic) : null;
        const gearObj = self.gear ? D.GEAR_ITEMS[self.gear] : null;
        drawSlot(bx + 158, `[E] ${rDef.skillIcon} ${rDef.skillName.slice(0, 11)}`, self.skill1Cd <= 0.05 ? 'Sẵn sàng!' : `Hồi ${self.skill1Cd.toFixed(1)}s`, self.skill1Cd <= 0.05, '#4fc3f7');
        drawSlot(bx + 300, `[Q/Space] Đạo Cụ`, gearObj ? `${gearObj.icon} ${gearObj.name}` : 'Lục rương tìm đồ', !!gearObj, gearObj ? gearObj.color : '#90a4ae');
        drawSlot(bx + 442, `Lễ Vật Nghi Thức`, relicObj ? `${relicObj.icon} ${relicObj.name}` : 'Chưa có (Lục rương)', !!relicObj, '#ffd54f');
      }

      ctx.restore();
    }



    drawRoleRevealOverlay(ctx, st, self) {
      const D = RN.RitualData;
      const C = D.CFG;
      const VW = C.VIEW_W, VH = C.VIEW_H;
      const w = st.players[st.wardenSlot];
      const wDef = D.WARDEN_BY_ID[w.wardenId] || D.WARDENS[0];
      const rDef = D.ROLE_BY_ID[self.roleId] || D.RUNNER_ROLES[0];

      ctx.save();
      ctx.fillStyle = 'rgba(6, 7, 14, 0.84)';
      ctx.fillRect(0, 0, VW, VH);

      const boxW = 620, boxH = 260, bx = (VW - boxW) / 2, by = (VH - boxH) / 2;
      ctx.fillStyle = 'rgba(20, 18, 32, 0.96)';
      ctx.strokeStyle = self.isWarden ? '#ff5252' : '#4fc3f7';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(bx, by, boxW, boxH, 22); ctx.fill(); ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd54f';
      ctx.font = '800 16px "Baloo 2", sans-serif';
      ctx.fillText(`🎲 CHỌN NGẪU NHIÊN 4v1 • ${st.map.theme.icon} ${st.map.theme.name.toUpperCase()}`, VW / 2, by + 38);

      ctx.fillStyle = self.isWarden ? '#ff5252' : '#69f0ae';
      ctx.font = '800 34px "Baloo 2", sans-serif';
      ctx.fillText(
        self.isWarden ? `👻 BẠN LÀ ÁC LINH: ${wDef.name.toUpperCase()}` : `🏃 BẠN LÀ PHE CHẠY: ${rDef.icon} ${rDef.name.toUpperCase()}`,
        VW / 2, by + 94
      );

      ctx.fillStyle = '#e0e6f0';
      ctx.font = '700 16px "Baloo 2", sans-serif';
      ctx.fillText(
        self.isWarden
          ? 'Mục tiêu: Săn lùng 4 Người Chạy, dùng [Space] đánh, [E] & [R] tung chiêu, [F] phong ấn!'
          : 'Mục tiêu: Lục rương [F] tìm lễ vật & đạo cụ, xong 3 Tế Đàn rồi mở Cổng Thoát Hiểm!',
        VW / 2, by + 138
      );

      ctx.fillStyle = '#ffab91';
      ctx.font = '700 15px "Baloo 2", sans-serif';
      ctx.fillText(`🔥 Người Đuổi ván này: ${w.name} (${wDef.name})`, VW / 2, by + 174);

      const sec = Math.max(1, Math.ceil(st.revealTimer));
      ctx.fillStyle = '#ffd54f';
      ctx.font = '800 28px "Baloo 2", sans-serif';
      ctx.fillText(`Bắt đầu sau ${sec}...`, VW / 2, by + 224);

      ctx.restore();
    }



    drawSkillCheckUI(ctx, engine, st, time) {
      const sc = engine.skillCheck;
      const C = RN.RitualData.CFG;
      const VW = C.VIEW_W, VH = C.VIEW_H;
      const centerX = VW / 2;
      const centerY = VH - 190;

      ctx.save();

      // If minigame just ended, show brief fading Result banner only
      if (!sc.active) {
        if (sc.resultTimer > 0 && sc.resultText) {
          ctx.globalAlpha = RN.clamp(sc.resultTimer / 0.4, 0, 1);
          ctx.font = '800 22px "Baloo 2", monospace, sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 5;
          ctx.strokeStyle = 'rgba(0,0,0,0.88)';
          ctx.strokeText(sc.resultText, centerX, centerY - 30);
          ctx.fillStyle = sc.resultColor;
          ctx.fillText(sc.resultText, centerX, centerY - 30);
        }
        ctx.restore();
        return;
      }

      const targetObj = engine.getSkillCheckTargetObj(sc.targetKind, sc.targetId);
      const prog = targetObj ? RN.clamp(targetObj.progress || 0, 0, 1) : 0;

      // Soft dark haunted horizontal ribbon behind the 3 stone rings (like Home Sweet Home: Survive!)
      const ribGrad = ctx.createLinearGradient(centerX - 240, centerY, centerX + 240, centerY);
      ribGrad.addColorStop(0, 'rgba(6, 10, 14, 0)');
      ribGrad.addColorStop(0.2, 'rgba(6, 10, 14, 0.78)');
      ribGrad.addColorStop(0.8, 'rgba(6, 10, 14, 0.78)');
      ribGrad.addColorStop(1, 'rgba(6, 10, 14, 0)');
      ctx.fillStyle = ribGrad;
      ctx.fillRect(centerX - 240, centerY - 56, 480, 112);

      // Top Result / Objective Title
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.9)';
      if (sc.resultTimer > 0 && sc.resultText) {
        ctx.font = '800 20px "Baloo 2", monospace, sans-serif';
        ctx.strokeText(sc.resultText, centerX, centerY - 66);
        ctx.fillStyle = sc.resultColor;
        ctx.fillText(sc.resultText, centerX, centerY - 66);
      } else {
        ctx.font = '800 16px "Baloo 2", sans-serif';
        const title = `🕯️ ${sc.targetName}`;
        ctx.strokeText(title, centerX, centerY - 66);
        ctx.fillStyle = '#fff8e1';
        ctx.fillText(title, centerX, centerY - 66);
      }

      // Draw 3 Mystic Ritual Rings in a row
      const offsets = [-122, 0, 122];
      const ringR = 40;

      for (let i = 0; i < 3; i++) {
        const rx = centerX + offsets[i];
        const ry = centerY;
        const rState = sc.ringStates[i];
        const isActive = i === sc.ringIndex;

        ctx.save();
        ctx.translate(rx, ry);

        // Outer misty glow on active or completed ring
        if (isActive) {
          const halo = ctx.createRadialGradient(0, 0, ringR - 10, 0, 0, ringR + 16);
          halo.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
          halo.addColorStop(0.65, 'rgba(105, 240, 174, 0.22)');
          halo.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = halo;
          ctx.beginPath(); ctx.arc(0, 0, ringR + 16, 0, Math.PI * 2); ctx.fill();
        }

        // Stone carved ring base
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.fillStyle = isActive ? 'rgba(14, 18, 24, 0.85)' : 'rgba(14, 18, 24, 0.45)';
        ctx.fill();

        ctx.lineWidth = isActive ? 10 : 8;
        ctx.strokeStyle = isActive
          ? 'rgba(218, 224, 216, 0.86)'
          : (rState === 'great' || rState === 'good'
            ? 'rgba(105, 240, 174, 0.55)'
            : (rState === 'miss' ? 'rgba(255, 82, 82, 0.55)' : 'rgba(160, 170, 165, 0.26)'));
        ctx.stroke();

        // Inner & outer stone rim lines
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = isActive ? 'rgba(30, 35, 32, 0.9)' : 'rgba(30, 35, 32, 0.4)';
        ctx.beginPath(); ctx.arc(0, 0, ringR + 5, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, ringR - 5, 0, Math.PI * 2); ctx.stroke();

        if (isActive) {
          // GREEN ZONE ARC (Vòng Xanh!)
          ctx.save();
          ctx.lineCap = 'butt';
          ctx.lineWidth = 11;
          ctx.strokeStyle = '#00e676';
          ctx.shadowColor = '#00e676';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(0, 0, ringR, sc.zoneStart, sc.zoneStart + sc.zoneLen);
          ctx.stroke();

          // Bright GREAT Core inside the Green Zone
          ctx.lineWidth = 11;
          ctx.strokeStyle = '#eaffd0';
          ctx.shadowColor = '#b9f6ca';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(0, 0, ringR, sc.greatStart, sc.greatStart + sc.greatLen);
          ctx.stroke();
          ctx.restore();

          // Rotating Cursor Spark + Trail around the ring
          if (sc.cooldown <= 0) {
            for (let t = 5; t >= 1; t--) {
              const ta = sc.angle - t * 0.085;
              ctx.fillStyle = `rgba(255, 255, 255, ${(0.42 - t * 0.07).toFixed(2)})`;
              ctx.beginPath();
              ctx.arc(Math.cos(ta) * ringR, Math.sin(ta) * ringR, 6 - t * 0.7, 0, Math.PI * 2);
              ctx.fill();
            }
            const px = Math.cos(sc.angle) * ringR;
            const py = Math.sin(sc.angle) * ringR;
            ctx.save();
            ctx.shadowColor = '#ffffff';
            ctx.shadowBlur = 14;
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#ffeb3b';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(px, py, 6.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }

          // Center white paper talisman button showing "Q" (also accepts Space / Click!)
          const pulse = 1 + Math.sin(time * 10) * 0.04;
          ctx.save();
          ctx.scale(pulse, pulse);
          ctx.fillStyle = '#f5f2e8';
          ctx.strokeStyle = '#263238';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(-16, -18, 32, 36, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#11161d';
          ctx.font = '800 22px "Baloo 2", monospace, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('Q', 0, 1);
          ctx.restore();
        } else if (rState === 'great' || rState === 'good') {
          ctx.fillStyle = '#69f0ae';
          ctx.font = '800 22px "Baloo 2", sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('✓', 0, 1);
        } else if (rState === 'miss') {
          ctx.fillStyle = '#ff5252';
          ctx.font = '800 22px "Baloo 2", sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('✕', 0, 1);
        }

        ctx.restore();
      }

      // Horizontal Green Progress Bar below the 3 rings (matching Home Sweet Home: Survive!)
      const barW = 360, barH = 14, barX = centerX - barW / 2, barY = centerY + 62;
      ctx.fillStyle = 'rgba(20, 24, 28, 0.92)';
      ctx.strokeStyle = 'rgba(180, 195, 185, 0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(barX, barY, barW, barH, 7); ctx.fill(); ctx.stroke();

      const fillW = Math.max(0, (barW - 4) * prog);
      if (fillW > 0) {
        const bg = ctx.createLinearGradient(barX, barY, barX + barW, barY);
        bg.addColorStop(0, '#00c853');
        bg.addColorStop(1, '#69f0ae');
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.roundRect(barX + 2, barY + 2, fillW, barH - 4, 5); ctx.fill();
      }

      ctx.font = '800 12px "Baloo 2", sans-serif';
      ctx.fillStyle = '#e0f2f1';
      ctx.textAlign = 'center';
      ctx.fillText(`Ấn nhanh [Q] / [Space] hoặc Click vào VÒNG XANH (${Math.round(prog * 100)}%) • WASD để bỏ chạy`, centerX, barY + 28);

      ctx.restore();
    }
  }

  RN.RitualRenderer = {
    drawRitualRunnerSprite,
    drawWardenSprite,
    renderRitualPortrait,
    RitualRenderer
  };
})(window);
