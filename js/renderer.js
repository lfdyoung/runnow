(function (global) {
  'use strict';
  const RN = (global.RunNow = global.RunNow || {});
  const { TILE, WIDTH, HEIGHT, BUSH_HIDE_DIST } = RN.CFG;
  const T = RN.TILES;

  function drawChibiSprite(ctx, charDef, x, y, opts) {
    const {
      facingX = 1,
      facingY = 0,
      moving = false,
      animTime = 0,
      isChaser = false,
      scared = false,
      stunned = false,
      scale = 1
    } = opts || {};

    const bob = moving ? Math.abs(Math.sin(animTime * 14)) * 3.8 : Math.sin(animTime * 3) * 1.0;
    const stride = moving ? Math.sin(animTime * 14) * 5.5 : 0;
    const lean = moving ? RN.clamp(facingX * 0.08, -0.1, 0.1) : 0;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 14, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, -bob);
    ctx.rotate(lean);

    // Tail for Mèo Mướp & Cậu Vàng
    if (charDef.id === 'meo' || charDef.id === 'vang') {
      const wag = Math.sin(animTime * (moving ? 18 : 7)) * 0.45;
      ctx.save();
      ctx.translate(-facingX * 9, 4);
      ctx.rotate(wag);
      ctx.strokeStyle = charDef.id === 'meo' ? '#d84315' : '#f57f17';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-facingX * 8, -4, -facingX * 11, -11);
      ctx.stroke();
      ctx.restore();
    }

    // Animated Feet
    ctx.fillStyle = charDef.id === 'vang' ? '#f57f17' : '#3e2723';
    ctx.beginPath();
    ctx.ellipse(-5 + stride * 0.45, 11 + (stride > 0 ? -1.5 : 0.8), 4.6, 3.2, 0, 0, Math.PI * 2);
    ctx.ellipse(5 - stride * 0.45, 11 + (stride < 0 ? -1.5 : 0.8), 4.6, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Torso / Outfit
    ctx.fillStyle = charDef.shirt;
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (charDef.id === 'bong') {
      // Cute flared dress
      ctx.moveTo(-8, -2);
      ctx.lineTo(8, -2);
      ctx.lineTo(12, 10);
      ctx.lineTo(-12, 10);
      ctx.closePath();
    } else {
      ctx.roundRect(-10, -2, 20, 12, 5);
    }
    ctx.fill();
    ctx.stroke();

    // Red scarf (Khăn quàng đỏ) for Tí Lém or red collar for Cậu Vàng
    if (charDef.id === 'ti') {
      ctx.fillStyle = '#ffeb3b';
      ctx.beginPath();
      ctx.moveTo(-8, -1); ctx.lineTo(8, -1); ctx.lineTo(0, 6); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d50000';
      ctx.beginPath();
      ctx.moveTo(-9, -2); ctx.lineTo(9, -2); ctx.lineTo(0, 4.5); ctx.closePath();
      ctx.fill();
    } else if (charDef.id === 'vang') {
      ctx.fillStyle = '#e53935';
      ctx.fillRect(-9, -2, 18, 3.5);
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath(); ctx.arc(0, 2, 2.5, 0, Math.PI * 2); ctx.fill();
    } else if (charDef.id === 'teo') {
      // Buttons on áo bà ba
      ctx.fillStyle = '#ffe082';
      ctx.beginPath(); ctx.arc(0, 2, 1.3, 0, Math.PI * 2); ctx.arc(0, 6, 1.3, 0, Math.PI * 2); ctx.fill();
    }

    // Head
    ctx.fillStyle = charDef.skin;
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -10, 12.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cute rosy cheeks
    ctx.fillStyle = 'rgba(255, 110, 130, 0.35)';
    ctx.beginPath();
    ctx.ellipse(-7, -7, 2.6, 1.7, 0, 0, Math.PI * 2);
    ctx.ellipse(7, -7, 2.6, 1.7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hair / Ears / Hats
    if (charDef.id === 'ti') {
      ctx.fillStyle = charDef.hair;
      ctx.beginPath();
      ctx.arc(0, -13, 12.2, Math.PI * 1.05, Math.PI * 1.95);
      ctx.lineTo(10, -18); ctx.lineTo(4, -24); ctx.lineTo(0, -20); ctx.lineTo(-5, -24); ctx.lineTo(-10, -17);
      ctx.closePath();
      ctx.fill();
    } else if (charDef.id === 'bong') {
      ctx.fillStyle = charDef.hair;
      // Twin buns
      ctx.beginPath();
      ctx.arc(-12, -18, 5.5, 0, Math.PI * 2);
      ctx.arc(12, -18, 5.5, 0, Math.PI * 2);
      ctx.fill();
      // Bangs
      ctx.beginPath();
      ctx.arc(0, -12, 12.2, Math.PI * 1.02, Math.PI * 1.98);
      ctx.fill();
      // Yellow ribbons
      ctx.fillStyle = '#ffeb3b';
      ctx.beginPath(); ctx.arc(-9.5, -15, 2.4, 0, Math.PI * 2); ctx.arc(9.5, -15, 2.4, 0, Math.PI * 2); ctx.fill();
    } else if (charDef.id === 'teo') {
      // Iconic Vietnamese Nón Lá!
      ctx.fillStyle = '#f3d27a';
      ctx.strokeStyle = '#9c6e24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-17, -14);
      ctx.lineTo(0, -27);
      ctx.lineTo(17, -14);
      ctx.quadraticCurveTo(0, -10, -17, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Cone rib lines
      ctx.strokeStyle = 'rgba(156,110,36,0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -26); ctx.lineTo(-8, -13);
      ctx.moveTo(0, -26); ctx.lineTo(0, -12);
      ctx.moveTo(0, -26); ctx.lineTo(8, -13);
      ctx.stroke();
    } else if (charDef.id === 'meo') {
      // Cat-ear hood
      ctx.fillStyle = '#ff7043';
      ctx.strokeStyle = '#bf360c';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-11, -15); ctx.lineTo(-10, -26); ctx.lineTo(-2, -20);
      ctx.lineTo(2, -20); ctx.lineTo(10, -26); ctx.lineTo(11, -15);
      ctx.arc(0, -12, 12.2, -0.2, Math.PI + 0.2, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Inner pink ears
      ctx.fillStyle = '#ffccbc';
      ctx.beginPath();
      ctx.moveTo(-9, -18); ctx.lineTo(-8.5, -23); ctx.lineTo(-4.5, -19.5);
      ctx.moveTo(9, -18); ctx.lineTo(8.5, -23); ctx.lineTo(4.5, -19.5);
      ctx.fill();
    } else if (charDef.id === 'ut') {
      ctx.fillStyle = charDef.hair;
      ctx.beginPath();
      ctx.arc(0, -13, 12.4, Math.PI, Math.PI * 2);
      ctx.fill();
    } else if (charDef.id === 'vang') {
      // Floppy puppy ears
      const flap = moving ? Math.sin(animTime * 14) * 2.5 : 0;
      ctx.fillStyle = '#e65100';
      ctx.beginPath();
      ctx.ellipse(-11.5, -11 + flap * 0.4, 4.2, 7.5, 0.35, 0, Math.PI * 2);
      ctx.ellipse(11.5, -11 - flap * 0.4, 4.2, 7.5, -0.35, 0, Math.PI * 2);
      ctx.fill();
      // Cute muzzle spot & nose
      ctx.fillStyle = '#fff8e1';
      ctx.beginPath(); ctx.ellipse(facingX * 2, -6.5, 5.5, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#261810';
      ctx.beginPath(); ctx.ellipse(facingX * 2.5, -8, 2.5, 1.8, 0, 0, Math.PI * 2); ctx.fill();
    }

    // Directional Eyes
    const lookX = RN.clamp(facingX * 2.4, -2.5, 2.5);
    const lookY = RN.clamp(facingY * 1.5, -1.5, 1.5);
    const eyeY = -10.5 + lookY * 0.5;
    if (stunned) {
      // X_X dizzy eyes
      ctx.strokeStyle = '#212121';
      ctx.lineWidth = 1.8;
      [-4.2, 4.2].forEach(ex => {
        ctx.beginPath();
        ctx.moveTo(ex - 2 + lookX * 0.4, eyeY - 2); ctx.lineTo(ex + 2 + lookX * 0.4, eyeY + 2);
        ctx.moveTo(ex + 2 + lookX * 0.4, eyeY - 2); ctx.lineTo(ex - 2 + lookX * 0.4, eyeY + 2);
        ctx.stroke();
      });
    } else {
      const eyeR = scared ? 3.5 : 2.9;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-4.2 + lookX * 0.5, eyeY, eyeR, 0, Math.PI * 2);
      ctx.arc(4.2 + lookX * 0.5, eyeY, eyeR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1b1b1b';
      ctx.beginPath();
      ctx.arc(-4.2 + lookX * 0.85, eyeY + lookY * 0.35, scared ? 1.5 : 1.7, 0, Math.PI * 2);
      ctx.arc(4.2 + lookX * 0.85, eyeY + lookY * 0.35, scared ? 1.5 : 1.7, 0, Math.PI * 2);
      ctx.fill();

      // Tiny eye sparkle
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-4.8 + lookX * 0.7, eyeY - 0.8, 0.7, 0, Math.PI * 2);
      ctx.arc(3.6 + lookX * 0.7, eyeY - 0.8, 0.7, 0, Math.PI * 2);
      ctx.fill();

      // Fierce chaser eyebrows
      if (isChaser) {
        ctx.strokeStyle = '#3e1212';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.moveTo(-7.2 + lookX * 0.4, eyeY - 4.2); ctx.lineTo(-1.8 + lookX * 0.4, eyeY - 2.4);
        ctx.moveTo(7.2 + lookX * 0.4, eyeY - 4.2); ctx.lineTo(1.8 + lookX * 0.4, eyeY - 2.4);
        ctx.stroke();
      }
    }

    // Round glasses for Út Kính
    if (charDef.id === 'ut') {
      ctx.strokeStyle = '#263238';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(-4.3 + lookX * 0.5, eyeY, 4.1, 0, Math.PI * 2);
      ctx.arc(4.3 + lookX * 0.5, eyeY, 4.1, 0, Math.PI * 2);
      ctx.moveTo(-0.2 + lookX * 0.5, eyeY); ctx.lineTo(0.2 + lookX * 0.5, eyeY);
      ctx.stroke();
    }

    // Scared mouth / sweat drop
    if (scared && !stunned) {
      ctx.fillStyle = '#d32f2f';
      ctx.beginPath();
      ctx.ellipse(lookX * 0.4, -4.8, 2.2, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Animated sweat drop
      const dropY = -18 + ((animTime * 22) % 8);
      ctx.fillStyle = '#4fc3f7';
      ctx.beginPath();
      ctx.moveTo(11, dropY - 4);
      ctx.quadraticCurveTo(14, dropY, 11, dropY + 2);
      ctx.quadraticCurveTo(8, dropY, 11, dropY - 4);
      ctx.fill();
    }

    // Spinning stars if stunned (slipped on banana peel)
    if (stunned) {
      for (let i = 0; i < 3; i++) {
        const a = animTime * 7 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(a) * 12;
        const sy = -24 + Math.sin(a) * 3.5;
        ctx.fillStyle = '#ffeb3b';
        ctx.beginPath(); ctx.arc(sx, sy, 2.6, 0, Math.PI * 2); ctx.fill();
      }
    }

    ctx.restore();
  }

  function renderPortrait(canvas, charId, time = 0) {
    const ctx = canvas.getContext('2d');
    const charDef = RN.CHAR_BY_ID[charId] || RN.CHARS[0];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Soft radial badge backdrop
    const cx = canvas.width / 2, cy = canvas.height / 2 + 8;
    const g = ctx.createRadialGradient(cx, cy - 6, 4, cx, cy - 6, canvas.width * 0.46);
    g.addColorStop(0, charDef.accent + '55');
    g.addColorStop(1, charDef.color + '18');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy - 6, canvas.width * 0.44, 0, Math.PI * 2); ctx.fill();

    drawChibiSprite(ctx, charDef, cx, cy + 4, {
      facingX: Math.sin(time * 1.4) * 0.7,
      facingY: 0.2,
      moving: true,
      animTime: time * 0.65,
      scale: canvas.width / 54
    });
  }

  class GameRenderer {
    constructor(mapRenderer) {
      this.mapRenderer = mapRenderer;
    }

    render(ctx, state, viewerIndex, time, dt) {
      const { map, nextMap, players, items, traps, smokes, rings, particles, callouts, event } = state;

      ctx.save();

      // Screen shake on tag / shockwave / map rumble
      if (state.shake > 0.2) {
        const sx = (Math.random() - 0.5) * state.shake;
        const sy = (Math.random() - 0.5) * state.shake;
        ctx.translate(sx, sy);
      }

      // 1. Base Floor, Jump Pads, 2.5D Walls
      this.mapRenderer.drawBase(ctx, map, time, state.morphProgress);

      // 2. Incoming Map Ghost Preview (when shift <= PREVIEW_LEAD_TIME)
      if (nextMap && state.shiftTimer <= RN.CFG.PREVIEW_LEAD_TIME && state.phase === 'play') {
        this.mapRenderer.drawGhostPreview(ctx, nextMap, time, state.shiftTimer);
      }

      // 3. Banana Traps on ground
      for (const tr of traps) {
        const tx = tr.x * TILE, ty = tr.y * TILE;
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath(); ctx.ellipse(tx, ty + 7, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.font = '22px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🍌', tx, ty + Math.sin(time * 5 + tr.x) * 1.5);
        ctx.restore();
      }

      // 4. Power-up Items
      for (const it of items) {
        const def = RN.ITEMS[it.type];
        if (!def) continue;
        const ix = (it.x + 0.5) * TILE;
        const iy = (it.y + 0.5) * TILE + Math.sin(time * 4.5 + it.x + it.y) * 3.5;
        ctx.save();
        // Radiant glow ring
        const pulse = 1 + Math.sin(time * 6 + it.x) * 0.14;
        const rad = ctx.createRadialGradient(ix, iy, 3, ix, iy, 22 * pulse);
        rad.addColorStop(0, def.glow);
        rad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = rad;
        ctx.beginPath(); ctx.arc(ix, iy, 22 * pulse, 0, Math.PI * 2); ctx.fill();

        // Medallion base
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = def.color;
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(ix, iy, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        ctx.font = '18px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(def.icon, ix, iy + 1);

        // Crisp function label underneath the item icon
        const lbl = def.mapLabel || def.name;
        ctx.font = '800 10.5px "Baloo 2", sans-serif';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(15, 18, 28, 0.92)';
        ctx.strokeText(lbl, ix, iy + 22);
        ctx.fillStyle = '#fff8e1';
        ctx.fillText(lbl, ix, iy + 22);
        ctx.restore();
      }

      // 5. Expanding Shockwave / Radar Rings
      for (const r of rings) {
        const prog = 1 - r.life / r.maxLife;
        const curR = RN.lerp(r.r0, r.r1, prog) * TILE;
        ctx.save();
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = (1 - prog) * 0.85;
        ctx.lineWidth = 4 * (1 - prog * 0.6);
        ctx.beginPath();
        ctx.arc(r.x * TILE, r.y * TILE, curR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 6. Players (sorted by Y for proper 2.5D overlap!)
      const viewer = players[viewerIndex] || players[0];
      const sorted = players.slice().sort((a, b) => a.y - b.y);
      for (const p of sorted) {
        this.drawPlayer(ctx, p, viewer, map, time, state);
      }

      // 7. Bushes & Glowing Lanterns (drawn OVER players for real hiding feel!)
      this.mapRenderer.drawBushesAndCanopy(ctx, map, time, players, viewerIndex);

      // 8. Straw Smoke Clouds
      for (const sm of smokes) {
        const fade = RN.clamp(sm.life / 1.1, 0, 1);
        const sx = sm.x * TILE, sy = sm.y * TILE;
        ctx.save();
        ctx.globalAlpha = fade * 0.84;
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2 + time * 0.7;
          const dist = (i === 0 ? 0 : 28 + Math.sin(time * 2 + i) * 7);
          const pr = i === 0 ? 44 : 32 + (i % 3) * 6;
          ctx.fillStyle = i % 2 === 0 ? '#eceff1' : '#cfd8dc';
          ctx.beginPath();
          ctx.arc(sx + Math.cos(a) * dist, sy + Math.sin(a) * dist, pr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 9. Particles (dust, sparkles, splashes, confetti)
      for (const pt of particles) {
        ctx.save();
        ctx.globalAlpha = RN.clamp(pt.life / pt.maxLife, 0, 1);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x * TILE, pt.y * TILE, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 10. Biome Atmosphere (leaves, rain, sunset tint, night lantern lighting)
      this.mapRenderer.drawAtmosphere(ctx, map, players, event, dt, time);

      // 11. Revealed-Enemy Radar Indicator (drawn even through night/bushes!)
      for (const p of players) {
        if (p.revealedTimer > 0 && p !== viewer) {
          const px = p.x * TILE, py = p.y * TILE;
          const pulse = 18 + Math.sin(time * 14) * 5;
          ctx.save();
          ctx.strokeStyle = '#ffca28';
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 4]);
          ctx.beginPath(); ctx.arc(px, py - 4, pulse, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#ffca28';
          ctx.font = '800 13px "Baloo 2", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('👁️ BỊ PHÁT HIỆN!', px, py - 34);
          ctx.restore();
        }
      }

      // 12. Floating Comic Callouts ("LÁCH ĐỈNH!", "TRƯỢT CHÂN!", "KHIÊN ĐỠ!")
      for (const c of callouts) {
        const prog = 1 - c.life / c.maxLife;
        const alpha = prog < 0.7 ? 1 : (1 - prog) / 0.3;
        const scale = prog < 0.15 ? RN.lerp(0.6, 1.15, prog / 0.15) : 1;
        ctx.save();
        ctx.globalAlpha = RN.clamp(alpha, 0, 1);
        ctx.translate(c.x * TILE, c.y * TILE - prog * 34);
        ctx.scale(scale, scale);
        ctx.font = '800 15px "Baloo 2", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(20, 16, 12, 0.85)';
        ctx.strokeText(c.text, 0, 0);
        ctx.fillStyle = c.color || '#ffeb3b';
        ctx.fillText(c.text, 0, 0);
        ctx.restore();
      }

      // 13. Heartbeat Tension Red Vignette (when Chaser is right on your tail!)
      if (state.tension > 0.05 && state.phase === 'play') {
        const beat = 0.65 + Math.sin(time * (8 + state.tension * 10)) * 0.35;
        const edgeAlpha = state.tension * 0.42 * beat;
        const grad = ctx.createRadialGradient(
          WIDTH * 0.5, HEIGHT * 0.5, HEIGHT * 0.34,
          WIDTH * 0.5, HEIGHT * 0.5, WIDTH * 0.58
        );
        grad.addColorStop(0, 'rgba(229, 57, 53, 0)');
        grad.addColorStop(1, `rgba(213, 0, 0, ${edgeAlpha.toFixed(3)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
      }

      // 14. Map Shift Incoming Warning Banner
      if (state.phase === 'play' && state.shiftTimer <= RN.CFG.PREVIEW_LEAD_TIME && nextMap) {
        const sec = Math.ceil(state.shiftTimer);
        const bw = 390, bh = 38, bx = (WIDTH - bw) / 2, by = 12;
        ctx.save();
        ctx.fillStyle = 'rgba(23, 27, 41, 0.86)';
        ctx.strokeStyle = '#ffca28';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 19); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff8e1';
        ctx.font = '800 16px "Baloo 2", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`🗺️ Đổi map sau ${sec}s → ${nextMap.biome.icon} ${nextMap.biome.name}`, WIDTH / 2, by + bh / 2 + 1);
        ctx.restore();
      }

      // 15. Active Mini-Event Ribbon
      if (state.phase === 'play' && event && state.eventBannerTimer > 0) {
        const a = RN.clamp(state.eventBannerTimer / 0.8, 0, 1);
        ctx.save();
        ctx.globalAlpha = a;
        const bw = 360, bh = 44, bx = (WIDTH - bw) / 2, by = 60;
        ctx.fillStyle = 'rgba(18, 22, 34, 0.86)';
        ctx.strokeStyle = event.color;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 12); ctx.fill(); ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = event.color;
        ctx.font = '800 15px "Baloo 2", sans-serif';
        ctx.fillText(event.name, WIDTH / 2, by + 17);
        ctx.fillStyle = '#eef5f0';
        ctx.font = '600 12px "Baloo 2", sans-serif';
        ctx.fillText(event.desc, WIDTH / 2, by + 34);
        ctx.restore();
      }

      // 16. Map Morph Whirlwind Flash
      if (state.morphFlash > 0) {
        ctx.save();
        ctx.fillStyle = `rgba(255, 248, 225, ${(state.morphFlash * 0.45).toFixed(3)})`;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        ctx.restore();
      }

      // 17. Pre-round 3-2-1 Countdown Overlay
      if (state.phase === 'countdown') {
        ctx.save();
        ctx.fillStyle = 'rgba(12, 18, 26, 0.32)';
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        const n = Math.ceil(state.countdownTimer);
        const frac = state.countdownTimer % 1;
        const pop = 1 + frac * 0.45;
        ctx.translate(WIDTH / 2, HEIGHT / 2 - 12);
        ctx.scale(pop, pop);
        ctx.font = '800 76px "Baloo 2", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#1b1d29';
        const label = n > 0 ? String(n) : 'CHẠY NGAY!';
        ctx.strokeText(label, 0, 0);
        ctx.fillStyle = n > 0 ? '#ffca28' : '#69f0ae';
        ctx.fillText(label, 0, 0);
        ctx.restore();
      }

      ctx.restore();
    }

    drawPlayer(ctx, p, viewer, map, time, state) {
      const charDef = RN.CHAR_BY_ID[p.charId] || RN.CHARS[0];
      const px = p.x * TILE, py = p.y * TILE;
      const isSelf = p === viewer;
      const distToViewer = viewer ? Math.hypot(p.x - viewer.x, p.y - viewer.y) : 99;

      // Determine visibility (Stealth & Bush hiding!)
      const tx = RN.clamp(Math.floor(p.x), 0, RN.CFG.COLS - 1);
      const ty = RN.clamp(Math.floor(p.y), 0, RN.CFG.ROWS - 1);
      const inBush = map.grid[ty] && map.grid[ty][tx] === T.BUSH;

      let alpha = 1;
      if (p.stealthTimer > 0) {
        alpha = isSelf ? 0.56 : (p.revealedTimer > 0 ? 0.9 : 0.13);
      } else if (inBush && !isSelf && p.revealedTimer <= 0) {
        // Hidden when far away in tall grass, revealed smoothly as viewer approaches!
        if (distToViewer > BUSH_HIDE_DIST) alpha = 0.05;
        else alpha = RN.lerp(0.95, 0.05, RN.clamp((distToViewer - 1.1) / (BUSH_HIDE_DIST - 1.1), 0, 1));
      }

      // Skip drawing HUD tags if opponent is nearly invisible
      const fullyHidden = alpha < 0.18;

      ctx.save();
      ctx.globalAlpha = alpha;

      // Afterimages during Dash / Boost
      if (p.trail && p.trail.length) {
        for (let i = 0; i < p.trail.length; i++) {
          const tr = p.trail[i];
          ctx.save();
          ctx.globalAlpha = alpha * (i + 1) / (p.trail.length + 1) * 0.28;
          ctx.fillStyle = p.isChaser ? '#ff5252' : charDef.color;
          ctx.beginPath();
          ctx.arc(tr.x * TILE, tr.y * TILE - 4, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Role ring under feet
      if (p.isChaser) {
        const pulse = 18 + Math.sin(time * 10) * 2.5;
        ctx.strokeStyle = 'rgba(255, 45, 45, 0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(px, py + 11, pulse, pulse * 0.45, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (isSelf) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(px, py + 11, 16, 7.2, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Shield Aura
      if (p.shield) {
        ctx.strokeStyle = '#69f0ae';
        ctx.fillStyle = 'rgba(105, 240, 174, 0.18)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(px, py - 2, 23 + Math.sin(time * 7) * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Tag-swap brief immunity blink
      if (p.immuneTimer > 0) {
        ctx.strokeStyle = '#ffeb3b';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(px, py - 2, 24, time * 5, time * 5 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Check if runner feels threatened (chaser close by!)
      let scared = false;
      if (!p.isChaser) {
        for (const o of state.players) {
          if (o.isChaser && Math.hypot(o.x - p.x, o.y - p.y) < 3.6) { scared = true; break; }
        }
      }

      // Chibi Character Art
      drawChibiSprite(ctx, charDef, px, py, {
        facingX: p.facingX,
        facingY: p.facingY,
        moving: p.moving,
        animTime: p.animTime,
        isChaser: p.isChaser,
        scared,
        stunned: p.stunTimer > 0,
        scale: 1.04
      });

      // Chaser Crown Badge above head
      if (p.isChaser && !fullyHidden) {
        const crownY = py - 33 + Math.sin(time * 8) * 2;
        ctx.save();
        ctx.translate(px, crownY);
        ctx.fillStyle = '#ff1744';
        ctx.strokeStyle = '#ffd54f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-10, 5);
        ctx.lineTo(-11, -5);
        ctx.lineTo(-4, 0);
        ctx.lineTo(0, -8);
        ctx.lineTo(4, 0);
        ctx.lineTo(11, -5);
        ctx.lineTo(10, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Nameplate & compact stamina bar
      if (!fullyHidden) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, alpha + 0.15);
        const tagY = py + 22;
        // Stamina bar
        const bw = 34, bh = 4.5;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.beginPath(); ctx.roundRect(px - bw / 2, tagY, bw, bh, 2.5); ctx.fill();
        const pct = RN.clamp(p.stamina / RN.CFG.STAMINA_MAX, 0, 1);
        ctx.fillStyle = p.fatigued ? '#ff5252' : (p.boostTimer > 0 ? '#ffd740' : '#69f0ae');
        ctx.beginPath(); ctx.roundRect(px - bw / 2, tagY, bw * pct, bh, 2.5); ctx.fill();

        // Name pill
        ctx.font = '700 11.5px "Baloo 2", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = 'rgba(15, 20, 28, 0.85)';
        const label = p.name + (p.isChaser ? ' 🔥' : '');
        ctx.strokeText(label, px, tagY + 14);
        ctx.fillStyle = p.isChaser ? '#ff8a80' : '#ffffff';
        ctx.fillText(label, px, tagY + 14);
        ctx.restore();
      }

      // Emote speech bubble
      if (p.emote && p.emoteTimer > 0 && !fullyHidden) {
        const pop = p.emoteTimer > 2.1 ? RN.lerp(0.6, 1.05, (2.4 - p.emoteTimer) / 0.3) : 1;
        const bx = px, by = py - (p.isChaser ? 54 : 44);
        ctx.save();
        ctx.globalAlpha = RN.clamp(p.emoteTimer * 2, 0, 1);
        ctx.translate(bx, by);
        ctx.scale(pop, pop);
        ctx.font = '800 12.5px "Baloo 2", system-ui, sans-serif';
        const txt = `${p.emote.icon} ${p.emote.text}`;
        const tw = ctx.measureText(txt).width + 16;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#263238';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(-tw / 2, -13, tw, 24, 11); ctx.fill(); ctx.stroke();
        // Speech pointer
        ctx.beginPath();
        ctx.moveTo(-4, 10); ctx.lineTo(0, 16); ctx.lineTo(4, 10);
        ctx.fill();
        ctx.fillStyle = '#1b1d29';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(txt, 0, -0.5);
        ctx.restore();
      }

      ctx.restore();
    }
  }

  RN.Renderer = {
    drawChibiSprite,
    renderPortrait,
    GameRenderer
  };
})(window);
