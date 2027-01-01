(function (global) {
  'use strict';
  const RN = (global.RunNow = global.RunNow || {});
  const TAU = Math.PI * 2;

  // ==================== UPGRADED 2.5D CUSTOMIZABLE RUNNER SPRITES ====================
  function drawRitualRunnerSprite(ctx, roleDef, x, y, opts) {
    const {
      facingX = 1, facingY = 0, moving = false, sprinting = false,
      flashlightOn = true, animTime = 0,
      downed = false, trapped = false, hurt = false, fatigued = false,
      interacting = false, scale = 1, time = 0
    } = opts || {};

    const freq = sprinting ? 18 : 13;
    const cycle = animTime * freq;
    const bob = downed ? 0 : (moving ? Math.abs(Math.sin(cycle)) * (sprinting ? 4.8 : 3.4) : Math.sin(time * 3.0) * 0.9);
    const stride = downed ? 0 : (moving ? Math.sin(cycle) * (sprinting ? 7.2 : 5.2) : 0);
    const armSwing = downed ? 0 : (moving ? Math.sin(cycle) * (sprinting ? 0.65 : 0.42) : Math.sin(time * 2.5) * 0.06);
    const squash = downed ? 0 : (moving ? Math.sin(cycle * 2) * (sprinting ? 0.08 : 0.04) : Math.sin(time * 2.6) * 0.02);
    const lean = downed ? 0 : (moving ? RN.clamp(facingX * (sprinting ? 0.14 : 0.08), -0.16, 0.16) : 0);
    const dir = facingX >= 0 ? 1 : -1;

    const robeCol = roleDef.robe || '#4a148c';
    const trimCol = roleDef.trim || '#ffd54f';
    const skinCol = roleDef.skin || '#f6d2b0';
    const hairCol = roleDef.hair || '#1c1824';
    const hairStyle = roleDef.hairStyle || 'short';
    const hatId = roleDef.hat || 'none';

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Sprint wind streaks behind runner
    if (sprinting && moving && !downed) {
      ctx.save();
      ctx.strokeStyle = 'rgba(215, 240, 255, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i++) {
        const sx = -facingX * (13 + (i + 1) * 3) + i * 2;
        const sy = -2 + i * 6;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - facingX * 10, sy - facingY * 8);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Ground contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.46)';
    ctx.beginPath();
    ctx.ellipse(0, 14, downed ? 17 : 13.5 - bob * 0.4, 5.8, 0, 0, TAU);
    ctx.fill();

    if (downed) {
      const crawl = Math.sin(time * 6) * 0.08;
      ctx.rotate(Math.PI * 0.42 + crawl);
      ctx.translate(4, 2);
    } else {
      ctx.translate(0, -bob);
      ctx.rotate(lean);
      ctx.scale(1 - squash, 1 + squash);
    }

    // Animated Cloak / Scarf Tail behind character
    if (!downed) {
      const flutter = Math.sin(time * (sprinting ? 18 : 8)) * (moving ? 4.5 : 1.5);
      ctx.fillStyle = robeCol;
      ctx.globalAlpha *= 0.85;
      ctx.beginPath();
      ctx.moveTo(-6 * dir, -2);
      ctx.quadraticCurveTo(-13 * dir, 5, -14 * dir - facingX * (moving ? 6 : 1), 11 + flutter * 0.4);
      ctx.lineTo(-4 * dir, 10);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = Math.min(1, ctx.globalAlpha / 0.85);
    }

    // Animated Stepping Feet
    const leftLift = stride > 0 ? -2.2 : 0.8;
    const rightLift = stride < 0 ? -2.2 : 0.8;
    ctx.fillStyle = '#1f1614';
    ctx.beginPath();
    ctx.ellipse(-4.8 + stride * 0.5, 11 + leftLift, 4.5, 3.0, 0, 0, TAU);
    ctx.ellipse(4.8 - stride * 0.5, 11 + rightLift, 4.5, 3.0, 0, 0, TAU);
    ctx.fill();

    // Back Arm
    ctx.save();
    ctx.translate(-8 * dir, 0);
    ctx.rotate(-armSwing * dir);
    ctx.fillStyle = hurt ? '#ff5252' : robeCol;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(-3, -1, 6, 10, 3);
    ctx.fill(); ctx.stroke();
    ctx.restore();

    // Outfit Torso (Customized Color & Trim!)
    ctx.fillStyle = hurt ? '#ff5252' : robeCol;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-9.5, -3);
    ctx.lineTo(9.5, -3);
    ctx.lineTo(12.5, 10.5);
    ctx.lineTo(-12.5, 10.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Embroidered Sash & Belt
    ctx.fillStyle = trimCol;
    ctx.fillRect(-3.2, -2.5, 6.4, 12.2);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(-10.5, 4.5, 21, 2.2);

    // Front Arm + Handheld Flashlight (glows when ON, dark metal when OFF!)
    ctx.save();
    const handX = 9.5 * dir;
    ctx.translate(handX, 0);
    ctx.rotate((interacting ? -0.45 + Math.sin(time * 10) * 0.15 : armSwing) * dir);
    ctx.fillStyle = hurt ? '#ff5252' : robeCol;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(-3, -1, 6, 10, 3);
    ctx.fill(); ctx.stroke();

    // Hand
    ctx.fillStyle = skinCol;
    ctx.beginPath(); ctx.arc(0, 8, 2.8, 0, TAU); ctx.fill();

    // Flashlight barrel in hand
    ctx.fillStyle = '#455a64';
    ctx.fillRect(-1.5, 4.5, 7.5 * dir, 3.6);
    if (flashlightOn && !downed) {
      ctx.fillStyle = '#fff59d';
      ctx.shadowColor = '#fff176';
      ctx.shadowBlur = 7;
      ctx.beginPath(); ctx.arc(6.2 * dir, 6.3, 2.6, 0, TAU); ctx.fill();
      ctx.shadowBlur = 0;
    } else {
      ctx.fillStyle = '#263238';
      ctx.beginPath(); ctx.arc(6.2 * dir, 6.3, 2.1, 0, TAU); ctx.fill();
    }
    ctx.restore();

    // Long hair / Ponytail behind head
    if (hairStyle === 'long') {
      ctx.fillStyle = hairCol;
      ctx.beginPath();
      ctx.roundRect(-12.5, -14, 25, 21, 7);
      ctx.fill();
    } else if (hairStyle === 'ponytail') {
      ctx.fillStyle = hairCol;
      const sway = Math.sin(time * (sprinting ? 14 : 6)) * 2.5;
      ctx.beginPath();
      ctx.ellipse(-11.5 * dir, -10 + sway * 0.3, 4.8, 8.5, 0.35 * dir, 0, TAU);
      ctx.fill();
    }

    // Head
    ctx.fillStyle = skinCol;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -10.5, 11.5, 0, TAU);
    ctx.fill();
    ctx.stroke();

    // Hair Styles
    ctx.fillStyle = hairCol;
    if (hairStyle === 'spiky') {
      ctx.beginPath();
      ctx.arc(0, -13.5, 11.8, Math.PI, TAU);
      ctx.lineTo(11, -18); ctx.lineTo(6, -24); ctx.lineTo(2, -19);
      ctx.lineTo(-1, -26); ctx.lineTo(-5, -19); ctx.lineTo(-10, -24);
      ctx.lineTo(-12, -14);
      ctx.closePath();
      ctx.fill();
    } else if (hairStyle === 'bun') {
      ctx.beginPath(); ctx.arc(0, -13.5, 11.8, Math.PI, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -23.5, 5.2, 0, TAU); ctx.fill();
      ctx.fillStyle = trimCol;
      ctx.fillRect(-5, -20.5, 10, 2.2);
    } else {
      ctx.beginPath(); ctx.arc(0, -13.5, 11.8, Math.PI, TAU); ctx.fill();
      if (hairStyle === 'long') {
        ctx.fillRect(-12, -14, 3.6, 12);
        ctx.fillRect(8.4, -14, 3.6, 12);
      }
    }

    // Hats / Headgear (6 options!)
    if (hatId === 'non_la') {
      // Iconic Vietnamese conical hat (Nón Lá)
      ctx.fillStyle = '#e6c280';
      ctx.strokeStyle = '#8d6e63';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-18, -15.5);
      ctx.lineTo(0, -31);
      ctx.lineTo(18, -15.5);
      ctx.quadraticCurveTo(0, -12, -18, -15.5);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(141, 110, 99, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-12, -19); ctx.quadraticCurveTo(0, -17, 12, -19);
      ctx.moveTo(-7, -23.5); ctx.quadraticCurveTo(0, -22, 7, -23.5);
      ctx.stroke();
    } else if (hatId === 'cap') {
      ctx.fillStyle = robeCol;
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(0, -15.5, 12.2, Math.PI, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = trimCol;
      ctx.beginPath();
      ctx.ellipse(6 * dir, -15.5, 9.5, 3.2, 0, 0, TAU);
      ctx.fill(); ctx.stroke();
    } else if (hatId === 'khan_dong') {
      ctx.fillStyle = robeCol;
      ctx.strokeStyle = trimCol;
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.roundRect(-12.5, -23.5, 25, 10, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = trimCol;
      ctx.beginPath(); ctx.arc(0, -18.5, 3.2, 0, TAU); ctx.fill();
    } else if (hatId === 'bandana') {
      ctx.fillStyle = '#e53935';
      ctx.fillRect(-11.8, -17, 23.6, 4);
      ctx.beginPath();
      ctx.moveTo(-11 * dir, -15);
      ctx.lineTo(-17.5 * dir, -11 + Math.sin(time * 12) * 2);
      ctx.lineTo(-15.5 * dir, -17.5);
      ctx.closePath();
      ctx.fill();
    } else if (hatId === 'hood') {
      ctx.fillStyle = robeCol;
      ctx.strokeStyle = trimCol;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, -12, 13.8, Math.PI * 0.88, Math.PI * 2.12);
      ctx.lineTo(12, -3); ctx.lineTo(10, -10);
      ctx.arc(0, -11, 10.6, 0, Math.PI, true);
      ctx.lineTo(-12, -3);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }

    // Expressive Eyes
    const lx = RN.clamp(facingX * 2.2, -2.4, 2.4);
    const ly = RN.clamp(facingY * 1.4, -1.4, 1.4);
    if (downed) {
      ctx.strokeStyle = '#222'; ctx.lineWidth = 1.6;
      [-4, 4].forEach(ex => {
        ctx.beginPath();
        ctx.moveTo(ex - 2, -11.5); ctx.lineTo(ex + 2, -8.5);
        ctx.moveTo(ex + 2, -11.5); ctx.lineTo(ex - 2, -8.5);
        ctx.stroke();
      });
    } else {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-4 + lx * 0.5, -10.5 + ly * 0.4, 2.8, 0, TAU);
      ctx.arc(4 + lx * 0.5, -10.5 + ly * 0.4, 2.8, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.arc(-4 + lx * 0.85, -10.5 + ly * 0.6, 1.55, 0, TAU);
      ctx.arc(4 + lx * 0.85, -10.5 + ly * 0.6, 1.55, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-4.6 + lx * 0.7, -11.3 + ly * 0.5, 0.65, 0, TAU);
      ctx.arc(3.4 + lx * 0.7, -11.3 + ly * 0.5, 0.65, 0, TAU);
      ctx.fill();
    }

    // Fatigue sweat drop
    if (fatigued && !downed) {
      const dy = -19 + ((time * 22) % 8);
      ctx.fillStyle = '#4fc3f7';
      ctx.beginPath();
      ctx.moveTo(11, dy - 4);
      ctx.quadraticCurveTo(14, dy, 11, dy + 2.5);
      ctx.quadraticCurveTo(8, dy, 11, dy - 4);
      ctx.fill();
    }

    // Mystic channeling aura when praying / opening chest / solving gate
    if (interacting && !downed) {
      ctx.strokeStyle = 'rgba(105, 240, 174, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 17 + Math.sin(time * 9) * 2.5, 0, TAU);
      ctx.stroke();
    }

    // Trapped cursed spirit chains
    if (trapped) {
      ctx.strokeStyle = '#ff6d00';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(0, 1, 15.5, 7, 0.25, 0, TAU);
      ctx.ellipse(0, 5, 14.5, 6.2, -0.25, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = '#ffd180';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.ellipse(0, 3, 15, 6.5, 0, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  // ==================== TERRIFYING HORROR WARDEN SPRITES ====================
  function drawWardenBody(ctx, wDef, opts) {
    const {
      facingX = 0, facingY = 1, animTime = 0,
      stunned = false, attackAnim = 0, rage = false
    } = opts;
    const ang = Math.atan2(facingY || 1, facingX || 0);
    const dir = facingX >= 0 ? 1 : -1;

    // Skeletal / Clawed Reaching Arms behind or beside body
    const reach = attackAnim > 0 ? 31 : (19 + Math.sin(animTime * 5.2) * 3.5);
    ctx.save();
    ctx.lineCap = 'round';
    [-1, 1].forEach((side) => {
      const a = ang + side * (attackAnim > 0 ? 0.35 : 0.62);
      const hx = Math.cos(a) * reach;
      const hy = Math.sin(a) * reach * 0.78 - 2;
      ctx.strokeStyle = wDef.id === 'co_hon' ? '#b8d0d0' : '#1b070a';
      ctx.lineWidth = wDef.id === 'ong_ke' ? 4.4 : 3.0;
      ctx.beginPath();
      ctx.moveTo(side * 9, -4);
      ctx.quadraticCurveTo(side * 19, -11, hx, hy);
      ctx.stroke();

      // Long razor claws / bony fingers
      ctx.strokeStyle = wDef.id === 'ma_troi' ? '#b2ff59' : '#e0d6d2';
      ctx.lineWidth = 1.5;
      for (let k = -1; k <= 1; k++) {
        const ca = a + k * 0.42;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx + Math.cos(ca) * 8.5, hy + Math.sin(ca) * 8.5);
        ctx.stroke();
      }
    });
    ctx.restore();

    if (wDef.id === 'co_hon') {
      // ===== CÔ HỒN ÁO TRẮNG: Blood-stained burial shroud, wild black hair, screaming abyssal mouth =====
      const wave1 = Math.sin(animTime * 6.5) * 3.2;
      const wave2 = Math.cos(animTime * 7.2) * 2.8;
      // Ragged ghostly white funerary shroud
      const robeGrad = ctx.createLinearGradient(0, -10, 0, 17);
      robeGrad.addColorStop(0, '#eef7f7');
      robeGrad.addColorStop(0.68, '#b8c9cb');
      robeGrad.addColorStop(1, '#5d141c'); // Blood-soaked tattered hem!
      ctx.fillStyle = robeGrad;
      ctx.strokeStyle = 'rgba(128, 222, 234, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-10, -7);
      ctx.lineTo(10, -7);
      ctx.lineTo(16 + wave1, 15);
      ctx.lineTo(9, 10);
      ctx.lineTo(4 + wave2 * 0.5, 17);
      ctx.lineTo(0, 11);
      ctx.lineTo(-5 - wave2 * 0.5, 17);
      ctx.lineTo(-10, 10);
      ctx.lineTo(-16 + wave2, 15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Creepy blood blotch on chest
      ctx.fillStyle = 'rgba(155, 8, 22, 0.52)';
      ctx.beginPath();
      ctx.ellipse(-2, 2, 4.5, 6.2, 0.25, 0, TAU);
      ctx.fill();

      // Creepy occasional head twitch tilt
      const twitch = Math.sin(animTime * 11.7) > 0.88 ? Math.sin(animTime * 47) * 0.34 : Math.sin(animTime * 2.2) * 0.08;
      ctx.save();
      ctx.translate(0, -12);
      ctx.rotate(twitch);

      // Whipping wild jet-black hair halo
      ctx.fillStyle = '#09080e';
      ctx.beginPath();
      ctx.ellipse(0, 2, 14.5, 16.5, 0, 0, TAU);
      ctx.fill();
      for (let i = -3; i <= 3; i++) {
        ctx.strokeStyle = '#09080e';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(i * 3.5, -3);
        ctx.quadraticCurveTo(i * 5 + Math.sin(animTime * 7 + i) * 3, 7, i * 6 + wave1 * 0.6, 14);
        ctx.stroke();
      }

      // Corpse-pale hollow face
      ctx.fillStyle = '#dce8e8';
      ctx.beginPath(); ctx.arc(0, 0, 10.2, 0, TAU); ctx.fill();

      // Hollow dark eye sockets
      ctx.fillStyle = '#120308';
      ctx.beginPath();
      ctx.ellipse(-4, -0.5, 3.2, 2.6, -0.15, 0, TAU);
      ctx.ellipse(4, -0.5, 3.2, 2.6, 0.15, 0, TAU);
      ctx.fill();

      // Gaping dark screaming mouth (widens terrifyingly on attack / rage!)
      const mouthH = (attackAnim > 0 || rage) ? 5.6 : (2.6 + Math.sin(animTime * 8) * 1.0);
      ctx.fillStyle = '#0c0004';
      ctx.beginPath();
      ctx.ellipse(0, 5.2, 3.2, mouthH, 0, 0, TAU);
      ctx.fill();
      // Blood tears beneath eyes
      ctx.fillStyle = 'rgba(180, 0, 20, 0.8)';
      ctx.fillRect(-4.6, 1.5, 1.3, 4.2);
      ctx.fillRect(3.4, 1.5, 1.3, 4.8);

      // Jagged hanging black hair strands across forehead
      ctx.fillStyle = '#08070d';
      ctx.beginPath();
      ctx.arc(0, -3, 11.2, Math.PI * 1.02, Math.PI * 1.98);
      ctx.lineTo(10, 4); ctx.lineTo(6, -3); ctx.lineTo(2, 5); ctx.lineTo(-1, -4); ctx.lineTo(-5, 4); ctx.lineTo(-10, 2);
      ctx.closePath();
      ctx.fill();

      // Piercing glowing crimson eyes
      const exOff = RN.clamp(facingX * 1.8, -1.8, 1.8);
      ctx.fillStyle = stunned ? '#ffeb3b' : '#ff1744';
      ctx.shadowColor = '#ff1744';
      ctx.shadowBlur = 9;
      ctx.beginPath();
      ctx.arc(-4 + exOff, -0.5, 2.1, 0, TAU);
      ctx.arc(4 + exOff, -0.5, 2.1, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.restore();
    } else if (wDef.id === 'ong_ke') {
      // ===== ÔNG KẸ GÁC ĐỀN: Towering Horned Executioner Demon, Chained Armor, Blood-Ember Club =====
      // Broad hulking dark body + tattered crimson mantle
      ctx.fillStyle = '#241210';
      ctx.strokeStyle = '#ff5722';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-15, -6);
      ctx.lineTo(15, -6);
      ctx.lineTo(18, 14);
      ctx.lineTo(6, 11);
      ctx.lineTo(0, 16);
      ctx.lineTo(-6, 11);
      ctx.lineTo(-18, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Rusted Ritual Chains across chest
      ctx.strokeStyle = '#9e8b7c';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(-12, -3); ctx.lineTo(12, 10);
      ctx.moveTo(12, -3); ctx.lineTo(-12, 10);
      ctx.stroke();
      ctx.setLineDash([]);

      // Massive Spiked Iron-Wood Execution Club dripping embers
      const swing = attackAnim > 0 ? Math.sin(attackAnim * 18) * 1.35 : Math.sin(animTime * 3) * 0.08;
      ctx.save();
      ctx.translate(15 * dir, 1);
      ctx.rotate(swing * dir);
      ctx.fillStyle = '#3e221b';
      ctx.strokeStyle = '#ffab40';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(-4, -22, 8, 27, 3.5); ctx.fill(); ctx.stroke();
      // Iron spikes along club
      ctx.fillStyle = '#e0e0e0';
      for (let sy = -19; sy <= -7; sy += 6) {
        ctx.beginPath();
        ctx.moveTo(-4, sy); ctx.lineTo(-8, sy - 2); ctx.lineTo(-4, sy + 2.5);
        ctx.moveTo(4, sy); ctx.lineTo(8, sy - 2); ctx.lineTo(4, sy + 2.5);
        ctx.fill();
      }
      ctx.restore();

      // Carved Cracked Crimson Demon Mask + Long Curved Bone Horns
      ctx.fillStyle = '#7b1f15';
      ctx.strokeStyle = '#1b0806';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, -12, 13, 0, TAU); ctx.fill(); ctx.stroke();

      // Curved jagged horns
      ctx.fillStyle = '#e8d5a8';
      ctx.strokeStyle = '#3e2723';
      ctx.lineWidth = 1.3;
      [-1, 1].forEach(s => {
        ctx.beginPath();
        ctx.moveTo(s * 8, -20);
        ctx.quadraticCurveTo(s * 18, -28, s * 13, -34);
        ctx.quadraticCurveTo(s * 11, -26, s * 3, -22);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      });

      // Jagged Fanged Grin on Demon Mask
      ctx.fillStyle = '#120302';
      ctx.beginPath();
      ctx.arc(0, -7.5, 7, 0.15, Math.PI - 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff3e0';
      for (let tx = -5; tx <= 5; tx += 3.3) {
        ctx.beginPath();
        ctx.moveTo(tx - 1.3, -7); ctx.lineTo(tx, -3.5); ctx.lineTo(tx + 1.3, -7);
        ctx.fill();
      }

      // Fierce glowing slit demon eyes
      const exOff = RN.clamp(facingX * 2, -2, 2);
      ctx.fillStyle = stunned ? '#ffeb3b' : '#ffea00';
      ctx.shadowColor = '#ff3d00';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(-8 + exOff, -15); ctx.lineTo(-2 + exOff, -12.5); ctx.lineTo(-7 + exOff, -10.5); ctx.closePath();
      ctx.moveTo(8 + exOff, -15); ctx.lineTo(2 + exOff, -12.5); ctx.lineTo(7 + exOff, -10.5); ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
    } else {
      // ===== MA TRƠI HUYẾT ĐÈN: Hollow-Faced Reaper Specter, Exposed Ribcage, Twin Skull Wisps =====
      // Shredded dark reaper cloak
      ctx.fillStyle = '#0e1324';
      ctx.strokeStyle = '#69f0ae';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-12, -9);
      ctx.lineTo(12, -9);
      ctx.lineTo(18 + Math.sin(animTime * 5) * 2.5, 15);
      ctx.lineTo(7, 10);
      ctx.lineTo(0, 17);
      ctx.lineTo(-7, 10);
      ctx.lineTo(-18 + Math.cos(animTime * 5) * 2.5, 15);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Glowing Ghostly Skeletal Ribcage peeking through torn cloak
      ctx.strokeStyle = 'rgba(178, 255, 89, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -4); ctx.lineTo(0, 8);
      for (let ry = -2; ry <= 6; ry += 3.5) {
        ctx.moveTo(-6, ry); ctx.quadraticCurveTo(0, ry - 1.5, 6, ry);
      }
      ctx.stroke();

      // Tall Pointed Reaper Hood
      ctx.fillStyle = '#121a30';
      ctx.strokeStyle = '#76ff03';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-13, -8);
      ctx.quadraticCurveTo(-8, -24, 0, -30);
      ctx.quadraticCurveTo(8, -24, 13, -8);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Pitch-Black Abyssal Hood Void
      ctx.fillStyle = '#030408';
      ctx.beginPath(); ctx.ellipse(0, -12, 8.8, 9.6, 0, 0, TAU); ctx.fill();

      // Hypnotic pinprick toxic-green/crimson eyes inside void
      const exOff = RN.clamp(facingX * 2, -2, 2);
      ctx.fillStyle = stunned ? '#ffeb3b' : '#76ff03';
      ctx.shadowColor = '#76ff03';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(-3.8 + exOff, -12, 2.3, 0, TAU);
      ctx.arc(3.8 + exOff, -12, 2.3, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ff1744';
      ctx.beginPath();
      ctx.arc(-3.8 + exOff, -12, 0.9, 0, TAU);
      ctx.arc(3.8 + exOff, -12, 0.9, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Twin Orbiting Ghostly Skull Wisps (Ma Trơi)
      for (let wi = 0; wi < 2; wi++) {
        const wa = animTime * 3.1 + wi * Math.PI;
        const lx = Math.cos(wa) * 20;
        const ly = -4 + Math.sin(wa * 1.4) * 7;
        const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, 14);
        lg.addColorStop(0, wi === 0 ? '#ccff90' : '#ff8a80');
        lg.addColorStop(0.45, wi === 0 ? 'rgba(118, 255, 3, 0.45)' : 'rgba(255, 23, 68, 0.4)');
        lg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = lg;
        ctx.beginPath(); ctx.arc(lx, ly, 14, 0, TAU); ctx.fill();
        ctx.fillStyle = wi === 0 ? '#76ff03' : '#ff1744';
        ctx.beginPath(); ctx.arc(lx, ly, 4.2, 0, TAU); ctx.fill();
      }
    }
  }

  function drawWardenSprite(ctx, wDef, x, y, opts) {
    const {
      facingX = 0, facingY = 1, animTime = 0,
      stunned = false, banished = false, ghostDash = false, attackAnim = 0, scale = 1,
      rage = false, compact = false
    } = opts || {};

    const hover = Math.sin(animTime * 4.5) * 4.0;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale * 1.18, scale * 1.18);
    if (ghostDash) ctx.globalAlpha *= 0.56;
    if (banished) ctx.globalAlpha *= 0.34;

    // 1. Creeping Abyssal Shadow Pool & Writhing Ink-Black Tentacles (full in-game mode)
    if (!compact) {
      const poolR = attackAnim > 0 ? 48 : 38;
      const pool = ctx.createRadialGradient(0, 8, 4, 0, 8, poolR);
      pool.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
      pool.addColorStop(0.55, wDef.id === 'ma_troi' ? 'rgba(12, 48, 16, 0.45)' : 'rgba(90, 0, 12, 0.48)');
      pool.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = pool;
      ctx.beginPath(); ctx.arc(0, 8, poolR, 0, TAU); ctx.fill();

      // 8 Writhing Black Smoke Tentacles curling out from under the ghost!
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const q = (i * TAU) / 8 + Math.sin(animTime * 1.6 + i) * 0.38;
        const len = 24 + Math.sin(animTime * 3.4 + i * 2.1) * 9 + (attackAnim > 0 ? 11 : 0);
        ctx.strokeStyle = 'rgba(8, 0, 5, 0.78)';
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(0, 5);
        ctx.quadraticCurveTo(
          Math.cos(q + 0.65) * len * 0.65,
          4 + Math.sin(q + 0.65) * len * 0.45,
          Math.cos(q) * len,
          7 + Math.sin(q) * len * 0.58
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    // Eerie Terror Aura Glow
    const aura = ctx.createRadialGradient(0, 4, 3, 0, 4, 28);
    aura.addColorStop(0, wDef.glow + '60');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(0, 4, 28, 0, TAU); ctx.fill();

    ctx.translate(0, -hover - 2);

    // 2. Creepy VHS Chromatic Glitch Ghost Echo (random unsettling double-image!)
    const glitchTrigger = !compact && !banished && (attackAnim > 0 || Math.sin(animTime * 13.3) > 0.84);
    if (glitchTrigger) {
      const gx = (Math.sin(animTime * 61) * 5.5);
      const gy = (Math.cos(animTime * 53) * 2.5);
      ctx.save();
      ctx.globalAlpha *= 0.36;
      ctx.translate(gx, gy);
      drawWardenBody(ctx, wDef, { facingX, facingY, animTime, stunned, attackAnim, rage });
      ctx.restore();
    }

    // 3. Main Terrifying Warden Body
    drawWardenBody(ctx, wDef, { facingX, facingY, animTime, stunned, attackAnim, rage });

    // 4. Triple Bloody Claw Slash Arc on Attack!
    if (attackAnim > 0) {
      const ang = Math.atan2(facingY || 1, facingX || 0);
      ctx.save();
      ctx.lineCap = 'round';
      for (let k = -1; k <= 1; k++) {
        ctx.strokeStyle = k === 0 ? 'rgba(255, 23, 68, 0.95)' : 'rgba(255, 138, 128, 0.72)';
        ctx.lineWidth = k === 0 ? 4.2 : 2.6;
        ctx.beginPath();
        ctx.arc(0, -2, 26 + k * 5.5, ang - 0.95, ang + 0.95);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. Stunned Exorcist Talisman Stars
    if (stunned || banished) {
      for (let i = 0; i < 4; i++) {
        const a = animTime * 7.5 + (i * TAU) / 4;
        ctx.fillStyle = '#ffeb3b';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 16, -28 + Math.sin(a) * 4.5, 2.9, 0, TAU);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  function renderRitualPortrait(canvas, kind, idOrAppearance, time = 0) {
    const ctx = canvas.getContext('2d');
    const D = RN.RitualData;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const cx = canvas.width / 2, cy = canvas.height / 2 + 8;

    const def = kind === 'warden'
      ? (D.WARDEN_BY_ID[idOrAppearance] || D.WARDENS[0])
      : ((typeof idOrAppearance === 'object' || (typeof idOrAppearance === 'string' && idOrAppearance.includes(',')))
        ? D.appearanceToVisualDef(idOrAppearance, 0)
        : (D.ROLE_BY_ID[idOrAppearance] || D.appearanceToVisualDef(null, 0)));
    const g = ctx.createRadialGradient(cx, cy - 6, 4, cx, cy - 6, canvas.width * 0.48);
    g.addColorStop(0, (kind === 'warden' ? def.glow : (def.color || '#ab47bc')) + '66');
    g.addColorStop(1, '#12101c');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy - 6, canvas.width * 0.46, 0, TAU); ctx.fill();

    if (kind === 'warden') {
      drawWardenSprite(ctx, def, cx, cy + 4, {
        facingX: Math.sin(time * 1.4) * 0.7,
        facingY: 0.25,
        animTime: time * 0.9,
        scale: canvas.width / 64,
        compact: true
      });
    } else {
      drawRitualRunnerSprite(ctx, def, cx, cy + 4, {
        facingX: Math.sin(time * 1.4) * 0.7,
        facingY: 0.25,
        moving: true,
        flashlightOn: true,
        animTime: time * 0.7,
        time,
        scale: canvas.width / 54
      });
    }
  }

  // ==================== MAIN 2-FLOOR 2.5D HORROR RENDERER ====================
  class RitualRenderer {
    constructor() {
      this.baseCanvases = [document.createElement('canvas'), document.createElement('canvas')];
      this.baseCtxs = this.baseCanvases.map(c => c.getContext('2d'));
      this.cachedKey = '';

      this.fogCanvas = document.createElement('canvas');
      this.fogCtx = this.fogCanvas.getContext('2d');

      this.weatherParts = [];
      this.weatherKey = '';
    }

    initWeather(theme) {
      const key = `${theme.id}_${theme.weather}`;
      if (this.weatherKey === key) return;
      this.weatherKey = key;
      const C = RN.RitualData.CFG;
      const count = theme.weather === 'storm' ? 75 : (theme.weather === 'snow' ? 60 : (theme.weather === 'mist' ? 24 : 38));
      this.weatherParts = [];
      for (let i = 0; i < count; i++) {
        this.weatherParts.push({
          x: Math.random() * C.VIEW_W,
          y: Math.random() * C.VIEW_H,
          s: 0.6 + Math.random() * 1.4,
          p: Math.random() * TAU
        });
      }
    }

    bakeBase(map) {
      const C = RN.RitualData.CFG;
      const T = RN.RitualData.TILES;
      const key = `${map.mapIdx}_${map.seed}`;
      if (this.cachedKey === key) return;
      this.cachedKey = key;

      const W = map.cols * C.TILE;
      const H = map.rows * C.TILE;
      const th = map.theme;
      const TILE = C.TILE;
      const floors = map.floors || [map.grid];

      for (let fl = 0; fl < floors.length; fl++) {
        const canvas = this.baseCanvases[fl];
        if (!canvas) continue;
        canvas.width = W;
        canvas.height = H;
        const ctx = this.baseCtxs[fl];
        const grid = floors[fl];
        const floorA = fl === 1 && th.f2FloorA ? th.f2FloorA : th.floorA;
        const floorB = fl === 1 && th.f2FloorB ? th.f2FloorB : th.floorB;
        const woodA = fl === 1 && th.f2WoodA ? th.f2WoodA : th.woodA;
        const woodB = fl === 1 && th.f2WoodB ? th.f2WoodB : th.woodB;
        const yardA = th.yardA;
        const yardB = th.yardB;
        const wallTop = fl === 1 && th.f2WallTop ? th.f2WallTop : th.wallTop;
        const wallFront = fl === 1 && th.f2WallFront ? th.f2WallFront : th.wallFront;
        const wallTrim = fl === 1 && th.f2WallTrim ? th.f2WallTrim : th.wallTrim;

        // 1. Floor Tiles + Architecture-Specific Textures
        for (let y = 0; y < map.rows; y++) {
          for (let x = 0; x < map.cols; x++) {
            const v = grid[y][x];
            const px = x * TILE, py = y * TILE;
            const checker = (x + y) % 2 === 0;
            if (v === T.WOOD) {
              ctx.fillStyle = checker ? woodA : woodB;
              ctx.fillRect(px, py, TILE, TILE);
              ctx.strokeStyle = 'rgba(0,0,0,0.26)';
              ctx.lineWidth = 1;
              if (th.decor === 'hotel' || th.decor === 'opera') {
                // Ornate runner border
                ctx.fillStyle = 'rgba(190, 45, 65, 0.14)';
                ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
              } else if (th.decor === 'hospital') {
                ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
              } else {
                ctx.beginPath();
                ctx.moveTo(px, py + TILE * 0.33); ctx.lineTo(px + TILE, py + TILE * 0.33);
                ctx.moveTo(px, py + TILE * 0.66); ctx.lineTo(px + TILE, py + TILE * 0.66);
                ctx.stroke();
              }
            } else if (v === T.COURTYARD) {
              ctx.fillStyle = checker ? yardA : yardB;
              ctx.fillRect(px, py, TILE, TILE);
              ctx.strokeStyle = 'rgba(0,0,0,0.22)';
              ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
              if (th.decor === 'factory' && (x + y) % 5 === 0) {
                ctx.fillStyle = 'rgba(255, 193, 7, 0.14)';
                ctx.fillRect(px + 2, py + TILE - 6, TILE - 4, 4);
              }
            } else {
              ctx.fillStyle = checker ? floorA : floorB;
              ctx.fillRect(px, py, TILE, TILE);
              if (th.decor === 'station' && fl === 0 && (y === 15 || y === 22)) {
                // Iron train tracks along station lanes!
                ctx.fillStyle = 'rgba(120, 100, 80, 0.38)';
                ctx.fillRect(px + 6, py + 4, 5, TILE - 8);
                ctx.fillRect(px + 26, py + 4, 5, TILE - 8);
                ctx.fillStyle = 'rgba(180, 195, 210, 0.35)';
                ctx.fillRect(px, py + 10, TILE, 3);
                ctx.fillRect(px, py + TILE - 13, TILE, 3);
              }
            }

            if (v === T.MUD) {
              ctx.fillStyle = th.mudColor;
              ctx.beginPath();
              ctx.ellipse(px + TILE / 2, py + TILE / 2, TILE * 0.44, TILE * 0.34, 0.2, 0, TAU);
              ctx.fill();
              ctx.fillStyle = th.weather === 'blood' ? 'rgba(220, 30, 50, 0.22)' : 'rgba(130, 185, 205, 0.18)';
              ctx.beginPath();
              ctx.ellipse(px + TILE * 0.42, py + TILE * 0.42, TILE * 0.18, TILE * 0.11, -0.2, 0, TAU);
              ctx.fill();
            }
          }
        }

        // 2. Ambient Floor Horror Decals (cracks, blood stains, ritual chalk, candles)
        const decals = map.decals && map.decals[fl] ? map.decals[fl] : [];
        for (const dc of decals) {
          const dx = dc.x * TILE, dy = dc.y * TILE;
          ctx.save();
          ctx.translate(dx, dy);
          ctx.rotate(dc.rot);
          ctx.scale(dc.scale, dc.scale);
          if (dc.kind === 'crack') {
            ctx.strokeStyle = 'rgba(0,0,0,0.42)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(-12, -3); ctx.lineTo(-3, 1); ctx.lineTo(5, -5); ctx.lineTo(13, 3);
            ctx.moveTo(-3, 1); ctx.lineTo(-7, 10);
            ctx.stroke();
          } else if (dc.kind === 'stain') {
            ctx.fillStyle = (th.weather === 'blood' || th.decor === 'hospital')
              ? 'rgba(120, 8, 18, 0.42)'
              : 'rgba(15, 10, 18, 0.34)';
            ctx.beginPath();
            ctx.ellipse(0, 0, 13, 8, 0.2, 0, TAU);
            ctx.ellipse(9, 4, 5, 3.5, -0.3, 0, TAU);
            ctx.fill();
          } else if (dc.kind === 'rune') {
            ctx.strokeStyle = 'rgba(210, 190, 150, 0.18)';
            ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.arc(0, 0, 11, 0, TAU); ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(-8, 0); ctx.lineTo(8, 0);
            ctx.moveTo(0, -8); ctx.lineTo(0, 8);
            ctx.stroke();
          } else if (dc.kind === 'candle') {
            ctx.fillStyle = '#d7ccc8';
            ctx.fillRect(-2, -3, 4, 6);
            ctx.fillStyle = 'rgba(255, 180, 60, 0.65)';
            ctx.beginPath(); ctx.arc(0, -5, 2.2, 0, TAU); ctx.fill();
          }
          ctx.restore();
        }

        // 3. 2.5D Extruded Walls
        const wallDepth = 13;
        for (let y = 0; y < map.rows; y++) {
          for (let x = 0; x < map.cols; x++) {
            if (grid[y][x] !== T.WALL) continue;
            const px = x * TILE, py = y * TILE;
            const hasWallBelow = y + 1 < map.rows && grid[y + 1][x] === T.WALL;

            if (!hasWallBelow) {
              ctx.fillStyle = 'rgba(0,0,0,0.36)';
              ctx.fillRect(px + 2, py + TILE, TILE, 8);
            }
            ctx.fillStyle = wallFront;
            ctx.fillRect(px, py + TILE - wallDepth, TILE, wallDepth);
            ctx.fillStyle = wallTop;
            ctx.fillRect(px, py - 4, TILE, TILE - wallDepth + 5);
            ctx.fillStyle = wallTrim;
            ctx.fillRect(px, py + TILE - wallDepth - 2, TILE, 2.5);
            ctx.fillStyle = 'rgba(255,255,255,0.08)';
            ctx.fillRect(px + 3, py - 2, TILE - 6, 4);

            // Architecture-specific rooftop accents
            if (th.decor === 'cemetery' && x > 1 && y > 1 && x < map.cols - 2 && y < map.rows - 2 && (x + y) % 3 === 0) {
              ctx.strokeStyle = 'rgba(220, 220, 225, 0.25)';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(px + TILE / 2, py + 4); ctx.lineTo(px + TILE / 2, py + 20);
              ctx.moveTo(px + TILE / 2 - 6, py + 10); ctx.lineTo(px + TILE / 2 + 6, py + 10);
              ctx.stroke();
            } else if (th.decor === 'forest' && x > 1 && y > 1 && x < map.cols - 2 && y < map.rows - 2) {
              ctx.fillStyle = 'rgba(120, 190, 95, 0.14)';
              ctx.beginPath(); ctx.arc(px + TILE / 2, py + 12, 14, 0, TAU); ctx.fill();
            }
          }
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
      this.initWeather(st.map.theme);

      const viewer = st.players[st.spectateSlot] || st.players[st.mySlot] || st.players[0];
      const self = st.players[st.mySlot] || st.players[0];
      const fl = (viewer && viewer.floor) || 0;
      const curGrid = (st.map.floors && st.map.floors[fl]) || st.map.grid;
      const curLanterns = Array.isArray(st.map.lanterns) && Array.isArray(st.map.lanterns[fl])
        ? st.map.lanterns[fl]
        : (Array.isArray(st.map.lanterns) && st.map.lanterns[0] && typeof st.map.lanterns[0].x === 'number' ? st.map.lanterns : []);

      ctx.save();
      ctx.fillStyle = '#06070d';
      ctx.fillRect(0, 0, VW, VH);

      const shakeX = st.shake > 0.2 ? (Math.random() - 0.5) * st.shake : 0;
      const shakeY = st.shake > 0.2 ? (Math.random() - 0.5) * st.shake : 0;
      const viewLeft = st.camX - VW / 2;
      const viewTop = st.camY - VH / 2;

      ctx.save();
      ctx.translate(-viewLeft + shakeX, -viewTop + shakeY);

      // 1. Baked 2.5D Base Floor & Walls for CURRENT FLOOR
      const baseCanvas = this.baseCanvases[fl] || this.baseCanvases[0];
      if (baseCanvas && baseCanvas.width > 0) {
        ctx.drawImage(baseCanvas, 0, 0);
      }

      // 2. Staircases (Floor 1 <-> Floor 2)
      if (st.map.stairs) {
        for (const s of st.map.stairs) {
          this.drawStaircase(ctx, s, fl, time);
        }
      }

      // 3. Exit Gates (Floor 0 only)
      if (fl === 0) {
        for (const g of st.map.gates) {
          const gx = g.gx * TILE, gy = g.gy * TILE;
          const w = TILE * 2, h = TILE;
          ctx.save();
          if (g.open) {
            const glow = ctx.createRadialGradient(g.x * TILE, g.y * TILE, 6, g.x * TILE, g.y * TILE, 78);
            glow.addColorStop(0, 'rgba(105, 240, 174, 0.90)');
            glow.addColorStop(1, 'rgba(105, 240, 174, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath(); ctx.arc(g.x * TILE, g.y * TILE, 78, 0, TAU); ctx.fill();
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
      }

      // 4. Pháp Sư Ward Circles (Upgraded Rotating Bagua Mystic Seal!)
      for (const wd of st.wards) {
        if ((wd.floor || 0) !== fl) continue;
        this.drawBaguaWard(ctx, wd.x * TILE, wd.y * TILE, wd.radius * TILE, time, wd.life / (wd.maxLife || 4.5));
      }

      // 5. Ông Kẹ Spirit Traps
      for (const tr of st.traps) {
        if ((tr.floor || 0) !== fl) continue;
        const tx = tr.x * TILE, ty = tr.y * TILE;
        const distV = Math.hypot(tr.x - viewer.x, tr.y - viewer.y);
        if (!viewer.isWarden && distV > 3.5) continue;
        ctx.save();
        ctx.globalAlpha = viewer.isWarden ? 0.94 : RN.clamp(1 - (distV - 1.6) / 1.9, 0.16, 0.78);
        ctx.strokeStyle = '#ff5722';
        ctx.fillStyle = 'rgba(255, 61, 0, 0.24)';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(tx, ty, 17, 0, TAU); ctx.fill(); ctx.stroke();
        // Sawtooth bone snare spikes
        ctx.strokeStyle = '#ffd54f';
        ctx.lineWidth = 1.6;
        for (let k = 0; k < 8; k++) {
          const a = (k * TAU) / 8 + time * 0.8;
          ctx.beginPath();
          ctx.moveTo(tx + Math.cos(a) * 16, ty + Math.sin(a) * 16);
          ctx.lineTo(tx + Math.cos(a) * 10, ty + Math.sin(a) * 10);
          ctx.stroke();
        }
        ctx.font = '16px "Segoe UI Emoji", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('🕸️', tx, ty);
        ctx.restore();
      }

      // 6. Hiding Wardrobe Closets (Tủ Gỗ Ẩn Thân — Current Floor!)
      if (st.map.closets) {
        for (const cl of st.map.closets) {
          if ((cl.floor || 0) !== fl) continue;
          this.drawCloset(ctx, cl, viewer, st, time);
        }
      }

      // 7. Chests (Rương Cổ — Current Floor)
      for (const ch of st.map.chests) {
        if ((ch.floor || 0) !== fl) continue;
        const cx = ch.x * TILE, cy = ch.y * TILE;
        ctx.save();
        if (!ch.opened) {
          const glow = 0.26 + Math.sin(time * 4.5 + ch.id) * 0.12;
          const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 26);
          cg.addColorStop(0, `rgba(255, 213, 79, ${glow.toFixed(2)})`);
          cg.addColorStop(1, 'rgba(255, 213, 79, 0)');
          ctx.fillStyle = cg;
          ctx.beginPath(); ctx.arc(cx, cy, 26, 0, TAU); ctx.fill();
        }
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath(); ctx.ellipse(cx, cy + 12, 16, 5, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = ch.opened ? '#36211c' : '#794d34';
        ctx.strokeStyle = ch.opened ? '#5d4037' : '#ffd54f';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(cx - 15, cy - 11, 30, 22, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = ch.opened ? '#1c120f' : '#ffca28';
        ctx.fillRect(cx - 15, cy - 2, 30, 3);
        ctx.fillRect(cx - 4, cy - 4, 8, 7);
        if (ch.opened && ch.respawnTimer > 0) {
          const totalCd = RN.RitualData.CFG.CHEST_RESPAWN_TIME || 40;
          const fillPct = RN.clamp(1 - ch.respawnTimer / totalCd, 0, 1);
          ctx.fillStyle = 'rgba(0,0,0,0.72)';
          ctx.beginPath(); ctx.roundRect(cx - 18, cy - 22, 36, 5, 2.5); ctx.fill();
          ctx.fillStyle = '#ffca28';
          ctx.beginPath(); ctx.roundRect(cx - 18, cy - 22, 36 * fillPct, 5, 2.5); ctx.fill();
          ctx.font = '800 9.5px "Baloo 2", sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 2.6;
          ctx.strokeStyle = 'rgba(0,0,0,0.9)';
          const cdTxt = `⏳${Math.ceil(ch.respawnTimer)}s`;
          ctx.strokeText(cdTxt, cx, cy - 25);
          ctx.fillStyle = '#ffe082';
          ctx.fillText(cdTxt, cx, cy - 25);
        }
        ctx.restore();
      }

      // 8. Ritual Altars (Current Floor)
      for (const al of st.map.altars) {
        if ((al.floor || 0) !== fl) continue;
        this.drawAltar(ctx, al, st.map.theme, time);
      }

      // 9. Ông Kẹ Demon Hunt Tether Beams (Multi-Boss aware!)
      for (const warden of st.players) {
        if (!warden.isWarden || warden.huntAuraTimer <= 0 || (warden.floor || 0) !== fl) continue;
        ctx.save();
        for (const r of st.players) {
          if (r.isWarden || r.status !== 'alive' || (r.floor || 0) !== fl || r.inCloset >= 0) continue;
          ctx.strokeStyle = 'rgba(255, 23, 68, 0.36)';
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(warden.x * TILE, warden.y * TILE - 18);
          ctx.lineTo(r.x * TILE, r.y * TILE - 6);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.restore();
      }

      // 10. Shockwave Rings (Current Floor)
      for (const r of st.rings) {
        if ((r.floor || 0) !== fl) continue;
        const prog = 1 - r.life / r.maxLife;
        const curR = RN.lerp(r.r0, r.r1, prog) * TILE;
        ctx.save();
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = RN.clamp((1 - prog) * 0.88, 0, 1);
        ctx.lineWidth = 3.8 * (1 - prog * 0.45);
        ctx.beginPath(); ctx.arc(r.x * TILE, r.y * TILE, Math.max(1, curR), 0, TAU); ctx.stroke();
        ctx.restore();
      }

      // 11. Players on CURRENT FLOOR (sorted by Y for true 2.5D overlap; skip hidden in closet)
      const sorted = st.players.filter(p => (p.floor || 0) === fl && p.status !== 'escaped' && p.status !== 'dead' && p.inCloset < 0)
        .sort((a, b) => a.y - b.y);
      for (const p of sorted) {
        this.drawRitualPlayer(ctx, p, viewer, st, time, curGrid);
      }

      // 12. Hiding Bushes OVER players (Floor 0 only)
      if (fl === 0) {
        const th = st.map.theme;
        for (let y = 1; y < st.map.rows - 1; y++) {
          for (let x = 1; x < st.map.cols - 1; x++) {
            if (curGrid[y][x] !== T.BUSH) continue;
            const bx = (x + 0.5) * TILE, by = (y + 0.5) * TILE;
            const viewerInside = Math.floor(viewer.x) === x && Math.floor(viewer.y) === y;
            ctx.save();
            ctx.globalAlpha = viewerInside ? 0.48 : 0.94;
            const sway = Math.sin(time * 2.2 + x + y) * 1.5;
            ctx.fillStyle = th.bushColor;
            ctx.beginPath();
            ctx.arc(bx - 10 + sway, by + 2, 13, 0, TAU);
            ctx.arc(bx + 10 - sway, by + 2, 13, 0, TAU);
            ctx.arc(bx, by - 7 + sway * 0.5, 15, 0, TAU);
            ctx.fill();
            ctx.fillStyle = th.bushHi;
            ctx.beginPath();
            ctx.arc(bx - 4, by - 10, 7, 0, TAU);
            ctx.arc(bx + 6, by - 4, 6, 0, TAU);
            ctx.fill();
            ctx.restore();
          }
        }
      }

      // 13. Projectiles (Current Floor)
      for (const pr of st.projectiles) {
        if ((pr.floor || 0) !== fl) continue;
        this.drawProjectile(ctx, pr, time);
      }

      // 14. Rich Skill & Attack VFX Overlays (Current Floor)
      if (st.skillFx && st.skillFx.length) {
        for (const fx of st.skillFx) {
          if ((fx.floor || 0) !== fl) continue;
          this.drawSkillFx(ctx, fx, time);
        }
      }

      // 15. Rich Typed Particles (Current Floor)
      for (const pt of st.particles) {
        if ((pt.floor || 0) !== fl) continue;
        this.drawParticle(ctx, pt, time);
      }

      // 16. Flickering Lantern Lights (Current Floor — SAFE ARRAY!)
      const lanternHex = st.map.theme.lanternColor || '#ff9e40';
      for (const ln of curLanterns) {
        const lx = ln.x * TILE, ly = ln.y * TILE;
        const flick = 0.85 + Math.sin(time * 7.2 + ln.phase) * 0.15;
        const r = 46 * flick;
        const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, r);
        g.addColorStop(0, lanternHex + '99');
        g.addColorStop(0.45, lanternHex + '33');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(lx, ly, r, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fffde7';
        ctx.beginPath(); ctx.arc(lx, ly, 2.5, 0, TAU); ctx.fill();
      }

      ctx.restore(); // End world-space transform

      // 17. Screen-space Weather Effects (Rain, Blood Embers, Snow, Spirit Wisps, Mist)
      this.drawWeatherOverlay(ctx, st, time, dt);

      // 18. FOG OF WAR + FLASHLIGHT CONE + LIGHTNING REVEAL
      this.drawFogOfWar(ctx, st, viewer, viewLeft, viewTop, time, fl, curLanterns);

      // 19. Map-Specific Hiding Spot Peek Overlay
      if (viewer && viewer.inCloset >= 0) {
        this.drawClosetPeekOverlay(ctx, VW, VH, viewer, st, time);
      }

      // 20. THROUGH-FOG X-RAY INDICATORS (Noise Pings, Captured/Downed SOS, Revealed Auras, Sense, Callouts)
      ctx.save();
      ctx.translate(-viewLeft + shakeX, -viewTop + shakeY);

      for (const np of st.noisePings) {
        const sameFl = (np.floor || 0) === fl;
        const prog = 1 - np.life / np.maxLife;
        const nx = np.x * TILE, ny = np.y * TILE;
        ctx.save();
        ctx.globalAlpha = RN.clamp((1 - prog) * (sameFl ? 1 : 0.45), 0, 1);
        ctx.strokeStyle = np.color;
        ctx.lineWidth = sameFl ? 3 : 2;
        if (!sameFl) ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.arc(nx, ny, 14 + prog * 52, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '800 12px "Baloo 2", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = np.color;
        ctx.fillText(np.label, nx, ny - 18 - prog * 12);
        ctx.restore();
      }

      for (const p of st.players) {
        if (p === viewer || p.status === 'escaped' || p.status === 'dead') continue;
        if (viewer.isWarden && p.inCloset >= 0) continue;
        const isCaptured = !viewer.isWarden && !p.isWarden && p.status === 'captured';
        const showDowned = !viewer.isWarden && !p.isWarden && p.status === 'downed';
        const showRevealed = p.revealedTimer > 0 && (p.isWarden !== viewer.isWarden);
        if (isCaptured || showDowned || showRevealed) {
          const sameFl = (p.floor || 0) === fl;
          const px = p.x * TILE, py = p.y * TILE;
          const pulse = 20 + Math.sin(time * 10) * 4;
          ctx.save();
          ctx.globalAlpha = sameFl ? 1 : 0.55;
          ctx.strokeStyle = isCaptured ? '#ff9100' : (showDowned ? '#ff5252' : '#ffd54f');
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 4]);
          ctx.beginPath(); ctx.arc(px, py - 4, pulse, 0, TAU); ctx.stroke();
          ctx.setLineDash([]);
          ctx.font = '800 12.5px "Baloo 2", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = isCaptured ? '#ffd180' : (showDowned ? '#ff8a80' : '#ffd54f');
          const flTag = sameFl ? '' : ` [T${(p.floor || 0) + 1}]`;
          const txt = isCaptured
            ? `⛓️ GIẢI CỨU ${p.name}${flTag} (${Math.ceil(p.captureTimer)}s)!`
            : (showDowned ? `🆘 CỨU ${p.name}${flTag} (${Math.ceil(p.bleedTimer)}s)` : `👁️ ${p.name}${flTag}`);
          ctx.fillText(txt, px, py - 30);
          ctx.restore();
        }
      }

      if (!viewer.isWarden && viewer.senseTimer > 0) {
        for (const ch of st.map.chests) {
          if (ch.opened || (ch.floor || 0) !== fl) continue;
          ctx.save();
          ctx.strokeStyle = ch.loot && ch.loot.kind === 'relic' ? '#ffd54f' : '#80deea';
          ctx.lineWidth = 2.2;
          const r = 17 + Math.sin(time * 8) * 3;
          ctx.beginPath();
          ctx.moveTo(ch.x * TILE, ch.y * TILE - r);
          ctx.lineTo(ch.x * TILE + r, ch.y * TILE);
          ctx.lineTo(ch.x * TILE, ch.y * TILE + r);
          ctx.lineTo(ch.x * TILE - r, ch.y * TILE);
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }
      }

      for (const c of st.callouts) {
        if ((c.floor || 0) !== fl) continue;
        const prog = 1 - c.life / c.maxLife;
        const alpha = prog < 0.7 ? 1 : (1 - prog) / 0.3;
        ctx.save();
        ctx.globalAlpha = RN.clamp(alpha, 0, 1);
        ctx.font = '800 14.5px "Baloo 2", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(10, 8, 16, 0.92)';
        const cy = c.y * TILE - prog * 36;
        ctx.strokeText(c.text, c.x * TILE, cy);
        ctx.fillStyle = c.color || '#ffd54f';
        ctx.fillText(c.text, c.x * TILE, cy);
        ctx.restore();
      }
      ctx.restore();

      // 21. Off-screen Edge Pointers (2-floor aware — points to Stairs when target is on other floor!)
      this.drawObjectiveArrows(ctx, st, viewer, viewLeft, viewTop, time, fl);

      // 22. Terrifying Horror Presence Screen FX (Heartbeat Blood Vignette + VHS Glitch + Phantom Eyes + Jumpscare)
      this.drawHorrorScreenFx(ctx, st, viewer, time);

      // 23. Floor Transition Flash + Mid-Match Map Shift Flash & Warning Banner + Top-Left Floor Badge
      if (viewer && viewer.floorFlash > 0) {
        ctx.save();
        ctx.fillStyle = `rgba(255, 240, 200, ${(viewer.floorFlash * 0.45).toFixed(3)})`;
        ctx.fillRect(0, 0, VW, VH);
        ctx.restore();
      }
      if (st.mapShiftFlash > 0.02) {
        ctx.save();
        ctx.fillStyle = `rgba(142, 36, 170, ${(st.mapShiftFlash * 0.62).toFixed(3)})`;
        ctx.fillRect(0, 0, VW, VH);
        ctx.restore();
      }
      if (st.shiftWarnTimer > 0 && st.phase === 'ritual' && !st.endgame) {
        ctx.save();
        const bw = 420, bh = 36, bx = (VW - bw) / 2, by = 14;
        const pulse = 0.8 + Math.sin(time * 12) * 0.2;
        ctx.fillStyle = `rgba(54, 14, 72, ${(0.88 * pulse).toFixed(2)})`;
        ctx.strokeStyle = '#e040fb';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 11); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f3e5f5';
        ctx.font = '800 13.5px "Baloo 2", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(`🌀 NỬA TRẬN — KHÔNG GIAN ĐỔI BẢN ĐỒ SAU ${Math.ceil(st.shiftWarnTimer)}s!`, VW / 2, by + bh / 2 + 0.5);
        ctx.restore();
      }
      this.drawFloorBadge(ctx, st, fl);

      // 24. Tactical 2-Floor Explored Minimap (Top-Right)
      this.drawMinimap(ctx, engine, viewer, time, fl);

      // 25. Bottom Action & Inventory HUD Bar
      this.drawBottomActionBar(ctx, engine, st, self, viewer);

      // 26. Home Sweet Home 3-Ring Green Zone Skill Check Overlay (Chests & Altars)
      if (engine.skillCheck && (engine.skillCheck.active || engine.skillCheck.resultTimer > 0)) {
        this.drawSkillCheckUI(ctx, engine, st, time);
      }

      // 26B. Exit Gate Connect-the-Dots Minigame Overlay (Progressive 3 Stages!)
      if (engine.gatePuzzle && engine.gatePuzzle.active) {
        this.drawGatePuzzleUI(ctx, engine, st, time);
      }

      // 27. Role Reveal Overlay
      if (st.phase === 'reveal') {
        this.drawRoleRevealOverlay(ctx, st, self);
      }

      ctx.restore();
    }

    drawStaircase(ctx, s, fl, time) {
      const TILE = RN.RitualData.CFG.TILE;
      const sx = s.x * TILE, sy = s.y * TILE;
      ctx.save();
      // Subtle warm glow around stair landing
      const g = ctx.createRadialGradient(sx, sy, 4, sx, sy, 34);
      g.addColorStop(0, 'rgba(255, 213, 79, 0.34)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx, sy, 34, 0, TAU); ctx.fill();

      // Staircase wood frame
      ctx.fillStyle = '#3e2723';
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.roundRect(sx - 20, sy - 20, 40, 40, 6); ctx.fill(); ctx.stroke();

      // 5 stepped planks with depth shading
      for (let i = 0; i < 5; i++) {
        const y = sy - 16 + i * 6.5;
        ctx.fillStyle = i % 2 === 0 ? '#6d4c41' : '#5d4037';
        ctx.fillRect(sx - 16, y, 32, 5.2);
      }

      // Animated up/down directional badge
      const bob = Math.sin(time * 5 + s.id) * 2;
      ctx.fillStyle = '#fff8e1';
      ctx.font = '800 11px "Baloo 2", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.88)';
      const lbl = fl === 0 ? '▲ LÊN T2' : '▼ XUỐNG T1';
      ctx.strokeText(lbl, sx, sy - 24 + bob);
      ctx.fillText(lbl, sx, sy - 24 + bob);
      ctx.restore();
    }

    drawCloset(ctx, cl, viewer, st, time) {
      const TILE = RN.RitualData.CFG.TILE;
      const cx = cl.x * TILE, cy = cl.y * TILE;
      const isMeInside = viewer && viewer.inCloset === cl.id;
      const occupied = cl.occupant >= 0;
      const style = cl.style || 'wardrobe';
      const hiStroke = isMeInside ? '#80deea' : null;

      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath(); ctx.ellipse(cx, cy + 16, 17, 6, 0, 0, TAU); ctx.fill();

      if (style === 'locker') {
        // Steel School / Factory / Station Locker
        ctx.fillStyle = '#455a64';
        ctx.strokeStyle = hiStroke || '#90a4ae';
        ctx.lineWidth = isMeInside ? 2.4 : 1.8;
        ctx.beginPath(); ctx.roundRect(cx - 14, cy - 20, 28, 36, 3); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#263238';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(cx, cy - 19); ctx.lineTo(cx, cy + 15); ctx.stroke();
        for (let sy = cy - 15; sy <= cy - 9; sy += 3) {
          ctx.fillStyle = '#1c252b';
          ctx.fillRect(cx - 11, sy, 8, 1.5);
          ctx.fillRect(cx + 3, sy, 8, 1.5);
        }
        ctx.fillStyle = '#cfd8dc';
        ctx.fillRect(cx - 3.5, cy - 2, 2, 6);
        ctx.fillRect(cx + 1.5, cy - 2, 2, 6);
      } else if (style === 'toilet') {
        // Tiled Bathroom / Restroom Stall
        ctx.fillStyle = '#cfd8dc';
        ctx.strokeStyle = hiStroke || '#78909c';
        ctx.lineWidth = isMeInside ? 2.4 : 1.8;
        ctx.beginPath(); ctx.roundRect(cx - 15, cy - 19, 30, 34, 3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#546e7a';
        ctx.fillRect(cx - 12, cy - 16, 24, 28);
        ctx.strokeStyle = '#eceff1';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(cx - 10, cy - 14, 20, 24);
        ctx.fillStyle = occupied ? '#ef5350' : '#69f0ae';
        ctx.beginPath(); ctx.arc(cx + 6, cy - 1, 2.3, 0, TAU); ctx.fill();
      } else if (style === 'curtain' || style === 'shrine_drape') {
        // Hospital Privacy Bed Curtain / Velvet Theater Drape / Gold Shrine Drape
        const isShrine = style === 'shrine_drape';
        const isHospital = st.map.theme && st.map.theme.arch === 'benh_vien';
        ctx.fillStyle = isShrine ? '#8e1922' : (isHospital ? '#4db6ac' : '#7b1fa2');
        ctx.strokeStyle = hiStroke || (isShrine ? '#ffd54f' : (isHospital ? '#b2dfdb' : '#f48fb1'));
        ctx.lineWidth = isMeInside ? 2.4 : 1.8;
        ctx.beginPath(); ctx.roundRect(cx - 15, cy - 18, 30, 33, 4); ctx.fill(); ctx.stroke();
        // Top curtain rod
        ctx.fillStyle = '#cfd8dc';
        ctx.fillRect(cx - 17, cy - 20, 34, 3.5);
        // Vertical pleated fabric folds
        ctx.strokeStyle = 'rgba(0,0,0,0.34)';
        ctx.lineWidth = 1.6;
        for (let fx = cx - 10; fx <= cx + 10; fx += 5) {
          ctx.beginPath();
          ctx.moveTo(fx, cy - 16);
          ctx.quadraticCurveTo(fx + Math.sin(time * 2.5 + fx) * 1.4, cy, fx, cy + 14);
          ctx.stroke();
        }
        if (isShrine) {
          ctx.fillStyle = '#ffd54f';
          ctx.fillRect(cx - 15, cy + 11, 30, 3);
        }
      } else if (style === 'medcabinet') {
        // White & Teal Hospital Medical Cabinet with Red Cross
        ctx.fillStyle = '#dce7eb';
        ctx.strokeStyle = hiStroke || '#4db6ac';
        ctx.lineWidth = isMeInside ? 2.4 : 1.8;
        ctx.beginPath(); ctx.roundRect(cx - 14, cy - 19, 28, 34, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#263238';
        ctx.fillRect(cx - 11, cy - 15, 22, 13);
        ctx.fillStyle = '#e53935';
        ctx.fillRect(cx - 2, cy - 13, 4, 9);
        ctx.fillRect(cx - 4.5, cy - 10.5, 9, 4);
        ctx.fillStyle = '#78909c';
        ctx.fillRect(cx - 10, cy + 3, 20, 2);
        ctx.fillRect(cx - 10, cy + 9, 20, 2);
      } else if (style === 'coffin') {
        // Cemetery Wooden Hexagonal Coffin
        ctx.fillStyle = '#3e2218';
        ctx.strokeStyle = hiStroke || '#a1887f';
        ctx.lineWidth = isMeInside ? 2.4 : 1.8;
        ctx.beginPath();
        ctx.moveTo(cx - 8, cy - 20);
        ctx.lineTo(cx + 8, cy - 20);
        ctx.lineTo(cx + 14, cy - 8);
        ctx.lineTo(cx + 10, cy + 16);
        ctx.lineTo(cx - 10, cy + 16);
        ctx.lineTo(cx - 14, cy - 8);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#ffd54f';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 12); ctx.lineTo(cx, cy + 5);
        ctx.moveTo(cx - 5, cy - 7); ctx.lineTo(cx + 5, cy - 7);
        ctx.stroke();
      } else if (style === 'stone_niche') {
        // Arched Mossy Stone Crypt / Citadel Alcove
        ctx.fillStyle = '#4e555e';
        ctx.strokeStyle = hiStroke || '#90a4ae';
        ctx.lineWidth = isMeInside ? 2.4 : 1.8;
        ctx.beginPath();
        ctx.arc(cx, cy - 6, 14, Math.PI, TAU);
        ctx.lineTo(cx + 14, cy + 15);
        ctx.lineTo(cx - 14, cy + 15);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#181c22';
        ctx.beginPath();
        ctx.arc(cx, cy - 5, 9, Math.PI, TAU);
        ctx.lineTo(cx + 9, cy + 14);
        ctx.lineTo(cx - 9, cy + 14);
        ctx.closePath();
        ctx.fill();
      } else if (style === 'crate') {
        // Heavy Industrial / Armory / Theater Wooden-Iron Crate
        ctx.fillStyle = '#6d4c41';
        ctx.strokeStyle = hiStroke || '#bcaaa4';
        ctx.lineWidth = isMeInside ? 2.4 : 1.8;
        ctx.beginPath(); ctx.roundRect(cx - 15, cy - 15, 30, 30, 3); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#3e2723';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 14, cy - 14); ctx.lineTo(cx + 14, cy + 14);
        ctx.moveTo(cx + 14, cy - 14); ctx.lineTo(cx - 14, cy + 14);
        ctx.stroke();
        ctx.strokeStyle = '#8d6e63';
        ctx.strokeRect(cx - 11, cy - 11, 22, 22);
      } else if (style === 'hollowtree') {
        // Sacred Forest Ancient Hollow Tree Trunk
        ctx.fillStyle = '#4e342e';
        ctx.strokeStyle = hiStroke || '#8d6e63';
        ctx.lineWidth = isMeInside ? 2.4 : 1.8;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 16, 18, 0, 0, TAU);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#17100c';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 2, 7.5, 11, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#2e7d32';
        ctx.beginPath();
        ctx.arc(cx - 9, cy - 14, 7, 0, TAU);
        ctx.arc(cx + 8, cy - 15, 6.5, 0, TAU);
        ctx.fill();
      } else if (style === 'tent') {
        // Forest Hunter Canvas A-Frame Tent
        ctx.fillStyle = '#556b2f';
        ctx.strokeStyle = hiStroke || '#c5e1a5';
        ctx.lineWidth = isMeInside ? 2.4 : 1.8;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 20);
        ctx.lineTo(cx + 17, cy + 14);
        ctx.lineTo(cx - 17, cy + 14);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#182112';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 4);
        ctx.lineTo(cx + 7, cy + 14);
        ctx.lineTo(cx - 7, cy + 14);
        ctx.closePath();
        ctx.fill();
      } else {
        // Antique Carved Wooden Wardrobe (Default)
        ctx.fillStyle = '#4a2c20';
        ctx.strokeStyle = hiStroke || '#8d6e63';
        ctx.lineWidth = isMeInside ? 2.4 : 1.8;
        ctx.beginPath(); ctx.roundRect(cx - 14, cy - 19, 28, 34, 4); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#26140d';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(cx, cy - 18); ctx.lineTo(cx, cy + 14); ctx.stroke();
        for (let sy = cy - 13; sy <= cy + 8; sy += 5) {
          ctx.strokeStyle = 'rgba(20, 10, 6, 0.72)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(cx - 11, sy); ctx.lineTo(cx - 3, sy);
          ctx.moveTo(cx + 3, sy); ctx.lineTo(cx + 11, sy);
          ctx.stroke();
        }
        ctx.fillStyle = '#ffd54f';
        ctx.beginPath();
        ctx.arc(cx - 2.5, cy, 1.8, 0, TAU);
        ctx.arc(cx + 2.5, cy, 1.8, 0, TAU);
        ctx.fill();
      }

      // Peeking eyes visible to occupant (or allies)
      if (isMeInside || (occupied && viewer && !viewer.isWarden)) {
        ctx.fillStyle = '#80deea';
        ctx.beginPath();
        ctx.arc(cx - 4.5, cy - 5, 1.7, 0, TAU);
        ctx.arc(cx + 4.5, cy - 5, 1.7, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    drawBaguaWard(ctx, wx, wy, rad, time, lifePct) {
      ctx.save();
      ctx.translate(wx, wy);
      ctx.globalAlpha = RN.clamp(lifePct * 2.5, 0, 1);

      const g = ctx.createRadialGradient(0, 0, rad * 0.1, 0, 0, rad);
      g.addColorStop(0, 'rgba(171, 71, 188, 0.28)');
      g.addColorStop(0.75, 'rgba(255, 213, 79, 0.14)');
      g.addColorStop(1, 'rgba(171, 71, 188, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, rad, 0, TAU); ctx.fill();

      // Rotating outer octagon & rune circle
      ctx.save();
      ctx.rotate(time * 0.9);
      ctx.strokeStyle = '#ce93d8';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(0, 0, rad, 0, TAU); ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 213, 79, 0.8)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8;
        const px = Math.cos(a) * rad * 0.92;
        const py = Math.sin(a) * rad * 0.92;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      // 8 Bagua trigram ticks around border
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8 + Math.PI / 8;
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = '#ffd54f';
        ctx.fillRect(-5, -rad * 0.86, 10, 2);
        ctx.fillRect(-5, -rad * 0.81, 4, 2);
        ctx.fillRect(1, -rad * 0.81, 4, 2);
        ctx.restore();
      }
      ctx.restore();

      // Counter-rotating inner Yin-Yang symbol
      ctx.save();
      ctx.rotate(-time * 1.4);
      ctx.font = '24px "Segoe UI Emoji", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255, 224, 130, 0.85)';
      ctx.fillText('☯', 0, 1);
      ctx.restore();
      ctx.restore();
    }

    drawAltar(ctx, al, theme, time) {
      const TILE = RN.RitualData.CFG.TILE;
      const ax = al.x * TILE, ay = al.y * TILE;
      const glowCol = al.done ? '#69f0ae' : (al.beingWorked ? '#ffd54f' : (theme.altarGlow || '#4fc3f7'));

      ctx.save();
      const auraR = al.done ? 50 : (36 + Math.sin(time * 5 + al.id) * 6);
      const ag = ctx.createRadialGradient(ax, ay, 4, ax, ay, auraR);
      ag.addColorStop(0, glowCol + '88');
      ag.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ag;
      ctx.beginPath(); ctx.arc(ax, ay, auraR, 0, TAU); ctx.fill();

      // Rotating arcane ground ring
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(time * (al.beingWorked ? 1.8 : 0.45));
      ctx.strokeStyle = glowCol + '99';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.arc(0, 0, 29, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Stone pedestal
      ctx.fillStyle = '#312536';
      ctx.strokeStyle = glowCol;
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(ax, ay, 20, 0, TAU); ctx.fill(); ctx.stroke();

      // 4 flickering corner ritual candles
      for (let i = 0; i < 4; i++) {
        const a = i * (Math.PI / 2) + Math.PI / 4;
        const cx = ax + Math.cos(a) * 23, cy = ay + Math.sin(a) * 23;
        ctx.fillStyle = al.done ? '#69f0ae' : '#ffab40';
        ctx.beginPath();
        ctx.arc(cx, cy, 2.8 + Math.sin(time * 12 + i) * 0.6, 0, TAU);
        ctx.fill();
      }

      if (al.progress > 0 && !al.done) {
        ctx.strokeStyle = '#ffd54f';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(ax, ay, 25, -Math.PI / 2, -Math.PI / 2 + TAU * al.progress);
        ctx.stroke();
      }

      ctx.font = '20px "Segoe UI Emoji", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(al.done ? '☯️' : '🕯️', ax, ay);

      ctx.font = '800 11px "Baloo 2", sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.9)';
      const lbl = al.done ? `✓ ${al.name}` : `${al.name} ${Math.round(al.progress * 100)}%`;
      ctx.strokeText(lbl, ax, ay + 35);
      ctx.fillStyle = al.done ? '#69f0ae' : '#e0f7fa';
      ctx.fillText(lbl, ax, ay + 35);
      ctx.restore();
    }

    drawProjectile(ctx, pr, time) {
      const TILE = RN.RitualData.CFG.TILE;
      const px = pr.x * TILE, py = pr.y * TILE;
      ctx.save();
      const g = ctx.createRadialGradient(px, py, 2, px, py, 22);
      g.addColorStop(0, pr.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, 22, 0, TAU); ctx.fill();

      ctx.translate(px, py);
      if (pr.kind === 'talisman') {
        ctx.rotate(time * 16);
        ctx.fillStyle = '#fff176';
        ctx.strokeStyle = '#d32f2f';
        ctx.lineWidth = 1.6;
        ctx.fillRect(-6, -10, 12, 20);
        ctx.strokeRect(-6, -10, 12, 20);
        ctx.strokeStyle = '#b71c1c';
        ctx.beginPath();
        ctx.moveTo(0, -7); ctx.lineTo(0, 7);
        ctx.moveTo(-3, -3); ctx.lineTo(3, -1);
        ctx.moveTo(-3, 2); ctx.lineTo(3, 4);
        ctx.stroke();
      } else if (pr.kind === 'fireball') {
        // Screaming spectral skull fireball
        ctx.fillStyle = '#b2ff59';
        ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fill();
        ctx.fillStyle = '#091206';
        ctx.beginPath();
        ctx.arc(-3, -1.5, 2, 0, TAU);
        ctx.arc(3, -1.5, 2, 0, TAU);
        ctx.ellipse(0, 3.5, 2.2, 2.6, 0, 0, TAU);
        ctx.fill();
      } else {
        ctx.rotate(time * 14);
        ctx.font = '18px "Segoe UI Emoji", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('🧨', 0, 0);
      }
      ctx.restore();
    }

    drawSkillFx(ctx, fx, time) {
      const TILE = RN.RitualData.CFG.TILE;
      const x = fx.x * TILE, y = fx.y * TILE;
      const prog = RN.clamp(1 - fx.life / (fx.maxLife || 0.5), 0, 1);
      const fade = 1 - prog;

      ctx.save();
      ctx.globalAlpha = fade;

      if (fx.kind === 'claw_slash') {
        ctx.translate(x, y);
        ctx.rotate(fx.ang || 0);
        ctx.lineCap = 'round';
        for (let k = -1; k <= 1; k++) {
          ctx.strokeStyle = k === 0 ? (fx.color || '#ff1744') : '#ff8a80';
          ctx.lineWidth = (k === 0 ? 5.5 : 3.2) * fade + 1;
          ctx.beginPath();
          ctx.arc(0, 0, (24 + prog * 28) + k * 7, -0.95, 0.95);
          ctx.stroke();
        }
      } else if (fx.kind === 'staff_sweep') {
        ctx.translate(x, y);
        ctx.rotate(fx.ang || 0);
        ctx.strokeStyle = '#ffd54f';
        ctx.lineWidth = 7 * fade + 1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, 26 + prog * 44, -1.15, 1.15);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5 * fade;
        ctx.beginPath();
        ctx.arc(0, 0, 30 + prog * 44, -0.9, 0.9);
        ctx.stroke();
      } else if (fx.kind === 'exorcist_charge') {
        ctx.translate(x, y);
        ctx.rotate(fx.ang || 0);
        const grad = ctx.createLinearGradient(0, 0, 85, 0);
        grad.addColorStop(0, 'rgba(255, 202, 40, 0)');
        grad.addColorStop(0.6, 'rgba(255, 179, 0, 0.78)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0.95)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(prog * 70 + 36, 0);
        ctx.lineTo(prog * 40 - 24, -22 * fade);
        ctx.lineTo(prog * 40 - 24, 22 * fade);
        ctx.closePath();
        ctx.fill();
      } else if (fx.kind === 'exorcist_stun') {
        ctx.translate(x, y);
        ctx.rotate(prog * 2.2);
        ctx.strokeStyle = '#ffeb3b';
        ctx.lineWidth = 3 * fade + 1;
        for (let i = 0; i < 8; i++) {
          const a = (i * TAU) / 8;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
          ctx.lineTo(Math.cos(a) * (24 + prog * 36), Math.sin(a) * (24 + prog * 36));
          ctx.stroke();
        }
      } else if (fx.kind === 'psychic_scan') {
        const curR = (0.3 + prog * (fx.r || 8)) * TILE;
        const sg = ctx.createRadialGradient(x, y, Math.max(1, curR - 36), x, y, curR);
        sg.addColorStop(0, 'rgba(79, 195, 247, 0)');
        sg.addColorStop(0.85, 'rgba(79, 195, 247, 0.35)');
        sg.addColorStop(1, 'rgba(128, 222, 234, 0.85)');
        ctx.fillStyle = sg;
        ctx.beginPath(); ctx.arc(x, y, curR, 0, TAU); ctx.fill();
      } else if (fx.kind === 'heal_mist') {
        const rad = (fx.r || 4.5) * TILE * (0.4 + prog * 0.6);
        const hg = ctx.createRadialGradient(x, y, 6, x, y, rad);
        hg.addColorStop(0, 'rgba(105, 240, 174, 0.38)');
        hg.addColorStop(0.65, 'rgba(38, 166, 154, 0.22)');
        hg.addColorStop(1, 'rgba(105, 240, 174, 0)');
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
      } else if (fx.kind === 'ghost_scream') {
        for (let k = 0; k < 3; k++) {
          const p2 = RN.clamp(prog - k * 0.14, 0, 1);
          if (p2 <= 0) continue;
          const rr = p2 * (fx.r || 9) * TILE;
          ctx.strokeStyle = k % 2 === 0 ? '#ff1744' : '#e0f7fa';
          ctx.lineWidth = (4 - k) * (1 - p2) + 1;
          ctx.beginPath();
          for (let a = 0; a <= 40; a++) {
            const th = (a / 40) * TAU;
            const jag = Math.sin(th * 12 + time * 24) * 6;
            const px = x + Math.cos(th) * (rr + jag);
            const py = y + Math.sin(th) * (rr + jag);
            if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
      } else if (fx.kind === 'demon_eye') {
        ctx.translate(x, y - 48);
        const sc = 0.7 + prog * 0.6;
        ctx.scale(sc, sc);
        ctx.fillStyle = '#ff1744';
        ctx.shadowColor = '#ff3d00';
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.moveTo(-28, 0);
        ctx.quadraticCurveTo(0, -18, 28, 0);
        ctx.quadraticCurveTo(0, 18, -28, 0);
        ctx.fill();
        ctx.fillStyle = '#120002';
        ctx.beginPath();
        ctx.ellipse(0, 0, 4.5, 12, 0, 0, TAU);
        ctx.fill();
        ctx.shadowBlur = 0;
      } else if (fx.kind === 'blackout_wave') {
        const rr = (1 - prog * 0.65) * (fx.r || 8) * TILE;
        ctx.strokeStyle = '#76ff03';
        ctx.fillStyle = 'rgba(2, 6, 4, 0.35)';
        ctx.lineWidth = 5 * fade;
        ctx.beginPath(); ctx.arc(x, y, Math.max(4, rr), 0, TAU); ctx.fill(); ctx.stroke();
      } else if (fx.kind === 'firecracker_boom') {
        const rr = (0.3 + prog * (fx.r || 3.2)) * TILE;
        for (let i = 0; i < 14; i++) {
          const a = (i * TAU) / 14 + prog * 0.5;
          ctx.strokeStyle = i % 2 === 0 ? '#ff5252' : '#ffea00';
          ctx.lineWidth = 3 * fade + 1;
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(a) * rr * 0.25, y + Math.sin(a) * rr * 0.25);
          ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
          ctx.stroke();
        }
      } else if (fx.kind === 'ghost_phase') {
        ctx.translate(x, y);
        ctx.rotate(fx.ang || 0);
        for (let k = 0; k < 3; k++) {
          const ox = -k * 16 - prog * 28;
          ctx.fillStyle = `rgba(128, 222, 234, ${((0.45 - k * 0.12) * fade).toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(ox, 0, 22 - k * 4, 14 - k * 2, 0, 0, TAU);
          ctx.fill();
        }
      } else if (fx.kind === 'ward_cast') {
        const rr = (0.25 + prog * (fx.r || 3.1)) * TILE;
        ctx.strokeStyle = '#ffd54f';
        ctx.lineWidth = 3.5 * fade + 1;
        ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.stroke();
        ctx.strokeStyle = '#ce93d8';
        ctx.lineWidth = 2.2 * fade + 0.5;
        ctx.setLineDash([7, 5]);
        ctx.beginPath(); ctx.arc(x, y, rr * 0.78, time * 2, time * 2 + TAU); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    drawParticle(ctx, pt, time) {
      const TILE = RN.RitualData.CFG.TILE;
      const px = pt.x * TILE, py = pt.y * TILE;
      const alpha = RN.clamp(pt.life / (pt.maxLife || 0.4), 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      if (pt.kind === 'plus') {
        const s = pt.size * 1.4;
        ctx.fillRect(px - s, py - s * 0.32, s * 2, s * 0.64);
        ctx.fillRect(px - s * 0.32, py - s, s * 0.64, s * 2);
      } else if (pt.kind === 'leaf') {
        ctx.translate(px, py);
        ctx.rotate(time * 5 + px);
        ctx.beginPath(); ctx.ellipse(0, 0, pt.size * 1.5, pt.size * 0.7, 0, 0, TAU); ctx.fill();
      } else if (pt.kind === 'spark') {
        const s = pt.size * 1.3;
        ctx.beginPath();
        ctx.moveTo(px, py - s); ctx.lineTo(px + s * 0.6, py);
        ctx.lineTo(px, py + s); ctx.lineTo(px - s * 0.6, py);
        ctx.closePath(); ctx.fill();
      } else if (pt.kind === 'rune') {
        ctx.translate(px, py);
        ctx.rotate(time * 8 + py);
        ctx.fillRect(-pt.size * 0.7, -pt.size * 1.2, pt.size * 1.4, pt.size * 2.4);
      } else if (pt.kind === 'smoke') {
        ctx.beginPath(); ctx.arc(px, py, pt.size * (1.8 - alpha * 0.7), 0, TAU); ctx.fill();
      } else if (pt.kind === 'blood') {
        ctx.beginPath(); ctx.ellipse(px, py, pt.size * 1.15, pt.size * 0.85, 0.3, 0, TAU); ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(px, py, pt.size, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }

    drawRitualPlayer(ctx, p, viewer, st, time, curGrid) {
      const D = RN.RitualData;
      const C = D.CFG;
      const TILE = C.TILE;
      const px = p.x * TILE, py = p.y * TILE;
      const isSelf = p === viewer;
      const dist = Math.hypot(p.x - viewer.x, p.y - viewer.y);
      const gx = RN.clamp(Math.floor(p.x), 0, C.COLS - 1);
      const gy = RN.clamp(Math.floor(p.y), 0, C.ROWS - 1);
      const inBush = curGrid && curGrid[gy] && curGrid[gy][gx] === D.TILES.BUSH;

      let alpha = 1;
      if (inBush && !isSelf && p.isWarden !== viewer.isWarden && p.revealedTimer <= 0) {
        if (dist > C.BUSH_HIDE_DIST) alpha = 0.06;
        else alpha = RN.lerp(0.95, 0.06, RN.clamp((dist - 1.1) / (C.BUSH_HIDE_DIST - 1.1), 0, 1));
      } else if (viewer.isWarden && !p.isWarden && p.revealedTimer <= 0 && !p.flashlightOn && dist > 4.4) {
        alpha = 0.55;
      }

      ctx.save();
      ctx.globalAlpha = alpha;

      // Motion afterimages
      if (p.trail && p.trail.length) {
        for (let i = 0; i < p.trail.length; i++) {
          ctx.save();
          ctx.globalAlpha = alpha * ((i + 1) / (p.trail.length + 1)) * 0.28;
          ctx.fillStyle = p.isWarden ? '#ff1744' : '#4fc3f7';
          ctx.beginPath(); ctx.arc(p.trail[i].x * TILE, p.trail[i].y * TILE - 4, 12, 0, TAU); ctx.fill();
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
          attackAnim: p.attackAnim,
          rage: st.endgame || p.huntAuraTimer > 0
        });
      } else {
        const visDef = D.appearanceToVisualDef ? D.appearanceToVisualDef(p.appearance, p.index) : (D.ROLE_BY_ID[p.roleId] || D.RUNNER_ROLES[0]);
        if (p.status === 'captured') {
          ctx.save();
          const sealR = 26 + Math.sin(time * 6) * 2.5;
          ctx.fillStyle = 'rgba(213, 0, 0, 0.24)';
          ctx.strokeStyle = '#ff5252';
          ctx.lineWidth = 2.6;
          ctx.setLineDash([6, 4]);
          ctx.beginPath(); ctx.arc(px, py + 4, sealR, time * 1.4, time * 1.4 + TAU); ctx.fill(); ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
        drawRitualRunnerSprite(ctx, visDef, px, py, {
          facingX: p.facingX,
          facingY: p.facingY,
          moving: p.moving,
          sprinting: p.sprinting || p.boostTimer > 0,
          flashlightOn: p.flashlightOn !== false,
          animTime: p.animTime,
          time,
          downed: p.status === 'downed',
          trapped: p.trappedTimer > 0 || p.status === 'captured',
          hurt: p.hurtFlash > 0,
          fatigued: p.fatigued,
          interacting: p.interactProg > 0
        });
        if (p.status === 'captured') {
          ctx.font = '18px "Segoe UI Emoji", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('⛓️', px, py - 30 + Math.sin(time * 7) * 2);
        }
      }

      // Crisp Non-Squashed HP Bar & Nameplate!
      if (alpha > 0.2) {
        const bw = 38, bh = 5;
        const barY = py + 21;
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.beginPath(); ctx.roundRect(px - bw / 2, barY, bw, bh, 2.5); ctx.fill();
        const hpPct = p.status === 'captured'
          ? RN.clamp(p.captureTimer / C.CAPTURE_SURVIVE_TIME, 0, 1)
          : (p.status === 'downed'
            ? RN.clamp(p.bleedTimer / C.BLEEDOUT_TIME, 0, 1)
            : RN.clamp(p.hp / p.maxHp, 0, 1));
        ctx.fillStyle = p.isWarden ? '#ff1744' : (p.status === 'captured' ? '#ff6d00' : (p.status === 'downed' ? '#ff9100' : (hpPct > 0.45 ? '#69f0ae' : '#ff5252')));
        ctx.beginPath(); ctx.roundRect(px - bw / 2, barY, bw * hpPct, bh, 2.5); ctx.fill();

        if (!p.isWarden && p.relic && p.status !== 'captured') {
          const rObj = D.RELICS.find(r => r.id === p.relic);
          if (rObj) {
            ctx.font = '15px "Segoe UI Emoji", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(rObj.icon, px, py - 32 + Math.sin(time * 6) * 2);
          }
        }

        ctx.font = '700 11px "Baloo 2", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.92)';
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
        ctx.beginPath(); ctx.roundRect(px - tw / 2, py - 54, tw, 22, 10); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1b1d29';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(txt, px, py - 43);
        ctx.restore();
      }

      ctx.restore();
    }

    drawWeatherOverlay(ctx, st, time, dt) {
      const C = RN.RitualData.CFG;
      const VW = C.VIEW_W, VH = C.VIEW_H;
      const weather = (st.map.theme && st.map.theme.weather) || 'mist';
      ctx.save();

      if (weather === 'storm') {
        ctx.strokeStyle = 'rgba(170, 210, 255, 0.34)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (const p of this.weatherParts) {
          p.x -= 170 * dt * p.s;
          p.y += 560 * dt * p.s;
          if (p.y > VH + 20) { p.y = -20; p.x = Math.random() * (VW + 120); }
          if (p.x < -30) p.x = VW + 30;
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - 6 * p.s, p.y + 18 * p.s);
        }
        ctx.stroke();
      } else if (weather === 'blood') {
        for (const p of this.weatherParts) {
          p.y -= 28 * dt * p.s;
          p.x += Math.sin(time * 1.8 + p.p) * 16 * dt;
          if (p.y < -10) { p.y = VH + 10; p.x = Math.random() * VW; }
          ctx.fillStyle = `rgba(255, 50, 70, ${(0.35 + Math.sin(time * 4 + p.p) * 0.25).toFixed(2)})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, 1.8 * p.s, 0, TAU); ctx.fill();
        }
      } else if (weather === 'snow') {
        for (const p of this.weatherParts) {
          p.y += 34 * dt * p.s;
          p.x += Math.sin(time * 1.4 + p.p) * 22 * dt;
          if (p.y > VH + 10) { p.y = -10; p.x = Math.random() * VW; }
          ctx.fillStyle = `rgba(220, 238, 255, ${(0.36 + p.s * 0.2).toFixed(2)})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, 1.7 * p.s, 0, TAU); ctx.fill();
        }
      } else if (weather === 'spirit') {
        for (const p of this.weatherParts) {
          p.y -= 14 * dt * p.s;
          p.x += Math.cos(time * 1.5 + p.p) * 20 * dt;
          if (p.y < -15) { p.y = VH + 15; p.x = Math.random() * VW; }
          const a = 0.25 + Math.sin(time * 3.5 + p.p) * 0.22;
          ctx.fillStyle = `rgba(105, 240, 174, ${a.toFixed(2)})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3.2 * p.s, 0, TAU); ctx.fill();
        }
      } else {
        // Classic haunted drifting mist wisps
        for (const p of this.weatherParts) {
          p.x += 18 * dt * p.s;
          if (p.x > VW + 90) p.x = -90;
          ctx.fillStyle = 'rgba(180, 195, 215, 0.045)';
          ctx.beginPath(); ctx.ellipse(p.x, p.y, 68 * p.s, 22 * p.s, 0, 0, TAU); ctx.fill();
        }
      }
      ctx.restore();
    }

    drawFogOfWar(ctx, st, viewer, viewLeft, viewTop, time, fl, curLanterns) {
      const D = RN.RitualData;
      const C = D.CFG;
      const VW = C.VIEW_W, VH = C.VIEW_H;
      const TILE = C.TILE;

      if (this.fogCanvas.width !== VW || this.fogCanvas.height !== VH) {
        this.fogCanvas.width = VW;
        this.fogCanvas.height = VH;
      }
      const fctx = this.fogCtx;

      fctx.globalCompositeOperation = 'source-over';
      fctx.clearRect(0, 0, VW, VH);
      const blackout = !viewer.isWarden && st.blackoutTimer > 0;
      // Lightning flash briefly lowers storm darkness dramatically!
      const lightningLift = st.lightning > 0.05 ? st.lightning * 0.58 : 0;
      fctx.fillStyle = blackout ? 'rgba(3, 3, 9, 0.96)' : (st.map.theme.fogColor || 'rgba(7,8,15,0.90)');
      fctx.globalAlpha = RN.clamp(1 - lightningLift, 0.32, 1);
      fctx.fillRect(0, 0, VW, VH);
      fctx.globalAlpha = 1;

      fctx.globalCompositeOperation = 'destination-out';

      const vx = viewer.x * TILE - viewLeft;
      const vy = viewer.y * TILE - viewTop;

      const flashlightActive = viewer.isWarden || (viewer.flashlightOn !== false && !blackout);
      let baseVis = viewer.isWarden ? C.VISION_WARDEN : C.VISION_RUNNER;
      if (blackout) baseVis *= 0.45;
      else if (!viewer.isWarden && viewer.flashlightOn === false) baseVis *= 0.54;
      if (viewer.status === 'downed') baseVis *= 0.62;
      if (viewer.inCloset >= 0) baseVis *= 0.78;
      const visPx = baseVis * TILE;

      const aura = fctx.createRadialGradient(vx, vy, visPx * 0.22, vx, vy, visPx);
      aura.addColorStop(0, 'rgba(0,0,0,1)');
      aura.addColorStop(0.68, 'rgba(0,0,0,0.78)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      fctx.fillStyle = aura;
      fctx.beginPath(); fctx.arc(vx, vy, visPx, 0, TAU); fctx.fill();

      // Directional Flashlight / Spirit Vision Cone (ONLY when Flashlight is ON or viewer is Warden!)
      if (flashlightActive && viewer.inCloset < 0) {
        const ang = Math.atan2(viewer.facingY, viewer.facingX);
        const range = (viewer.isWarden ? C.FLASHLIGHT_RANGE * 0.95 : C.FLASHLIGHT_RANGE) * TILE;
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

      // Soft mysterious glow around Altars on current floor
      for (const al of st.map.altars) {
        if ((al.floor || 0) !== fl) continue;
        const ax = al.x * TILE - viewLeft, ay = al.y * TILE - viewTop;
        const r = al.done ? 95 : 70;
        const ag = fctx.createRadialGradient(ax, ay, 4, ax, ay, r);
        ag.addColorStop(0, 'rgba(0,0,0,0.66)');
        ag.addColorStop(1, 'rgba(0,0,0,0)');
        fctx.fillStyle = ag;
        fctx.beginPath(); fctx.arc(ax, ay, r, 0, TAU); fctx.fill();
      }

      // Soft guide glow around Staircases so players always recognize floor transitions
      if (st.map.stairs) {
        for (const s of st.map.stairs) {
          const sx = s.x * TILE - viewLeft, sy = s.y * TILE - viewTop;
          const sg = fctx.createRadialGradient(sx, sy, 4, sx, sy, 58);
          sg.addColorStop(0, 'rgba(0,0,0,0.52)');
          sg.addColorStop(1, 'rgba(0,0,0,0)');
          fctx.fillStyle = sg;
          fctx.beginPath(); fctx.arc(sx, sy, 58, 0, TAU); fctx.fill();
        }
      }

      // Open/Endgame Gates glow (Floor 0)
      if (st.endgame && fl === 0) {
        for (const g of st.map.gates) {
          const gx = g.x * TILE - viewLeft, gy = g.y * TILE - viewTop;
          const gg = fctx.createRadialGradient(gx, gy, 8, gx, gy, 115);
          gg.addColorStop(0, 'rgba(0,0,0,0.85)');
          gg.addColorStop(1, 'rgba(0,0,0,0)');
          fctx.fillStyle = gg;
          fctx.beginPath(); fctx.arc(gx, gy, 115, 0, TAU); fctx.fill();
        }
      }

      // Flickering oil lanterns punch tiny warm holes (Current Floor!)
      for (const ln of curLanterns) {
        const lx = ln.x * TILE - viewLeft, ly = ln.y * TILE - viewTop;
        if (lx < -80 || ly < -80 || lx > VW + 80 || ly > VH + 80) continue;
        const r = 46 + Math.sin(time * 6 + ln.phase) * 5;
        const lg = fctx.createRadialGradient(lx, ly, 2, lx, ly, r);
        lg.addColorStop(0, 'rgba(0,0,0,0.52)');
        lg.addColorStop(1, 'rgba(0,0,0,0)');
        fctx.fillStyle = lg;
        fctx.beginPath(); fctx.arc(lx, ly, r, 0, TAU); fctx.fill();
      }

      fctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(this.fogCanvas, 0, 0);

      // Brief cool-blue lightning flash sheen across screen
      if (st.lightning > 0.08) {
        ctx.save();
        ctx.fillStyle = `rgba(200, 225, 255, ${(st.lightning * 0.22).toFixed(3)})`;
        ctx.fillRect(0, 0, VW, VH);
        ctx.restore();
      }
    }

    drawClosetPeekOverlay(ctx, VW, VH, viewer, st, time) {
      const cl = st && st.map && st.map.closets && st.map.closets[viewer.inCloset];
      const style = (cl && cl.style) || 'wardrobe';
      const propName = (cl && cl.name) || 'Chỗ Trốn';
      const propIcon = (cl && cl.icon) || '🚪';

      ctx.save();
      if (style === 'curtain' || style === 'shrine_drape' || style === 'tent') {
        // Vertical draped curtain edges framing the center peep gap!
        ctx.fillStyle = style === 'shrine_drape' ? 'rgba(65, 10, 14, 0.86)' : (style === 'tent' ? 'rgba(26, 36, 18, 0.86)' : 'rgba(18, 48, 46, 0.82)');
        ctx.fillRect(0, 0, VW * 0.28, VH);
        ctx.fillRect(VW * 0.72, 0, VW * 0.28, VH);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        for (let i = 0; i < 4; i++) {
          ctx.fillRect(i * (VW * 0.07), 0, 14, VH);
          ctx.fillRect(VW - (i + 1) * (VW * 0.07), 0, 14, VH);
        }
      } else if (style === 'hollowtree' || style === 'stone_niche') {
        // Irregular organic tunnel vignette framing
        const g = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.22, VW / 2, VH / 2, VW * 0.56);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(0.55, 'rgba(14, 12, 10, 0.76)');
        g.addColorStop(1, 'rgba(8, 6, 5, 0.96)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, VW, VH);
      } else {
        // Horizontal wooden / steel locker / toilet stall slats!
        ctx.fillStyle = (style === 'locker' || style === 'medcabinet' || style === 'toilet')
          ? 'rgba(16, 24, 30, 0.76)'
          : 'rgba(14, 8, 5, 0.72)';
        const slats = 7;
        const slatH = VH / slats;
        for (let i = 0; i < slats; i++) {
          ctx.fillRect(0, i * slatH, VW, slatH * 0.42);
        }
        ctx.fillStyle = 'rgba(10, 12, 16, 0.84)';
        ctx.fillRect(0, 0, 88, VH);
        ctx.fillRect(VW - 88, 0, 88, VH);
      }

      const warn = viewer.closetTimer > 16;
      ctx.font = '800 14px "Baloo 2", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = warn ? '#ff8a80' : '#80deea';
      const msg = warn
        ? `😮‍💨 Đang ngạt thở trong ${propName} — sắp phát ra tiếng động!`
        : `${propIcon} Đang ẩn thân trong ${propName} • Bấm [F] hoặc [Space] để bước ra`;
      ctx.fillText(msg, VW / 2, 46 + (warn ? Math.sin(time * 16) * 2 : 0));
      ctx.restore();
    }

    drawHorrorScreenFx(ctx, st, viewer, time) {
      const C = RN.RitualData.CFG;
      const VW = C.VIEW_W, VH = C.VIEW_H;

      // 1. Heartbeat Terror Blood Vignette + VHS Glitch when Warden approaches!
      if (st.tension > 0.05 && (st.phase === 'ritual' || st.phase === 'endgame')) {
        const beat = 0.68 + Math.sin(time * (7 + st.tension * 12)) * 0.32;
        const alpha = st.tension * 0.62 * beat;
        ctx.save();
        const grad = ctx.createRadialGradient(VW / 2, VH / 2, VH * (0.38 - st.tension * 0.10), VW / 2, VH / 2, VW * 0.60);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.7, `rgba(110, 0, 12, ${(alpha * 0.45).toFixed(3)})`);
        grad.addColorStop(1, `rgba(175, 0, 18, ${alpha.toFixed(3)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, VW, VH);

        // VHS Static Glitch Bars when Warden is dangerously close!
        if (!viewer.isWarden && st.tension > 0.46) {
          const intensity = (st.tension - 0.46) / 0.54;
          const bars = Math.ceil(3 + intensity * 7);
          for (let i = 0; i < bars; i++) {
            const gy = ((Math.sin(time * 43 + i * 19.7) * 0.5 + 0.5) * VH);
            const gh = 1.5 + (i % 3) * 1.4;
            ctx.fillStyle = i % 2 === 0
              ? `rgba(255, 25, 55, ${(intensity * 0.24).toFixed(3)})`
              : `rgba(140, 240, 255, ${(intensity * 0.14).toFixed(3)})`;
            ctx.fillRect(0, gy, VW, gh);
          }

          // Creepy glowing red phantom eyes blinking in dark corner at extreme terror!
          if (st.tension > 0.74 && Math.sin(time * 7.3) > 0.55) {
            const ex = Math.sin(time * 1.3) > 0 ? 78 : VW - 78;
            const ey = 128;
            ctx.fillStyle = `rgba(255, 23, 68, ${(intensity * 0.75).toFixed(2)})`;
            ctx.shadowColor = '#ff1744';
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.ellipse(ex - 11, ey, 5.5, 2.5, 0.15, 0, TAU);
            ctx.ellipse(ex + 11, ey, 5.5, 2.5, -0.15, 0, TAU);
            ctx.fill();
            ctx.shadowBlur = 0;
          }
        }
        ctx.restore();
      }

      // 2. Brief Dramatic Jumpscare / Hit / Closet-Drag Flash!
      if (st.horrorFlash > 0.04 && !viewer.isWarden) {
        ctx.save();
        const a = RN.clamp(st.horrorFlash, 0, 1);
        ctx.fillStyle = st.horrorKind === 'blackout'
          ? `rgba(8, 22, 10, ${(a * 0.55).toFixed(3)})`
          : `rgba(140, 0, 15, ${(a * 0.44).toFixed(3)})`;
        ctx.fillRect(0, 0, VW, VH);

        if (st.horrorKind === 'closet' || st.horrorKind === 'scream') {
          // Terrifying giant phantom crimson eyes flash across center-top!
          ctx.globalAlpha = a * 0.72;
          ctx.fillStyle = '#ff1744';
          ctx.shadowColor = '#ff1744';
          ctx.shadowBlur = 24;
          ctx.beginPath();
          ctx.ellipse(VW / 2 - 72, VH / 2 - 60, 26, 10, 0.14, 0, TAU);
          ctx.ellipse(VW / 2 + 72, VH / 2 - 60, 26, 10, -0.14, 0, TAU);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
        ctx.restore();
      }
    }

    drawFloorBadge(ctx, st, fl) {
      const th = st.map.theme;
      ctx.save();
      const bx = 12, by = 12, bw = 205, bh = 32;
      ctx.fillStyle = 'rgba(12, 14, 24, 0.84)';
      ctx.strokeStyle = fl === 1 ? '#ffd54f' : 'rgba(128, 222, 234, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 10); ctx.fill(); ctx.stroke();
      ctx.font = '800 12.5px "Baloo 2", sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = fl === 1 ? '#ffd54f' : '#e0f7fa';
      const floorText = fl === 1 ? '🪜 TẦNG 2' : '🏚️ TẦNG 1';
      ctx.fillText(`${floorText} • ${th.weatherBadge || '🌫️ Sương Mù'}`, bx + 11, by + bh / 2 + 0.5);
      ctx.restore();
    }

    drawObjectiveArrows(ctx, st, viewer, viewLeft, viewTop, time, fl) {
      const C = RN.RitualData.CFG;
      const TILE = C.TILE;
      const VW = C.VIEW_W, VH = C.VIEW_H;
      const targets = [];
      let needOtherFloor = false;

      if (st.endgame) {
        if (fl === 0) {
          st.map.gates.forEach(g => targets.push({ x: g.x, y: g.y, color: '#69f0ae', icon: '🚪' }));
        } else {
          needOtherFloor = true;
        }
      } else {
        st.map.altars.filter(a => !a.done).forEach(a => {
          if ((a.floor || 0) === fl) targets.push({ x: a.x, y: a.y, color: '#4fc3f7', icon: '🕯️' });
          else needOtherFloor = true;
        });
      }
      if (!viewer.isWarden) {
        st.players.filter(p => !p.isWarden && (p.status === 'downed' || p.status === 'captured')).forEach(p => {
          if ((p.floor || 0) === fl) {
            targets.push({ x: p.x, y: p.y, color: p.status === 'captured' ? '#ff9100' : '#ff5252', icon: p.status === 'captured' ? '⛓️' : '🆘' });
          } else {
            needOtherFloor = true;
          }
        });
      }

      // If there's an objective on the OTHER floor, guide player toward nearest staircase!
      if (needOtherFloor && st.map.stairs && st.map.stairs.length) {
        let nearS = st.map.stairs[0], bestD = 1e9;
        for (const s of st.map.stairs) {
          const d = Math.hypot(s.x - viewer.x, s.y - viewer.y);
          if (d < bestD) { bestD = d; nearS = s; }
        }
        targets.push({ x: nearS.x, y: nearS.y, color: '#ffd54f', icon: fl === 0 ? '🪜' : '⬇️' });
      }

      for (const tg of targets) {
        const sx = tg.x * TILE - viewLeft;
        const sy = tg.y * TILE - viewTop;
        if (sx > 30 && sx < VW - 30 && sy > 30 && sy < VH - 70) continue;
        const ang = Math.atan2(sy - VH / 2, sx - VW / 2);
        const ex = RN.clamp(VW / 2 + Math.cos(ang) * (VW * 0.45), 34, VW - 34);
        const ey = RN.clamp(VH / 2 + Math.sin(ang) * (VH * 0.41), 46, VH - 94);

        ctx.save();
        ctx.translate(ex, ey);
        const pulse = 1 + Math.sin(time * 7) * 0.1;
        ctx.scale(pulse, pulse);
        ctx.fillStyle = 'rgba(14, 16, 28, 0.88)';
        ctx.strokeStyle = tg.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, 0, 15, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.font = '14px "Segoe UI Emoji", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(tg.icon, 0, 1);
        ctx.restore();
      }
    }

    drawMinimap(ctx, engine, viewer, time, fl) {
      const st = engine.state;
      const C = RN.RitualData.CFG;
      const T = RN.RitualData.TILES;
      const scale = 3.1;
      const mw = Math.round(C.COLS * scale);
      const mh = Math.round(C.ROWS * scale);
      const mx = C.VIEW_W - mw - 14;
      const my = 12;
      const curGrid = (st.map.floors && st.map.floors[fl]) || st.map.grid;
      const expFloor = engine.explored && engine.explored[fl] ? engine.explored[fl] : null;

      ctx.save();
      ctx.fillStyle = 'rgba(10, 12, 22, 0.84)';
      ctx.strokeStyle = fl === 1 ? 'rgba(255, 213, 79, 0.72)' : 'rgba(128, 222, 234, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(mx - 4, my - 4, mw + 8, mh + 20, 10); ctx.fill(); ctx.stroke();

      for (let y = 0; y < C.ROWS; y++) {
        const expRow = expFloor && expFloor[y];
        for (let x = 0; x < C.COLS; x++) {
          const explored = expRow ? expRow[x] : 0;
          if (!explored && !viewer.isWarden) continue;
          const v = curGrid[y][x];
          if (v === T.WALL) ctx.fillStyle = explored ? '#5c4b51' : '#2c2530';
          else if (v === T.WOOD) ctx.fillStyle = explored ? '#3d302a' : '#1b161b';
          else ctx.fillStyle = explored ? '#242938' : '#121520';
          ctx.fillRect(mx + x * scale, my + y * scale, scale, scale);
        }
      }

      // Staircases (bright gold diamonds)
      if (st.map.stairs) {
        for (const s of st.map.stairs) {
          ctx.fillStyle = '#ffd54f';
          ctx.fillRect(mx + s.x * scale - 2.2, my + s.y * scale - 2.2, 4.4, 4.4);
        }
      }

      // Altars (solid on current floor, hollow ring on other floor!)
      for (const al of st.map.altars) {
        const sameFl = (al.floor || 0) === fl;
        const ax = mx + al.x * scale, ay = my + al.y * scale;
        if (sameFl) {
          ctx.fillStyle = al.done ? '#69f0ae' : '#4fc3f7';
          ctx.beginPath(); ctx.arc(ax, ay, 3.6, 0, TAU); ctx.fill();
        } else {
          ctx.strokeStyle = al.done ? '#69f0ae' : '#4fc3f7';
          ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(ax, ay, 3.6, 0, TAU); ctx.stroke();
        }
      }

      // Gates (Endgame, Floor 0)
      if (st.endgame && fl === 0) {
        for (const g of st.map.gates) {
          ctx.fillStyle = g.open ? '#69f0ae' : '#ffd54f';
          ctx.fillRect(mx + g.gx * scale - 1, my + g.gy * scale - 1, scale * 2 + 2, scale + 2);
        }
      }

      // Noise pings
      for (const np of st.noisePings) {
        ctx.strokeStyle = np.color;
        ctx.lineWidth = (np.floor || 0) === fl ? 1.8 : 1.0;
        ctx.beginPath(); ctx.arc(mx + np.x * scale, my + np.y * scale, 5 + Math.sin(time * 12) * 2, 0, TAU); ctx.stroke();
      }

      // Players on minimap (never reveal closet runners to Warden!)
      for (const p of st.players) {
        if (p.status === 'escaped' || p.status === 'dead') continue;
        if (viewer.isWarden && p !== viewer && p.inCloset >= 0) continue;
        const show = (p === viewer) || (!viewer.isWarden && !p.isWarden) || p.revealedTimer > 0;
        if (!show) continue;
        const sameFl = (p.floor || 0) === fl;
        ctx.globalAlpha = sameFl ? 1 : 0.45;
        ctx.fillStyle = p === viewer ? '#ffd54f' : (p.isWarden ? '#ff1744' : ((p.status === 'downed' || p.status === 'captured') ? '#ff9100' : '#80deea'));
        ctx.beginPath(); ctx.arc(mx + p.x * scale, my + p.y * scale, p === viewer ? 3.8 : 2.8, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Footer caption inside minimap
      ctx.fillStyle = '#cfd8dc';
      ctx.font = '800 10px "Baloo 2", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Bản Đồ ${fl === 1 ? 'TẦNG 2' : 'TẦNG 1'} • 🟨 Cầu Thang`, mx + mw / 2, my + mh + 11);
      ctx.restore();
    }

    drawBottomActionBar(ctx, engine, st, self, viewer) {
      const D = RN.RitualData;
      const C = D.CFG;
      const VW = C.VIEW_W, VH = C.VIEW_H;

      const scOpen = (engine.skillCheck && engine.skillCheck.active) || (engine.gatePuzzle && engine.gatePuzzle.active);
      if (!scOpen && self && self.interactLabel && (st.phase === 'ritual' || st.phase === 'endgame')) {
        const pw = 420, ph = 38, px = (VW - pw) / 2, py = VH - 116;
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

      if (self && (self.status === 'escaped' || self.status === 'dead')) {
        ctx.save();
        const bw = 390, bh = 36, bx = (VW - bw) / 2, by = VH - 60;
        ctx.fillStyle = 'rgba(16, 18, 30, 0.88)';
        ctx.strokeStyle = self.status === 'escaped' ? '#69f0ae' : '#ff5252';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 12); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = '800 14px "Baloo 2", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(
          self.status === 'escaped'
            ? `🎉 Bạn đã thoát hiểm! Đang xem ${viewer.name} (Tab đổi)`
            : `💀 Bạn đã bị phong ấn! Đang quan sát ${viewer.name} (Tab đổi)`,
          VW / 2, by + bh / 2
        );
        ctx.restore();
        return;
      }

      if (!self) return;

      const bw = 668, bh = 60, bx = (VW - bw) / 2, by = VH - bh - 10;
      ctx.save();
      ctx.fillStyle = 'rgba(14, 16, 28, 0.90)';
      ctx.strokeStyle = self.isWarden ? 'rgba(255, 82, 82, 0.65)' : 'rgba(128, 222, 234, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 14); ctx.fill(); ctx.stroke();

      ctx.font = '800 11.5px "Baloo 2", sans-serif';
      ctx.fillStyle = '#ff8a80';
      ctx.textAlign = 'left';
      const statusTag = self.isWarden
        ? `🔥 Cấp ${st.completedAltars || 0}/5 • 🩸 Hút Máu`
        : (self.sprinting ? '⚡ Chạy [Shift]' : '🚶 Đi bộ');
      ctx.fillText(`❤️ ${Math.ceil(self.hp)}/${self.maxHp} • ${statusTag}`, bx + 12, by + 18);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.roundRect(bx + 12, by + 24, 152, 8, 4); ctx.fill();
      ctx.fillStyle = self.isWarden ? '#ff5252' : '#69f0ae';
      ctx.beginPath(); ctx.roundRect(bx + 12, by + 24, 152 * RN.clamp(self.hp / self.maxHp, 0, 1), 8, 4); ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.roundRect(bx + 12, by + 39, 152, 7, 3.5); ctx.fill();
      ctx.fillStyle = self.fatigued ? '#ff5252' : '#4fc3f7';
      ctx.beginPath(); ctx.roundRect(bx + 12, by + 39, 152 * RN.clamp(self.stamina / C.STAMINA_MAX, 0, 1), 7, 3.5); ctx.fill();

      const drawSlot = (sx, sw, title, sub, ready, accent) => {
        ctx.fillStyle = ready ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.4)';
        ctx.strokeStyle = ready ? accent : 'rgba(255,255,255,0.2)';
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.roundRect(sx, by + 7, sw, 46, 10); ctx.fill(); ctx.stroke();
        ctx.fillStyle = ready ? '#ffffff' : '#90a4ae';
        ctx.font = '800 11.5px "Baloo 2", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(title, sx + sw / 2, by + 24, sw - 10);
        ctx.fillStyle = ready ? accent : '#78909c';
        ctx.font = '700 10.5px "Baloo 2", sans-serif';
        ctx.fillText(sub, sx + sw / 2, by + 41, sw - 10);
      };

      const drawItemSlot = (sx, sw, keyTag, itemObj, emptyTitle, emptySub) => {
        if (!itemObj) {
          drawSlot(sx, sw, emptyTitle, emptySub, false, '#90a4ae');
          return;
        }
        const accent = itemObj.color || '#ffd54f';
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(sx, by + 7, sw, 46, 10); ctx.fill(); ctx.stroke();

        // Big visual function icon badge on left
        const iconCx = sx + 22, iconCy = by + 30;
        ctx.fillStyle = 'rgba(10, 12, 22, 0.78)';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(iconCx, iconCy, 15, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.font = '16px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(itemObj.icon, iconCx, iconCy + 1);
        ctx.textBaseline = 'alphabetic';

        // Key badge pill at top-right
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.beginPath(); ctx.roundRect(sx + sw - 28, by + 10, 23, 14, 4); ctx.fill();
        ctx.fillStyle = '#ffe082';
        ctx.font = '800 9.5px "Baloo 2", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(keyTag, sx + sw - 16.5, by + 20.5);

        // Function title & concise effect
        const tx = sx + 42;
        const maxTitleW = sw - 74;
        const maxSubW = sw - 48;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 11.5px "Baloo 2", sans-serif';
        ctx.fillText(itemObj.name, tx, by + 25, maxTitleW);
        ctx.fillStyle = accent;
        ctx.font = '700 10px "Baloo 2", sans-serif';
        ctx.fillText(itemObj.shortDesc || itemObj.desc || '', tx, by + 42, maxSubW);
      };

      if (self.isWarden) {
        const wDef = D.WARDEN_BY_ID[self.wardenId] || D.WARDENS[0];
        const curDmg = wDef.attackDmg + (st.completedAltars || 0) * 3;
        drawSlot(bx + 174, 156, `[Space/Click] Đánh`, self.attackCd <= 0.05 ? `${curDmg} DMG • Hút máu` : `${self.attackCd.toFixed(1)}s`, self.attackCd <= 0.05, '#ff5252');
        drawSlot(bx + 338, 156, `[E] ${wDef.skill1Icon} ${wDef.skill1Name.slice(0, 12)}`, self.skill1Cd <= 0.05 ? 'Sẵn sàng!' : `Hồi ${self.skill1Cd.toFixed(1)}s`, self.skill1Cd <= 0.05, '#ffd54f');
        drawSlot(bx + 502, 156, `[R] ${wDef.skill2Icon} ${wDef.skill2Name.slice(0, 12)}`, self.skill2Cd <= 0.05 ? 'Sẵn sàng!' : `Hồi ${self.skill2Cd.toFixed(1)}s`, self.skill2Cd <= 0.05, '#ce93d8');
      } else {
        const relicObj = self.relic ? D.RELICS.find(r => r.id === self.relic) : null;
        const g1 = self.gear ? D.GEAR_ITEMS[self.gear] : null;
        const g2 = self.gear2 ? D.GEAR_ITEMS[self.gear2] : null;
        drawItemSlot(bx + 174, 156, 'E', g1, '[E] Ô Đồ 1', 'Ấn F mở Rương Cổ');
        drawItemSlot(bx + 338, 156, g2 ? 'Q' : 'F', g2 || relicObj, '[Q/Space] Ô Đồ 2', 'Trống');
        const flOn = self.flashlightOn !== false;
        drawSlot(
          bx + 502,
          156,
          `[T / R-Click] Đèn Pin`,
          flOn ? (relicObj ? `🔦 BẬT • ${relicObj.icon} +25%` : '🔦 ĐANG BẬT') : '🌑 TẮT (Ẩn Thân)',
          flOn,
          flOn ? '#fff59d' : '#80deea'
        );
      }

      ctx.restore();
    }

    drawRoleRevealOverlay(ctx, st, self) {
      const D = RN.RitualData;
      const C = D.CFG;
      const VW = C.VIEW_W, VH = C.VIEW_H;
      const wardens = st.players.filter(p => p.isWarden);
      const wMain = wardens[0] || st.players[st.wardenSlot];
      const wDefSelf = D.WARDEN_BY_ID[self.wardenId] || D.WARDENS[0];
      const wardenLine = wardens.map(w => {
        const wd = D.WARDEN_BY_ID[w.wardenId] || D.WARDENS[0];
        return `${w.name} (${wd.name})`;
      }).join(' & ');

      ctx.save();
      ctx.fillStyle = 'rgba(6, 7, 14, 0.85)';
      ctx.fillRect(0, 0, VW, VH);

      const boxW = 690, boxH = 294, bx = (VW - boxW) / 2, by = (VH - boxH) / 2;
      ctx.fillStyle = 'rgba(20, 18, 32, 0.96)';
      ctx.strokeStyle = self.isWarden ? '#ff1744' : '#4fc3f7';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(bx, by, boxW, boxH, 22); ctx.fill(); ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd54f';
      ctx.font = '800 16px "Baloo 2", sans-serif';
      ctx.fillText(`🎲 ${st.runnerCount || 4}v${st.wardenCount || 1} (2 TẦNG) • ${st.map.theme.icon} ${st.map.theme.name.toUpperCase()} (${st.map.theme.weatherBadge})`, VW / 2, by + 36);

      ctx.fillStyle = self.isWarden ? '#ff5252' : '#69f0ae';
      ctx.font = '800 31px "Baloo 2", sans-serif';
      ctx.fillText(
        self.isWarden ? `👻 BẠN LÀ ÁC LINH: ${wDefSelf.name.toUpperCase()}` : `🏃 BẠN LÀ PHE CHẠY (${self.name.toUpperCase()})`,
        VW / 2, by + 90
      );

      ctx.fillStyle = '#e0e6f0';
      ctx.font = '700 14.5px "Baloo 2", sans-serif';
      ctx.fillText(
        self.isWarden
          ? `Đánh hút máu & mạnh dần theo số Nghi Lễ! [Space] đánh • [E]/[R] chiêu • [Shift] chạy nhanh • [F] thang/kiểm tra chỗ trốn`
          : `Ấn [F] mở ngay Rương Cổ • Làm 5 Tế Đàn • Nối mạch mở Cổng! [Shift] chạy nhanh • [T] bật/tắt đèn pin`,
        VW / 2, by + 134
      );

      ctx.fillStyle = '#b0bec5';
      ctx.font = '600 13px "Baloo 2", sans-serif';
      ctx.fillText(`🌀 Nửa trận đấu bản đồ sẽ tự động biến đổi sang địa điểm mới! ${st.map.theme.subtitle || ''}`, VW / 2, by + 164);

      ctx.fillStyle = '#ffab91';
      ctx.font = '700 15px "Baloo 2", sans-serif';
      ctx.fillText(`🔥 Phe Đuổi ván này: ${wardenLine || (wMain && wMain.name) || 'Ác Linh'}`, VW / 2, by + 200);

      const sec = Math.max(1, Math.ceil(st.revealTimer));
      ctx.fillStyle = '#ffd54f';
      ctx.font = '800 28px "Baloo 2", sans-serif';
      ctx.fillText(`Bắt đầu sau ${sec}...`, VW / 2, by + 254);

      ctx.restore();
    }

    // ==================== CONNECT-THE-DOTS EXIT GATE PUZZLE UI ====================
    drawGatePuzzleUI(ctx, engine, st, time) {
      const gp = engine.gatePuzzle;
      if (!gp || !gp.active) return;
      const C = RN.RitualData.CFG;
      const VW = C.VIEW_W, VH = C.VIEW_H;
      const totalStages = C.GATE_PUZZLE_STAGES || 3;

      ctx.save();
      ctx.fillStyle = 'rgba(5, 7, 14, 0.72)';
      ctx.fillRect(0, 0, VW, VH);

      const modalW = 470, modalH = 528;
      const mx = Math.round((VW - modalW) / 2);
      const my = Math.round((VH - modalH) / 2 - 14);

      // Modal Card
      ctx.fillStyle = 'rgba(18, 22, 34, 0.97)';
      ctx.strokeStyle = '#69f0ae';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.roundRect(mx, my, modalW, modalH, 20); ctx.fill(); ctx.stroke();

      // Header Title
      const stageNames = ['Dễ', 'Trung Bình', 'Khó'];
      let donePairs = 0;
      for (let i = 0; i < gp.pairs.length; i++) {
        if (engine.isGatePairComplete(gp, i)) donePairs++;
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = '#69f0ae';
      ctx.font = '800 17px "Baloo 2", sans-serif';
      ctx.fillText(`🔌 NỐI MẠCH CỔNG THOÁT • VÒNG ${gp.stage + 1}/${totalStages}`, mx + 20, my + 32);

      ctx.fillStyle = '#b0bec5';
      ctx.font = '700 13px "Baloo 2", sans-serif';
      ctx.fillText(`Lưới ${gp.size}×${gp.size} (${stageNames[gp.stage] || 'Khó'}) • Đã nối: ${donePairs}/${gp.pairs.length} cặp màu`, mx + 20, my + 54);

      // Stage step pills
      for (let s = 0; s < totalStages; s++) {
        const px = mx + modalW - 92 + s * 24;
        const py = my + 24;
        ctx.fillStyle = s < gp.stage ? '#69f0ae' : (s === gp.stage ? '#ffd54f' : 'rgba(255,255,255,0.16)');
        ctx.beginPath(); ctx.arc(px, py, 7, 0, TAU); ctx.fill();
      }

      // Square Board Area
      const boardSize = 360;
      const bx = Math.round(mx + (modalW - boardSize) / 2);
      const by = my + 72;
      gp.boardRect = { x: bx, y: by, w: boardSize, h: boardSize };
      const cell = boardSize / gp.size;

      // Board background (clean bright slate contrast so colored pipes & dots pop!)
      ctx.fillStyle = '#f5f6fa';
      ctx.strokeStyle = '#cfd8dc';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(bx, by, boardSize, boardSize, 12); ctx.fill(); ctx.stroke();

      // Soft tinted cell fills along drawn paths
      for (let idx = 0; idx < gp.paths.length; idx++) {
        const path = gp.paths[idx];
        const col = gp.pairs[idx].color;
        ctx.fillStyle = col + '2b';
        for (const [cx, cy] of path) {
          ctx.fillRect(bx + cx * cell + 1, by + cy * cell + 1, cell - 2, cell - 2);
        }
      }

      // Crisp grid lines
      ctx.strokeStyle = 'rgba(120, 134, 156, 0.35)';
      ctx.lineWidth = 1.4;
      for (let i = 1; i < gp.size; i++) {
        ctx.beginPath();
        ctx.moveTo(bx + i * cell, by); ctx.lineTo(bx + i * cell, by + boardSize);
        ctx.moveTo(bx, by + i * cell); ctx.lineTo(bx + boardSize, by + i * cell);
        ctx.stroke();
      }

      // Draw Connecting Pipes (rounded thick smooth lines!)
      for (let idx = 0; idx < gp.paths.length; idx++) {
        const path = gp.paths[idx];
        if (!path || path.length < 2) continue;
        const col = gp.pairs[idx].color;
        ctx.save();
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(14, cell * 0.32);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let k = 0; k < path.length; k++) {
          const px = bx + (path[k][0] + 0.5) * cell;
          const py = by + (path[k][1] + 0.5) * cell;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // Active dragging head halo (just like Flow Free!)
        if (gp.activePair === idx) {
          const tail = path[path.length - 1];
          const tx = bx + (tail[0] + 0.5) * cell;
          const ty = by + (tail[1] + 0.5) * cell;
          ctx.fillStyle = col + '44';
          ctx.beginPath(); ctx.arc(tx, ty, cell * 0.48 + Math.sin(time * 10) * 3, 0, TAU); ctx.fill();
        }
        ctx.restore();
      }

      // Draw Endpoint Dots
      for (let idx = 0; idx < gp.pairs.length; idx++) {
        const pr = gp.pairs[idx];
        const done = engine.isGatePairComplete(gp, idx);
        const dotR = Math.max(13, cell * 0.33);
        [pr.a, pr.b].forEach(([cx, cy]) => {
          const dx = bx + (cx + 0.5) * cell;
          const dy = by + (cy + 0.5) * cell;
          ctx.save();
          if (done) {
            ctx.shadowColor = pr.color;
            ctx.shadowBlur = 12;
          }
          ctx.fillStyle = pr.color;
          ctx.beginPath(); ctx.arc(dx, dy, dotR, 0, TAU); ctx.fill();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = done ? '#ffffff' : 'rgba(255,255,255,0.55)';
          ctx.lineWidth = done ? 2.6 : 1.5;
          ctx.stroke();
          // Subtle glossy highlight on dot
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.beginPath(); ctx.arc(dx - dotR * 0.28, dy - dotR * 0.28, dotR * 0.28, 0, TAU); ctx.fill();
          ctx.restore();
        });
      }

      // Action Buttons Row (Reset & Close)
      const btnY = by + boardSize + 18;
      const btnH = 38;
      const resetRect = { x: bx, y: btnY, w: 168, h: btnH };
      const closeRect = { x: bx + boardSize - 168, y: btnY, w: 168, h: btnH };
      gp.resetBtnRect = resetRect;
      gp.closeBtnRect = closeRect;

      const drawBtn = (r, text, bg, stroke, fg) => {
        ctx.fillStyle = bg;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 10); ctx.fill(); ctx.stroke();
        ctx.fillStyle = fg;
        ctx.font = '800 13.5px "Baloo 2", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(text, r.x + r.w / 2, r.y + r.h / 2 + 0.5);
      };
      drawBtn(resetRect, '🔄 Xếp Lại Mạch', 'rgba(255, 213, 79, 0.14)', '#ffd54f', '#ffe082');
      drawBtn(closeRect, '✕ Đóng [Esc]', 'rgba(255, 82, 82, 0.14)', '#ff5252', '#ff8a80');

      // Footer Hint
      ctx.textAlign = 'center';
      ctx.fillStyle = '#cfd8dc';
      ctx.font = '700 12px "Baloo 2", sans-serif';
      ctx.fillText('Kéo chuột / chạm nối các chấm cùng màu không cắt nhau • WASD để bỏ chạy ngay!', mx + modalW / 2, btnY + btnH + 20);

      // Stage Clear Banner
      if (gp.solvedBannerTimer > 0 && gp.solvedText) {
        ctx.save();
        ctx.globalAlpha = RN.clamp(gp.solvedBannerTimer, 0, 1);
        ctx.fillStyle = 'rgba(20, 62, 38, 0.94)';
        ctx.strokeStyle = '#69f0ae';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(bx + 16, by + boardSize / 2 - 24, boardSize - 32, 48, 12); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#a7ffeb';
        ctx.font = '800 15px "Baloo 2", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(gp.solvedText, bx + boardSize / 2, by + boardSize / 2);
        ctx.restore();
      }

      ctx.restore();
    }

    drawSkillCheckUI(ctx, engine, st, time) {
      const sc = engine.skillCheck;
      const C = RN.RitualData.CFG;
      const VW = C.VIEW_W, VH = C.VIEW_H;
      const centerX = VW / 2;
      const centerY = VH - 190;

      ctx.save();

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

      const ribGrad = ctx.createLinearGradient(centerX - 240, centerY, centerX + 240, centerY);
      ribGrad.addColorStop(0, 'rgba(6, 10, 14, 0)');
      ribGrad.addColorStop(0.2, 'rgba(6, 10, 14, 0.80)');
      ribGrad.addColorStop(0.8, 'rgba(6, 10, 14, 0.80)');
      ribGrad.addColorStop(1, 'rgba(6, 10, 14, 0)');
      ctx.fillStyle = ribGrad;
      ctx.fillRect(centerX - 240, centerY - 56, 480, 112);

      const spMult = sc.speedMult || 1.0;
      const spColor = spMult >= 1.65 ? '#ff5252' : (spMult >= 1.3 ? '#ffd54f' : '#69f0ae');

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

      // Live progressive speed pill on top-right of ribbon
      ctx.save();
      const pillW = 114, pillH = 22, pillX = centerX + 126, pillY = centerY - 78;
      ctx.fillStyle = 'rgba(14, 18, 28, 0.88)';
      ctx.strokeStyle = spColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.roundRect(pillX, pillY, pillW, pillH, 999); ctx.fill(); ctx.stroke();
      ctx.font = '800 11.5px "Baloo 2", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = spColor;
      ctx.fillText(`⚡ Tốc độ x${spMult.toFixed(2)}`, pillX + pillW / 2, pillY + pillH / 2 + 0.5);
      ctx.restore();

      const offsets = [-122, 0, 122];
      const ringR = 40;

      for (let i = 0; i < 3; i++) {
        const rx = centerX + offsets[i];
        const ry = centerY;
        const rState = sc.ringStates[i];
        const isActive = i === sc.ringIndex;

        ctx.save();
        ctx.translate(rx, ry);

        if (isActive) {
          const halo = ctx.createRadialGradient(0, 0, ringR - 10, 0, 0, ringR + 16);
          halo.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
          halo.addColorStop(0.65, 'rgba(105, 240, 174, 0.22)');
          halo.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = halo;
          ctx.beginPath(); ctx.arc(0, 0, ringR + 16, 0, TAU); ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, TAU);
        ctx.fillStyle = isActive ? 'rgba(14, 18, 24, 0.85)' : 'rgba(14, 18, 24, 0.45)';
        ctx.fill();

        ctx.lineWidth = isActive ? 10 : 8;
        ctx.strokeStyle = isActive
          ? 'rgba(218, 224, 216, 0.86)'
          : (rState === 'great' || rState === 'good'
            ? 'rgba(105, 240, 174, 0.55)'
            : (rState === 'miss' ? 'rgba(255, 82, 82, 0.55)' : 'rgba(160, 170, 165, 0.26)'));
        ctx.stroke();

        ctx.lineWidth = 1.5;
        ctx.strokeStyle = isActive ? 'rgba(30, 35, 32, 0.9)' : 'rgba(30, 35, 32, 0.4)';
        ctx.beginPath(); ctx.arc(0, 0, ringR + 5, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, ringR - 5, 0, TAU); ctx.stroke();

        if (isActive) {
          ctx.save();
          ctx.lineCap = 'butt';
          ctx.lineWidth = 11;
          ctx.strokeStyle = '#00e676';
          ctx.shadowColor = '#00e676';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(0, 0, ringR, sc.zoneStart, sc.zoneStart + sc.zoneLen);
          ctx.stroke();

          ctx.lineWidth = 11;
          ctx.strokeStyle = '#eaffd0';
          ctx.shadowColor = '#b9f6ca';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(0, 0, ringR, sc.greatStart, sc.greatStart + sc.greatLen);
          ctx.stroke();
          ctx.restore();

          if (sc.cooldown <= 0) {
            for (let t = 5; t >= 1; t--) {
              const ta = sc.angle - t * 0.085;
              ctx.fillStyle = `rgba(255, 255, 255, ${(0.42 - t * 0.07).toFixed(2)})`;
              ctx.beginPath();
              ctx.arc(Math.cos(ta) * ringR, Math.sin(ta) * ringR, 6 - t * 0.7, 0, TAU);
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
            ctx.arc(px, py, 6.8, 0, TAU);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }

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
