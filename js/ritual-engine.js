(function (global) {
  'use strict';
  const RN = (global.RunNow = global.RunNow || {});

  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  const BOT_NAMES_RUNNER = ['Minh Thư', 'Tuấn Anh', 'Lan Chi', 'Bảo Long', 'Gia Huy'];
  const BOT_NAMES_WARDEN = ['Oán Linh', 'Hồn Ma Cổ', 'Ác Linh Đêm'];

  const AI_DIFF = {
    easy:   { speed: 0.86, thinkRate: 0.34, skillChance: 0.35, attackAcc: 0.72 },
    normal: { speed: 0.96, thinkRate: 0.22, skillChance: 0.68, attackAcc: 0.90 },
    hard:   { speed: 1.02, thinkRate: 0.14, skillChance: 0.92, attackAcc: 1.00 }
  };

  class RitualEngine {
    constructor(app) {
      this.app = app;
      this.state = null;
      this.snapAccum = 0;
      this.inputAccum = 0;
      this.lastDirSig = '';
      this.remoteInputs = {}; // slot -> { x, y, vx, vy, fx, fy, mv, st, fg, interact, attack, s1, s2, item, hasData }
      this.explored = null;   // [floor0Grid, floor1Grid] 2D Uint8Array for Fog-of-War minimap exploration
      this.skillCheck = this.createEmptySkillCheck();
      this.lastMapIdx = -1;
    }

    getGrid(floor) {
      const m = this.state && this.state.map;
      if (!m) return null;
      return (m.floors && m.floors[floor || 0]) || m.grid;
    }

    createEmptySkillCheck() {
      return {
        active: false,
        targetKind: null, // 'chest' | 'altar' | 'gate'
        targetId: -1,
        targetName: '',
        ringIndex: 0,
        angle: -Math.PI / 2,
        speed: 3.1,
        zoneStart: 0.7,
        zoneLen: 0.76,
        greatStart: 0.92,
        greatLen: 0.28,
        sweptAngle: 0,
        cooldown: 0,
        resultText: '',
        resultColor: '#69f0ae',
        resultTimer: 0,
        ringStates: ['idle', 'idle', 'idle']
      };
    }

    // ==================== 3-RING GREEN-ZONE SKILL CHECK MINIGAME ====================
    findSkillCheckTarget(p) {
      const st = this.state;
      if (!st || !p || p.isWarden || p.status !== 'alive' || p.inCloset >= 0) return null;
      if (st.endgame) {
        const gate = st.map.gates.find(g => !g.open && (g.floor || 0) === p.floor && Math.hypot(g.x - p.x, g.y - p.y) < 2.25);
        if (gate) return { kind: 'gate', id: gate.id, obj: gate, name: 'Mở Cổng Thoát Hiểm' };
      }
      const altar = st.map.altars.find(a => !a.done && (a.floor || 0) === p.floor && Math.hypot(a.x - p.x, a.y - p.y) < 2.05);
      if (altar) return { kind: 'altar', id: altar.id, obj: altar, name: `Nghi Thức: ${altar.name}` };
      const chest = st.map.chests.find(c => !c.opened && (c.floor || 0) === p.floor && Math.hypot(c.x - p.x, c.y - p.y) < 1.75);
      if (chest) return { kind: 'chest', id: chest.id, obj: chest, name: 'Mở Khóa Rương Cổ' };
      return null;
    }

    getSkillCheckTargetObj(kind, id) {
      const st = this.state;
      if (!st) return null;
      if (kind === 'chest') return st.map.chests.find(c => c.id === id) || null;
      if (kind === 'altar') return st.map.altars.find(a => a.id === id) || null;
      if (kind === 'gate') return st.map.gates.find(g => g.id === id) || null;
      return null;
    }

    setupNextSkillRing(sc, nextIdx) {
      sc.ringIndex = nextIdx % 3;
      if (sc.ringIndex === 0 && sc.ringStates.every(s => s !== 'idle' && s !== 'active')) {
        sc.ringStates = ['idle', 'idle', 'idle'];
      }
      for (let i = 0; i < 3; i++) {
        if (i === sc.ringIndex) sc.ringStates[i] = 'active';
        else if (sc.ringStates[i] === 'active') sc.ringStates[i] = 'idle';
      }
      // Pointer starts at top (-PI/2) and sweeps clockwise toward a fresh green arc on the right/bottom/left!
      sc.angle = -Math.PI / 2;
      sc.sweptAngle = 0;
      const baseSpeed = sc.targetKind === 'altar' ? 3.35 : (sc.targetKind === 'gate' ? 3.45 : 3.05);
      sc.speed = baseSpeed + Math.random() * 0.65;
      // Place Green Zone cleanly between 110 deg and 275 deg ahead of starting top position
      const ahead = 1.9 + Math.random() * 2.55;
      sc.zoneLen = sc.targetKind === 'chest' ? 0.78 : 0.70;
      sc.zoneStart = sc.angle + ahead;
      sc.greatLen = 0.28;
      sc.greatStart = sc.zoneStart + (sc.zoneLen - sc.greatLen) * 0.5;
    }

    startSkillCheck(p) {
      const target = this.findSkillCheckTarget(p);
      if (!target) return false;
      const sc = this.skillCheck;
      sc.active = true;
      sc.targetKind = target.kind;
      sc.targetId = target.id;
      sc.targetName = target.name;
      sc.cooldown = 0.22;
      sc.resultText = '';
      sc.resultTimer = 0;
      sc.ringStates = ['idle', 'idle', 'idle'];
      this.setupNextSkillRing(sc, 0);
      RN.Audio.play('click');
      return true;
    }

    cancelSkillCheck() {
      if (!this.skillCheck.active) return;
      this.skillCheck.active = false;
      this.skillCheck.targetKind = null;
      this.skillCheck.targetId = -1;
    }

    updateLocalSkillCheck(dt, p, localInput, isOnlineHost, isOnlineClient) {
      const sc = this.skillCheck;
      if (sc.resultTimer > 0) sc.resultTimer = Math.max(0, sc.resultTimer - dt);
      if (!sc.active) return;

      // Validate player & target still valid; moving cancels immediately so player can flee!
      const moved = localInput && Math.hypot(localInput.dx, localInput.dy) > 0.15;
      const targetObj = this.getSkillCheckTargetObj(sc.targetKind, sc.targetId);
      const done = !targetObj ||
        (sc.targetKind === 'chest' && targetObj.opened) ||
        (sc.targetKind === 'altar' && targetObj.done) ||
        (sc.targetKind === 'gate' && targetObj.open);
      const outOfRange = !targetObj || !p || p.status !== 'alive' || p.inCloset >= 0 || p.stunTimer > 0 || p.trappedTimer > 0 ||
        (targetObj.floor || 0) !== p.floor || Math.hypot(targetObj.x - p.x, targetObj.y - p.y) > 2.45;

      if (moved || done || outOfRange) {
        this.cancelSkillCheck();
        return;
      }

      if (sc.cooldown > 0) {
        sc.cooldown -= dt;
        return;
      }

      sc.angle += sc.speed * dt;
      sc.sweptAngle += sc.speed * dt;

      // Auto-miss if the glowing orb swept completely past the green zone without pressing!
      const zoneEnd = sc.zoneStart + sc.zoneLen + 0.14;
      if (sc.angle > zoneEnd) {
        this.resolveLocalSkillCheckOutcome('miss', p, isOnlineHost, isOnlineClient);
      }
    }

    attemptSkillCheckHit(isOnlineHost, isOnlineClient) {
      const sc = this.skillCheck;
      const st = this.state;
      if (!sc.active || !st || sc.cooldown > 0) return false;
      const me = st.players[st.mySlot];
      if (!me) return false;

      let outcome = 'miss';
      if (sc.angle >= sc.greatStart && sc.angle <= sc.greatStart + sc.greatLen) {
        outcome = 'great';
      } else if (sc.angle >= sc.zoneStart && sc.angle <= sc.zoneStart + sc.zoneLen) {
        outcome = 'good';
      }
      this.resolveLocalSkillCheckOutcome(outcome, me, isOnlineHost, isOnlineClient);
      return true;
    }

    resolveLocalSkillCheckOutcome(outcome, me, isOnlineHost, isOnlineClient) {
      const sc = this.skillCheck;
      sc.ringStates[sc.ringIndex] = outcome;
      sc.cooldown = 0.36;
      sc.resultTimer = 1.15;

      if (outcome === 'great') {
        sc.resultText = 'Result : GREAT!';
        sc.resultColor = '#69f0ae';
        RN.Audio.play('skill_great');
      } else if (outcome === 'good') {
        sc.resultText = 'Result : GOOD!';
        sc.resultColor = '#b9f6ca';
        RN.Audio.play('skill_good');
      } else {
        sc.resultText = 'Result : MISS! 💥 LỘ VỊ TRÍ!';
        sc.resultColor = '#ff5252';
        RN.Audio.play('skill_miss');
        if (this.state) this.state.shake = Math.max(this.state.shake, 6);
      }

      if (isOnlineClient) {
        RN.Net.send({
          t: 'rskillcheck',
          sl: this.state.mySlot,
          kind: sc.targetKind,
          id: sc.targetId,
          out: outcome
        });
      } else {
        this.applySkillCheckOutcome(me, sc.targetKind, sc.targetId, outcome, isOnlineHost);
      }

      // Advance to next ring if target isn't finished yet
      const targetObj = this.getSkillCheckTargetObj(sc.targetKind, sc.targetId);
      const finished = !targetObj ||
        (sc.targetKind === 'chest' && targetObj.opened) ||
        (sc.targetKind === 'altar' && targetObj.done) ||
        (sc.targetKind === 'gate' && targetObj.open);
      if (finished) {
        this.cancelSkillCheck();
      } else {
        this.setupNextSkillRing(sc, (sc.ringIndex + 1) % 3);
      }
    }

    applySkillCheckOutcome(p, kind, id, outcome, isOnlineHost) {
      const st = this.state;
      if (!st || !p || p.isWarden || p.status !== 'alive' || p.inCloset >= 0) return;
      const obj = this.getSkillCheckTargetObj(kind, id);
      if (!obj || (obj.floor || 0) !== p.floor || Math.hypot(obj.x - p.x, obj.y - p.y) > 2.8) return;

      const fl = p.floor || 0;
      const deltaMap = {
        chest: { great: 0.125, good: 0.075, miss: -0.10 }, // +20% slower chest opening
        altar: { great: 0.11, good: 0.065, miss: -0.10 },
        gate:  { great: 0.15, good: 0.09, miss: -0.10 }
      };
      const delta = (deltaMap[kind] && deltaMap[kind][outcome]) || 0;

      if (kind === 'chest' && !obj.opened) {
        obj.progress = RN.clamp(obj.progress + delta, 0, 1);
        if (outcome === 'miss') {
          this.playSfxAndSync('skill_miss', isOnlineHost);
          this.emitPing(obj.x, obj.y, '#ff5252', '💥 MỞ RƯƠNG TRƯỢT!', isOnlineHost, fl);
          this.emitCallout(p.x, p.y - 0.65, '💥 TRƯỢT! LỘ VỊ TRÍ!', '#ff5252', isOnlineHost, fl);
          this.emitShake(5, isOnlineHost);
        } else {
          this.emitBurst(obj.x, obj.y, outcome === 'great' ? '#69f0ae' : '#ffd54f', outcome === 'great' ? 14 : 8, isOnlineHost, fl, 'spark');
          this.emitCallout(p.x, p.y - 0.65, outcome === 'great' ? '✨ GREAT! +12.5%' : '✓ GOOD! +7.5%', '#69f0ae', isOnlineHost, fl);
        }
        if (obj.progress >= 1) this.completeChestOpen(p, obj, isOnlineHost);
      } else if (kind === 'altar' && !obj.done) {
        obj.progress = RN.clamp(obj.progress + delta, 0, 1);
        if (outcome === 'miss') {
          this.playSfxAndSync('skill_miss', isOnlineHost);
          this.emitPing(obj.x, obj.y, '#ff5252', '💥 CẦU NGUYỆN HỎNG!', isOnlineHost, fl);
          this.emitCallout(p.x, p.y - 0.65, '💥 NIỆM SAI! LỘ VỊ TRÍ!', '#ff5252', isOnlineHost, fl);
          this.emitShake(6, isOnlineHost);
        } else {
          this.emitBurst(obj.x, obj.y, '#69f0ae', outcome === 'great' ? 16 : 9, isOnlineHost, fl);
          this.emitCallout(p.x, p.y - 0.65, outcome === 'great' ? '✨ GREAT! +11%' : '✓ GOOD! +7%', '#69f0ae', isOnlineHost, fl);
        }
        if (obj.progress >= 1) this.completeAltarRitual(obj, isOnlineHost);
      } else if (kind === 'gate' && st.endgame && !obj.open) {
        obj.progress = RN.clamp(obj.progress + delta, 0, 1);
        if (outcome === 'miss') {
          this.playSfxAndSync('skill_miss', isOnlineHost);
          this.emitPing(obj.x, obj.y, '#ff5252', '💥 KẸT KHÓA CỔNG!', isOnlineHost, fl);
          this.emitCallout(p.x, p.y - 0.65, '💥 KẸT KHÓA! LỘ VỊ TRÍ!', '#ff5252', isOnlineHost, fl);
        } else {
          this.emitBurst(obj.x, obj.y, '#69f0ae', 12, isOnlineHost, fl);
          this.emitCallout(p.x, p.y - 0.65, outcome === 'great' ? '✨ GREAT! +15%' : '✓ GOOD! +9%', '#69f0ae', isOnlineHost, fl);
        }
        if (obj.progress >= 1) this.completeGateOpen(obj, isOnlineHost);
      }
    }

    get D() { return RN.RitualData; }
    get C() { return RN.RitualData.CFG; }
    get T() { return RN.RitualData.TILES; }

    // ==================== CREATE MATCH (HOST / PVE) ====================
    startMatch(opts) {
      const D = this.D;
      const C = this.C;
      const {
        isOnline = false,
        mapChoice = 'random',
        difficulty = 'normal',
        pveSide = 'random', // 'random' | 'warden' | 'runner' (Online always 'random')
        humanRoster = []    // [{ peerId, name, roleId, wardenId, isHost }]
      } = opts || {};

      let mapIdx;
      if (mapChoice === 'random') {
        mapIdx = Math.floor(Math.random() * D.MAPS.length);
        if (D.MAPS.length > 1 && mapIdx === this.lastMapIdx) {
          mapIdx = (mapIdx + 1 + Math.floor(Math.random() * (D.MAPS.length - 1))) % D.MAPS.length;
        }
      } else {
        mapIdx = Math.max(0, D.MAPS.findIndex(m => m.id === mapChoice));
      }
      this.lastMapIdx = mapIdx;
      const seed = (Math.random() * 1e9) | 0;
      const map = D.generateMap(mapIdx, seed);

      // Build 5 participants (humans first, then fill bots to 5!)
      const slots = [];
      const usedRoles = new Set();
      for (let i = 0; i < Math.min(5, humanRoster.length); i++) {
        const h = humanRoster[i];
        const roleId = D.ROLE_BY_ID[h.roleId] ? h.roleId : D.RUNNER_ROLES[i % D.RUNNER_ROLES.length].id;
        const wardenId = D.WARDEN_BY_ID[h.wardenId] ? h.wardenId : D.WARDENS[0].id;
        usedRoles.add(roleId);
        slots.push({
          index: i,
          peerId: h.peerId || null,
          name: h.name || `Người ${i + 1}`,
          roleId,
          wardenId,
          isBot: false
        });
      }

      // Fill remaining slots up to 5 with smart Bots covering distinct roles!
      const allRoleIds = D.RUNNER_ROLES.map(r => r.id);
      let botIdx = 0;
      while (slots.length < 5) {
        const missingRole = allRoleIds.find(r => !usedRoles.has(r)) || allRoleIds[slots.length % allRoleIds.length];
        usedRoles.add(missingRole);
        const wId = D.WARDENS[Math.floor(Math.random() * D.WARDENS.length)].id;
        slots.push({
          index: slots.length,
          peerId: null,
          name: `Bot ${BOT_NAMES_RUNNER[botIdx % BOT_NAMES_RUNNER.length]}`,
          roleId: missingRole,
          wardenId: wId,
          isBot: true
        });
        botIdx++;
      }

      // Randomly select 1 Warden out of 5 players!
      let wardenSlot = Math.floor(Math.random() * 5);
      if (!isOnline) {
        if (pveSide === 'warden') wardenSlot = 0;
        else if (pveSide === 'runner') wardenSlot = 1 + Math.floor(Math.random() * 4);
      }

      // If a Bot was rolled as Warden, give it a thematic name & random Warden type
      if (slots[wardenSlot].isBot) {
        const wDef = D.WARDEN_BY_ID[slots[wardenSlot].wardenId] || D.WARDENS[0];
        slots[wardenSlot].name = `Bot ${wDef.name}`;
      }

      // Assign spawns (Warden center, 4 Runners at 4 corners)
      let rSpawnCursor = 0;
      const players = slots.map(sl => {
        const isWarden = sl.index === wardenSlot;
        const sp = isWarden ? map.wardenSpawn : map.runnerSpawns[rSpawnCursor++ % map.runnerSpawns.length];
        return this.createPlayer(sl.index, sl.name, sl.roleId, sl.wardenId, sp[0], sp[1], isWarden, sl.isBot, sl.peerId);
      });

      this.remoteInputs = {};
      this.skillCheck = this.createEmptySkillCheck();
      this.state = this.buildInitialState({
        map,
        players,
        wardenSlot,
        difficulty,
        mySlot: 0
      });
      this.initExploredGrid();

      return {
        mapIdx: map.mapIdx,
        seed: map.seed,
        wardenSlot,
        difficulty,
        players: players.map(p => ({
          index: p.index,
          peerId: p.peerId,
          name: p.name,
          roleId: p.roleId,
          wardenId: p.wardenId,
          x: p.x,
          y: p.y,
          isWarden: p.isWarden,
          isBot: p.isBot
        }))
      };
    }

    // ==================== APPLY CLIENT START ====================
    applyClientStart(msg, mySlot) {
      const map = this.D.generateMap(msg.mapIdx, msg.seed);
      const players = msg.players.map(pm =>
        this.createPlayer(pm.index, pm.name, pm.roleId, pm.wardenId, pm.x, pm.y, pm.isWarden, pm.isBot, pm.peerId)
      );
      this.remoteInputs = {};
      this.skillCheck = this.createEmptySkillCheck();
      this.state = this.buildInitialState({
        map,
        players,
        wardenSlot: msg.wardenSlot,
        difficulty: msg.difficulty || 'normal',
        mySlot
      });
      this.initExploredGrid();
    }

    buildInitialState({ map, players, wardenSlot, difficulty, mySlot }) {
      const C = this.C;
      const viewer = players[mySlot] || players[0];
      return {
        isRitual: true,
        phase: 'reveal', // 'reveal' | 'ritual' | 'endgame' | 'over'
        revealTimer: 3.4,
        time: C.MATCH_TIME,
        endgame: false,
        map,
        players,
        wardenSlot,
        mySlot,
        spectateSlot: mySlot,
        difficulty,
        completedAltars: 0,
        escapedCount: 0,
        deadCount: 0,
        blackoutTimer: 0,
        traps: [],        // Ông Kẹ traps: { id, x, y, life, triggered, floor }
        projectiles: [],  // Bùa / Pháo / Cầu lửa: { id, kind, owner, x, y, vx, vy, life, color, floor }
        wards: [],        // Pháp Sư circles: { x, y, radius, life, maxLife, floor }
        noisePings: [],   // { x, y, life, maxLife, color, label, floor }
        rings: [],
        particles: [],
        callouts: [],
        skillFx: [],      // Rich animated skill & attack overlays
        horrorFlash: 0,   // Brief jump-scare / terror flash (0..1)
        horrorKind: '',
        lightning: 0,     // Storm map lightning illumination (0..1)
        lightningTimer: 5.5 + Math.random() * 7.5,
        shake: 0,
        tension: 0,
        camX: viewer ? viewer.x * C.TILE : (C.COLS * C.TILE) / 2,
        camY: viewer ? viewer.y * C.TILE : (C.ROWS * C.TILE) / 2,
        stats: {
          ritualsDone: 0,
          chestsOpened: 0,
          revives: 0,
          stuns: 0,
          downs: 0
        },
        nextEntityId: 1
      };
    }

    createPlayer(index, name, roleId, wardenId, x, y, isWarden, isBot, peerId) {
      const D = this.D;
      const C = this.C;
      const roleDef = D.ROLE_BY_ID[roleId] || D.RUNNER_ROLES[0];
      const maxHp = isWarden ? C.WARDEN_MAX_HP : roleDef.maxHp;
      return {
        index,
        peerId: peerId || null,
        name,
        roleId: roleDef.id,
        wardenId: (D.WARDEN_BY_ID[wardenId] || D.WARDENS[0]).id,
        isWarden,
        isBot,
        x,
        y,
        vx: 0,
        vy: 0,
        targetX: x,
        targetY: y,
        posSeq: 0,
        facingX: isWarden ? 0 : (x < C.COLS / 2 ? 1 : -1),
        facingY: isWarden ? 1 : 0,
        moving: false,
        sprinting: false,
        animTime: 0,
        hp: maxHp,
        maxHp,
        status: 'alive', // 'alive' | 'downed' | 'captured' | 'escaped' | 'dead'
        bleedTimer: C.BLEEDOUT_TIME,
        captureCount: 0, // 0 = chưa bị bắt, 1 = bị bắt lần 1 (cứu được), 2 = CHẾT!
        captureTimer: C.CAPTURE_SURVIVE_TIME,
        reviveProg: 0,
        banishProg: 0,
        stamina: C.STAMINA_MAX,
        fatigued: false,
        relic: null,     // null or relic id
        gear: null,      // null or gear id
        skill1Cd: 0,
        skill2Cd: 0,
        attackCd: 0,
        attackAnim: 0,
        stunTimer: 0,
        stunImmuneTimer: 0,
        trappedTimer: 0,
        slowTimer: 0,
        boostTimer: 0,
        ghostDashTimer: 0,
        ghostVx: 0,
        ghostVy: 0,
        dashTimer: 0,
        dashVx: 0,
        dashVy: 0,
        senseTimer: 0,
        huntAuraTimer: 0,
        revealedTimer: 0,
        banishedTimer: 0,
        hurtFlash: 0,
        emote: null,
        emoteTimer: 0,
        floor: 0,
        inCloset: -1,
        closetTimer: 0,
        closetNextPing: C.CLOSET_BREATH_WARN || 22,
        stairCd: 0,
        floorFlash: 0,
        localActionGrace: 0,
        interactLabel: '',
        interactProg: 0,
        trail: []
      };
    }

    initExploredGrid() {
      const C = this.C;
      this.explored = [
        Array.from({ length: C.ROWS }, () => new Uint8Array(C.COLS)),
        Array.from({ length: C.ROWS }, () => new Uint8Array(C.COLS))
      ];
    }

    markExplored(floor, px, py, radius) {
      if (!this.explored) return;
      const g = this.explored[floor || 0];
      if (!g) return;
      const C = this.C;
      const cx = Math.floor(px), cy = Math.floor(py);
      const r = Math.ceil(radius);
      const r2 = radius * radius;
      for (let y = Math.max(0, cy - r); y <= Math.min(C.ROWS - 1, cy + r); y++) {
        for (let x = Math.max(0, cx - r); x <= Math.min(C.COLS - 1, cx + r); x++) {
          const dx = x + 0.5 - px, dy = y + 0.5 - py;
          if (dx * dx + dy * dy <= r2) g[y][x] = 1;
        }
      }
    }

    // ==================== 2-FLOOR STAIRS & HIDING CLOSETS ====================
    findNearStair(p) {
      const st = this.state;
      if (!st || !p || !st.map.stairs) return null;
      return st.map.stairs.find(s => Math.hypot(s.x - p.x, s.y - p.y) < 1.85) || null;
    }

    findNearCloset(p, emptyOnly) {
      const st = this.state;
      if (!st || !p || !st.map.closets) return null;
      return st.map.closets.find(cl =>
        cl.floor === (p.floor || 0) &&
        Math.hypot(cl.x - p.x, cl.y - p.y) < 1.75 &&
        (!emptyOnly || cl.occupant === -1)
      ) || null;
    }

    useStairs(p, stair, isOnlineHost) {
      const st = this.state;
      if (!st || !p || !stair) return false;
      if (p.status !== 'alive' || p.inCloset >= 0 || p.stairCd > 0 || p.stunTimer > 0 || p.trappedTimer > 0 || p.banishedTimer > 0) {
        return false;
      }
      if (p.index === st.mySlot && this.skillCheck.active) this.cancelSkillCheck();
      p.floor = p.floor === 0 ? 1 : 0;
      p.x = stair.x;
      p.y = stair.y;
      p.targetX = stair.x;
      p.targetY = stair.y;
      p.stairCd = this.C.STAIR_CD || 0.85;
      p.floorFlash = 0.45;
      p.trail = [];
      if (p._rai) p._rai.timer = 0;

      this.playSfxAndSync('stairs', isOnlineHost);
      this.emitBurst(p.x, p.y, '#ffd54f', 12, isOnlineHost, p.floor);
      this.emitCallout(p.x, p.y - 0.65, p.floor === 1 ? '🪜 LÊN TẦNG 2!' : '🪜 XUỐNG TẦNG 1!', '#ffd54f', isOnlineHost, p.floor);
      this.syncForcePos(p, isOnlineHost);
      return true;
    }

    enterCloset(p, cl, isOnlineHost) {
      const st = this.state;
      if (!st || !p || !cl) return false;
      if (p.isWarden || p.status !== 'alive' || p.inCloset >= 0 || cl.occupant !== -1 || cl.floor !== (p.floor || 0)) return false;
      if (p.stunTimer > 0 || p.trappedTimer > 0 || p.stairCd > 0) return false;
      if (p.index === st.mySlot && this.skillCheck.active) this.cancelSkillCheck();

      cl.occupant = p.index;
      p.inCloset = cl.id;
      p.closetTimer = 0;
      p.closetNextPing = this.C.CLOSET_BREATH_WARN || 22;
      p.x = cl.x;
      p.y = cl.y;
      p.targetX = cl.x;
      p.targetY = cl.y;
      p.moving = false;
      p.sprinting = false;
      p.revealedTimer = 0;
      p.trail = [];
      p.stairCd = 0.45;

      this.playSfxAndSync('closet_door', isOnlineHost);
      this.emitCallout(cl.x, cl.y - 0.65, '🚪 TRỐN VÀO TỦ GỖ!', '#80deea', isOnlineHost, cl.floor);
      this.syncForcePos(p, isOnlineHost);
      return true;
    }

    exitCloset(p, isOnlineHost, silent) {
      const st = this.state;
      if (!st || !p || p.inCloset < 0) return false;
      const cl = st.map.closets && st.map.closets[p.inCloset];
      if (cl && cl.occupant === p.index) cl.occupant = -1;
      p.inCloset = -1;
      p.closetTimer = 0;
      p.closetNextPing = this.C.CLOSET_BREATH_WARN || 22;
      p.stairCd = 0.45;
      if (cl) {
        p.x = cl.x;
        p.y = cl.y;
        p.targetX = cl.x;
        p.targetY = cl.y;
      }
      if (!silent) {
        this.playSfxAndSync('closet_door', isOnlineHost);
        this.emitCallout(p.x, p.y - 0.65, '🚪 BƯỚC RA TỦ!', '#b2ebf2', isOnlineHost, p.floor);
      }
      this.syncForcePos(p, isOnlineHost);
      return true;
    }

    checkClosetByWarden(w, cl, isOnlineHost) {
      const st = this.state;
      if (!st || !w || !w.isWarden || !cl || cl.floor !== (w.floor || 0)) return false;
      if (w.attackCd > 0 || w.stunTimer > 0 || w.banishedTimer > 0 || w.stairCd > 0) return false;

      w.attackCd = 0.95;
      w.attackAnim = 0.34;
      w.stairCd = 0.55;
      this.playSfxAndSync('closet_door', isOnlineHost);

      if (cl.occupant >= 0) {
        const v = st.players[cl.occupant];
        if (v && !v.isWarden && v.status === 'alive' && v.inCloset === cl.id) {
          this.exitCloset(v, isOnlineHost, true);
          v.stunTimer = Math.max(v.stunTimer, 0.85);
          v.revealedTimer = Math.max(v.revealedTimer, 4.5);
          this.playSfxAndSync('closet_scare', isOnlineHost);
          this.emitHorrorFlash(1.0, 'closet', isOnlineHost);
          this.emitSkillFx({ kind: 'claw_slash', x: cl.x, y: cl.y, ang: Math.atan2(w.facingY || 1, w.facingX || 0), color: '#ff1744', life: 0.42, maxLife: 0.42, floor: cl.floor }, isOnlineHost);
          this.damageRunner(v, 52, '😱 BỊ LÔI KHỎI TỦ! -52 HP!', isOnlineHost);
          this.emitPing(cl.x, cl.y, '#ff1744', `🚪 BẮT TRONG TỦ (T${cl.floor + 1})!`, isOnlineHost, cl.floor);
          this.emitShake(12, isOnlineHost);
          return true;
        }
        cl.occupant = -1;
      }
      this.emitCallout(cl.x, cl.y - 0.65, '🚪 Tủ trống!', '#90a4ae', isOnlineHost, cl.floor);
      return true;
    }

    tryQuickTerrainAction(p, isOnlineHost, isOnlineClient) {
      const st = this.state;
      if (!st || !p || p.status !== 'alive' || p.stunTimer > 0 || p.trappedTimer > 0 || p.banishedTimer > 0) return false;

      // 1. Exit closet if currently hiding inside one
      if (!p.isWarden && p.inCloset >= 0) {
        if (p.stairCd > 0) return true;
        if (isOnlineClient) {
          p.localActionGrace = 0.4;
          RN.Net.send({ t: 'raction', sl: st.mySlot, act: 'exit_closet' });
          this.exitCloset(p, false, false);
        } else {
          this.exitCloset(p, isOnlineHost, false);
        }
        return true;
      }

      // 2. Keep hold-[F] rescue/capture priority intact
      if (p.isWarden) {
        const downed = st.players.find(o => !o.isWarden && o.status === 'downed' && (o.floor || 0) === p.floor && Math.hypot(o.x - p.x, o.y - p.y) < 1.65);
        if (downed) return false;
      } else {
        const needHelp = st.players.find(o => o !== p && !o.isWarden && (o.status === 'captured' || o.status === 'downed') && (o.floor || 0) === p.floor && Math.hypot(o.x - p.x, o.y - p.y) < 1.8);
        if (needHelp) return false;
      }

      // 3. Runner Skill Check target (Gate / Altar / Chest on same floor)
      if (!p.isWarden && this.findSkillCheckTarget(p)) {
        if (!this.skillCheck.active) this.startSkillCheck(p);
        return true;
      }

      // 4. Staircase (Floor 1 <-> Floor 2) for both Runner and Warden
      const stair = this.findNearStair(p);
      if (stair && p.stairCd <= 0) {
        if (isOnlineClient) {
          p.localActionGrace = 0.45;
          RN.Net.send({ t: 'raction', sl: st.mySlot, act: 'stairs', id: stair.id });
          this.useStairs(p, stair, false);
        } else {
          this.useStairs(p, stair, isOnlineHost);
        }
        return true;
      }

      // 5. Wardrobe Closet (Warden checks; Runner hides inside!)
      if (p.isWarden) {
        const cl = this.findNearCloset(p, false);
        if (cl && p.attackCd <= 0 && p.stairCd <= 0) {
          if (isOnlineClient) {
            p.attackCd = 0.9;
            p.stairCd = 0.5;
            RN.Net.send({ t: 'raction', sl: st.mySlot, act: 'check_closet', id: cl.id });
            RN.Audio.play('closet_door');
          } else {
            this.checkClosetByWarden(p, cl, isOnlineHost);
          }
          return true;
        }
      } else {
        const cl = this.findNearCloset(p, true);
        if (cl && p.stairCd <= 0) {
          if (isOnlineClient) {
            p.localActionGrace = 0.45;
            RN.Net.send({ t: 'raction', sl: st.mySlot, act: 'enter_closet', id: cl.id });
            this.enterCloset(p, cl, false);
          } else {
            this.enterCloset(p, cl, isOnlineHost);
          }
          return true;
        }
      }

      return false;
    }

    handleRemoteAction(slot, msg) {
      const st = this.state;
      if (!st || !msg) return;
      const p = st.players[slot];
      if (!p || p.isBot || p.status !== 'alive') return;
      if (msg.act === 'stairs') {
        const stair = st.map.stairs && st.map.stairs.find(s => s.id === msg.id);
        if (stair && Math.hypot(stair.x - p.x, stair.y - p.y) < 2.6) {
          this.useStairs(p, stair, true);
        }
      } else if (msg.act === 'enter_closet') {
        const cl = st.map.closets && st.map.closets.find(c => c.id === msg.id);
        if (cl && cl.floor === p.floor && Math.hypot(cl.x - p.x, cl.y - p.y) < 2.6) {
          this.enterCloset(p, cl, true);
        }
      } else if (msg.act === 'exit_closet') {
        this.exitCloset(p, true, false);
      } else if (msg.act === 'check_closet') {
        const cl = st.map.closets && st.map.closets.find(c => c.id === msg.id);
        if (p.isWarden && cl && cl.floor === p.floor && Math.hypot(cl.x - p.x, cl.y - p.y) < 2.6) {
          this.checkClosetByWarden(p, cl, true);
        }
      }
    }

    // ==================== REMOTE NETWORK HANDLERS ====================
    receiveClientInput(slot, msg) {
      if (!this.state || !this.state.players[slot]) return;
      const p = this.state.players[slot];
      if (typeof msg.seq === 'number' && msg.seq < p.posSeq) return;
      const prev = this.remoteInputs[slot] || {};
      this.remoteInputs[slot] = {
        x: msg.x,
        y: msg.y,
        vx: msg.vx || 0,
        vy: msg.vy || 0,
        fx: msg.fx ?? p.facingX,
        fy: msg.fy ?? p.facingY,
        mv: !!msg.mv,
        sp: !!msg.sp,
        st: typeof msg.st === 'number' ? msg.st : p.stamina,
        fg: !!msg.fg,
        interact: !!msg.ia,
        attack: !!(prev.attack || msg.ak),
        s1: !!(prev.s1 || msg.s1),
        s2: !!(prev.s2 || msg.s2),
        item: !!(prev.item || msg.it),
        hasData: true
      };
    }

    applyForcePos(msg) {
      if (!this.state) return;
      const me = this.state.players[this.state.mySlot];
      if (!me) return;
      if (msg.seq >= me.posSeq) {
        me.posSeq = msg.seq;
        me.x = msg.x;
        me.y = msg.y;
        me.targetX = msg.x;
        me.targetY = msg.y;
        if (typeof msg.floor === 'number') {
          if (me.floor !== msg.floor) me.floorFlash = 0.4;
          me.floor = msg.floor;
        }
        if (typeof msg.inCloset === 'number') me.inCloset = msg.inCloset;
        me.localActionGrace = 0;
        if (msg.dashTimer > 0) {
          me.dashVx = msg.dashVx || 0;
          me.dashVy = msg.dashVy || 0;
          me.dashTimer = msg.dashTimer;
        }
        if (msg.stunTimer > 0) me.stunTimer = Math.max(me.stunTimer, msg.stunTimer);
        if (msg.trappedTimer > 0) me.trappedTimer = Math.max(me.trappedTimer, msg.trappedTimer);
      }
    }

    applyFx(msg) {
      const st = this.state;
      if (!st) return;
      if (msg.sfx) RN.Audio.play(msg.sfx);
      if (msg.callout) this.addCallout(msg.callout.x, msg.callout.y, msg.callout.text, msg.callout.color, msg.callout.floor);
      if (msg.ring) st.rings.push(msg.ring);
      if (msg.burst) this.spawnBurst(msg.burst.x, msg.burst.y, msg.burst.color, msg.burst.n, msg.burst.floor, msg.burst.kind);
      if (msg.ping) st.noisePings.push(msg.ping);
      if (msg.skillFx) st.skillFx.push(msg.skillFx);
      if (msg.horrorFlash) {
        st.horrorFlash = Math.max(st.horrorFlash || 0, msg.horrorFlash.val || 0.8);
        st.horrorKind = msg.horrorFlash.kind || 'hit';
      }
      if (msg.shake) st.shake = Math.max(st.shake, msg.shake);
    }

    applyClientSnapshot(snap) {
      const st = this.state;
      if (!st) return;
      st.phase = snap.ph;
      st.revealTimer = snap.rv;
      st.time = snap.tm;
      st.endgame = !!snap.eg;
      st.completedAltars = snap.ca;
      st.escapedCount = snap.ec;
      st.deadCount = snap.dc;
      st.blackoutTimer = snap.bo || 0;

      // Sync altars, chests, gates
      if (snap.al) {
        snap.al.forEach((a, i) => {
          const al = st.map.altars[i];
          if (!al) return;
          al.progress = a[0];
          al.done = !!a[1];
          al.relicsOffered = a[2];
          al.beingWorked = !!a[3];
        });
      }
      if (snap.ch) {
        snap.ch.forEach((c, i) => {
          const ch = st.map.chests[i];
          if (!ch) return;
          ch.opened = !!c[0];
          ch.progress = c[1];
        });
      }
      if (snap.gt) {
        snap.gt.forEach((g, i) => {
          const gt = st.map.gates[i];
          if (!gt) return;
          gt.progress = g[0];
          gt.open = !!g[1];
        });
      }

      st.traps = (snap.tr || []).map(t => ({ x: t[0], y: t[1], triggered: !!t[2], floor: t[3] || 0 }));
      st.projectiles = (snap.pr || []).map(p => ({ kind: p[0], x: p[1], y: p[2], vx: p[3], vy: p[4], color: p[5], floor: p[6] || 0 }));
      st.wards = (snap.wd || []).map(w => ({ x: w[0], y: w[1], radius: w[2], life: w[3], maxLife: 4.5, floor: w[4] || 0 }));

      // Sync all 5 players
      if (snap.pls) {
        snap.pls.forEach((sp, i) => {
          const p = st.players[i];
          if (!p) return;
          const isMe = i === st.mySlot;
          const spFloor = sp[32] || 0;
          const spCloset = typeof sp[33] === 'number' ? sp[33] : -1;
          if (!isMe) {
            if (p.floor !== spFloor) {
              p.x = sp[0];
              p.y = sp[1];
            }
            p.targetX = sp[0];
            p.targetY = sp[1];
            p.vx = sp[18] || 0;
            p.vy = sp[19] || 0;
            p.facingX = sp[2];
            p.facingY = sp[3];
            p.moving = !!sp[4];
            p.stamina = sp[8];
            p.fatigued = !!sp[9];
            p.floor = spFloor;
            p.inCloset = spCloset;
          } else {
            const hostSeq = sp[20] || 0;
            const drift = Math.hypot(p.x - sp[0], p.y - sp[1]);
            const syncTerrain = hostSeq > p.posSeq || p.localActionGrace <= 0;
            if (syncTerrain) {
              p.floor = spFloor;
              p.inCloset = spCloset;
            }
            if (hostSeq > p.posSeq || (drift > 3.6 && p.localActionGrace <= 0) || p.status !== sp[6]) {
              p.posSeq = hostSeq;
              p.x = sp[0];
              p.y = sp[1];
              p.targetX = sp[0];
              p.targetY = sp[1];
            }
          }
          p.hp = sp[5];
          p.status = sp[6];
          p.bleedTimer = sp[7];
          p.relic = sp[10] || null;
          p.gear = sp[11] || null;
          p.skill1Cd = sp[12];
          p.skill2Cd = sp[13];
          p.stunTimer = sp[14];
          p.trappedTimer = sp[15];
          p.slowTimer = sp[16];
          p.boostTimer = sp[17];
          p.ghostDashTimer = sp[21] || 0;
          p.senseTimer = sp[22] || 0;
          p.huntAuraTimer = sp[23] || 0;
          p.revealedTimer = sp[24] || 0;
          p.banishedTimer = sp[25] || 0;
          p.attackAnim = sp[26] || 0;
          p.reviveProg = sp[27] || 0;
          p.banishProg = sp[28] || 0;
          p.attackCd = sp[29] || 0;
          p.captureCount = sp[30] || 0;
          p.captureTimer = sp[31] || 0;
        });

        // Keep client-side closet occupancy mirrors accurate!
        if (st.map.closets) {
          for (const cl of st.map.closets) cl.occupant = -1;
          for (const p of st.players) {
            if (p.inCloset >= 0 && st.map.closets[p.inCloset]) {
              st.map.closets[p.inCloset].occupant = p.index;
            }
          }
        }
      }
    }

    // ==================== MAIN TICK (HOST / LOCAL / PVE) ====================
    updateHostOrLocal(dt, localInput, isOnlineHost) {
      const st = this.state;
      if (!st) return;

      if (st.phase === 'reveal') {
        st.revealTimer -= dt;
        if (st.revealTimer <= 0) {
          st.phase = 'ritual';
          this.playSfxAndSync('shift', isOnlineHost);
          this.snapAccum = 1;
        }
        this.tickCameraAndVfx(dt, st.mySlot);
        if (isOnlineHost) this.maybeBroadcastSnapshot(dt);
        return;
      }

      if (st.phase === 'over') {
        this.tickCameraAndVfx(dt, st.mySlot);
        return;
      }

      st.time = Math.max(0, st.time - dt);
      if (st.blackoutTimer > 0) st.blackoutTimer = Math.max(0, st.blackoutTimer - dt);

      // Reset altar active flags before player updates
      for (const al of st.map.altars) al.beingWorked = false;

      // Update Wards (Pháp Sư circles)
      for (let i = st.wards.length - 1; i >= 0; i--) {
        st.wards[i].life -= dt;
        if (st.wards[i].life <= 0) st.wards.splice(i, 1);
      }

      // Update Traps
      for (let i = st.traps.length - 1; i >= 0; i--) {
        st.traps[i].life -= dt;
        if (st.traps[i].life <= 0) st.traps.splice(i, 1);
      }

      // Update Projectiles
      this.updateProjectiles(dt, isOnlineHost);

      // Update all 5 players
      const me = st.players[st.mySlot];
      if (me && !me.isWarden && localInput) {
        this.updateLocalSkillCheck(dt, me, localInput, isOnlineHost, false);
        if (this.skillCheck.active) {
          localInput = Object.assign({}, localInput, { interact: true, dx: 0, dy: 0 });
        }
      }
      for (const p of st.players) {
        this.updatePlayerHost(p, dt, p.index === st.mySlot ? localInput : null, isOnlineHost);
      }

      // Check ritual completion -> Endgame!
      let doneCount = 0;
      for (const al of st.map.altars) {
        if (al.done) doneCount++;
      }
      st.completedAltars = doneCount;
      if (!st.endgame && doneCount >= this.C.RITUAL_TARGET) {
        st.endgame = true;
        st.phase = 'endgame';
        st.time = this.C.ENDGAME_TIME;
        this.playSfxAndSync('gate_open', isOnlineHost);
        this.emitShake(12, isOnlineHost);
        for (const g of st.map.gates) {
          this.emitPing(g.x, g.y, '#69f0ae', '🚪 CỔNG THOÁT (T1)!', isOnlineHost, 0);
        }
        const w = st.players[st.wardenSlot];
        if (w) {
          this.emitCallout(w.x, w.y - 0.8, '🔥 NGHI THỨC XONG — CUỒNG NỘ!', '#ff5252', isOnlineHost, w.floor || 0);
        }
      }

      // Count escaped / dead / alive / captured runners & check match end
      let escaped = 0, dead = 0, alive = 0, captured = 0;
      for (const p of st.players) {
        if (p.isWarden) continue;
        if (p.status === 'escaped') escaped++;
        else if (p.status === 'dead') dead++;
        else if (p.status === 'alive') alive++;
        else if (p.status === 'captured') captured++;
      }
      // If NO living teammate remains to rescue and at least 1 runner is captured -> end match immediately!
      if (alive === 0 && captured > 0) {
        for (const p of st.players) {
          if (!p.isWarden && (p.status === 'captured' || p.status === 'downed')) {
            p.status = 'dead';
            p.captureCount = this.C.MAX_CAPTURES;
            p.captureTimer = 0;
            dead++;
          }
        }
      }
      st.escapedCount = escaped;
      st.deadCount = dead;

      if (escaped + dead >= 4 || st.time <= 0) {
        this.finishMatch(isOnlineHost);
      }

      this.tickCameraAndVfx(dt, st.mySlot);
      if (isOnlineHost) this.maybeBroadcastSnapshot(dt);
    }

    // ==================== CLIENT TICK (SMOOTH 60FPS LOCAL PREDICTION) ====================
    updateClient(dt, localInput) {
      const st = this.state;
      if (!st) return;

      if (st.phase === 'reveal') {
        st.revealTimer = Math.max(0, st.revealTimer - dt);
        if (st.revealTimer <= 0) st.phase = 'ritual';
        this.tickCameraAndVfx(dt, st.mySlot);
        return;
      }

      if (st.phase === 'ritual' || st.phase === 'endgame') {
        st.time = Math.max(0, st.time - dt);
      }
      if (st.blackoutTimer > 0) st.blackoutTimer = Math.max(0, st.blackoutTimer - dt);

      const me = st.players[st.mySlot];
      if (me && (st.phase === 'ritual' || st.phase === 'endgame') && (me.status === 'alive' || me.status === 'downed')) {
        if (!me.isWarden) {
          this.updateLocalSkillCheck(dt, me, localInput, false, true);
          if (this.skillCheck.active) {
            localInput = Object.assign({}, localInput, { interact: true, dx: 0, dy: 0 });
          }
        }
        if (me.skill1Cd > 0) me.skill1Cd = Math.max(0, me.skill1Cd - dt);
        if (me.skill2Cd > 0) me.skill2Cd = Math.max(0, me.skill2Cd - dt);
        if (me.attackCd > 0) me.attackCd = Math.max(0, me.attackCd - dt);
        if (me.stunTimer > 0) me.stunTimer = Math.max(0, me.stunTimer - dt);
        if (me.trappedTimer > 0) me.trappedTimer = Math.max(0, me.trappedTimer - dt);
        if (me.slowTimer > 0) me.slowTimer = Math.max(0, me.slowTimer - dt);
        if (me.boostTimer > 0) me.boostTimer = Math.max(0, me.boostTimer - dt);
        if (me.ghostDashTimer > 0) me.ghostDashTimer = Math.max(0, me.ghostDashTimer - dt);
        if (me.banishedTimer > 0) me.banishedTimer = Math.max(0, me.banishedTimer - dt);
        if (me.stairCd > 0) me.stairCd = Math.max(0, me.stairCd - dt);
        if (me.floorFlash > 0) me.floorFlash = Math.max(0, me.floorFlash - dt);
        if (me.localActionGrace > 0) me.localActionGrace = Math.max(0, me.localActionGrace - dt);

        const oldX = me.x, oldY = me.y;
        const canControl = me.stunTimer <= 0 && me.trappedTimer <= 0 && me.banishedTimer <= 0 && me.inCloset < 0;

        if (me.inCloset >= 0) {
          me.moving = false;
          me.sprinting = false;
          me.stamina = Math.min(this.C.STAMINA_MAX, me.stamina + this.C.STAMINA_REGEN * 1.45 * dt);
          if (me.fatigued && me.stamina >= this.C.STAMINA_FATIGUE) me.fatigued = false;
        } else if (me.dashTimer > 0) {
          me.dashTimer -= dt;
          this.movePlayer(me, me.dashVx * dt, me.dashVy * dt, false);
          me.moving = true;
          me.animTime += dt * 1.4;
        } else if (canControl) {
          const inp = localInput;
          const moving = Math.hypot(inp.dx, inp.dy) > 0.05;
          const holdingInteract = inp.interact && !me.isWarden && me.status === 'alive';
          me.moving = moving && !holdingInteract;
          if (moving) {
            me.facingX = inp.dx;
            me.facingY = inp.dy;
          }

          const canSprint = inp.sprint && me.moving && me.status === 'alive' && !me.fatigued && me.stamina > 1;
          me.sprinting = canSprint;
          if (canSprint) {
            me.stamina = Math.max(0, me.stamina - this.C.STAMINA_DRAIN * dt);
            if (me.stamina <= 0.5) me.fatigued = true;
          } else {
            me.stamina = Math.min(this.C.STAMINA_MAX, me.stamina + this.C.STAMINA_REGEN * dt);
            if (me.fatigued && me.stamina >= this.C.STAMINA_FATIGUE) me.fatigued = false;
          }

          if (me.moving) {
            const sp = this.computeMoveSpeed(me, canSprint, 1.0);
            const phaseWalls = me.isWarden && me.ghostDashTimer > 0;
            this.movePlayer(me, inp.dx * sp * dt, inp.dy * sp * dt, phaseWalls);
            me.animTime += dt * (canSprint ? 1.35 : 1.0);
          }
        } else {
          me.moving = false;
        }

        me.vx = dt > 0.001 ? (me.x - oldX) / dt : 0;
        me.vy = dt > 0.001 ? (me.y - oldY) / dt : 0;

        // Compute client-side contextual interact prompt for responsive HUD
        this.computeInteractHint(me);

        // Client-side cooldown gate BEFORE sending action packets (zero spam!)
        const wantAttack = !!(localInput.attack && me.isWarden && me.attackCd <= 0 && canControl);
        const wantS1 = !!(localInput.skill1 && me.status === 'alive' && me.skill1Cd <= 0 && canControl);
        const wantS2 = !!(localInput.skill2 && me.isWarden && me.skill2Cd <= 0 && canControl);
        const wantItem = !!(localInput.useItem && !me.isWarden && me.status === 'alive' && me.gear && canControl);

        // Optimistic brief local lock so mashing keys cannot queue duplicate skills before next rsnap
        if (wantAttack) me.attackCd = Math.max(me.attackCd, 0.9);
        if (wantS1) me.skill1Cd = Math.max(me.skill1Cd, 1.2);
        if (wantS2) me.skill2Cd = Math.max(me.skill2Cd, 1.2);
        if (wantItem) me.gear = null;

        // Send compact rcpos to Host
        this.inputAccum += dt;
        const dirSig = `${Math.round(localInput.dx * 3)},${Math.round(localInput.dy * 3)},${localInput.interact ? 1 : 0}`;
        const hasAction = wantAttack || wantS1 || wantS2 || wantItem;
        const rate = (RN.Net.isFastServer ? 0.05 : 0.075);
        if (hasAction || dirSig !== this.lastDirSig || this.inputAccum >= rate) {
          this.lastDirSig = dirSig;
          this.inputAccum = 0;
          RN.Net.send({
            t: 'rcpos',
            sl: st.mySlot,
            x: +me.x.toFixed(3),
            y: +me.y.toFixed(3),
            vx: +me.vx.toFixed(2),
            vy: +me.vy.toFixed(2),
            fx: +me.facingX.toFixed(2),
            fy: +me.facingY.toFixed(2),
            mv: me.moving ? 1 : 0,
            sp: me.sprinting ? 1 : 0,
            st: Math.round(me.stamina),
            fg: me.fatigued ? 1 : 0,
            ia: localInput.interact ? 1 : 0,
            ak: wantAttack ? 1 : 0,
            s1: wantS1 ? 1 : 0,
            s2: wantS2 ? 1 : 0,
            it: wantItem ? 1 : 0,
            seq: me.posSeq
          });
        }
      }

      // Smoothly interpolate all other players
      for (const p of st.players) {
        if (p.emoteTimer > 0) p.emoteTimer = Math.max(0, p.emoteTimer - dt);
        if (p.index === st.mySlot) continue;
        p.x = RN.lerp(p.x, p.targetX, Math.min(1, dt * 15));
        p.y = RN.lerp(p.y, p.targetY, Math.min(1, dt * 15));
        if (p.moving) p.animTime += dt;
      }

      // Advance projectiles slightly visually between snaps
      for (const pr of st.projectiles) {
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
      }

      this.tickCameraAndVfx(dt, st.mySlot);
    }

    // ==================== PLAYER SIMULATION (AUTHORITATIVE HOST) ====================
    updatePlayerHost(p, dt, localInput, isOnlineHost) {
      const st = this.state;
      const C = this.C;

      if (p.skill1Cd > 0) p.skill1Cd = Math.max(0, p.skill1Cd - dt);
      if (p.skill2Cd > 0) p.skill2Cd = Math.max(0, p.skill2Cd - dt);
      if (p.attackCd > 0) p.attackCd = Math.max(0, p.attackCd - dt);
      if (p.attackAnim > 0) p.attackAnim = Math.max(0, p.attackAnim - dt);
      if (p.stunTimer > 0) {
        p.stunTimer = Math.max(0, p.stunTimer - dt);
        if (p.stunTimer <= 0 && p.isWarden) {
          p.stunImmuneTimer = C.STUN_IMMUNE_AFTER;
        }
      }
      if (p.stunImmuneTimer > 0) p.stunImmuneTimer = Math.max(0, p.stunImmuneTimer - dt);
      if (p.trappedTimer > 0) p.trappedTimer = Math.max(0, p.trappedTimer - dt);
      if (p.slowTimer > 0) p.slowTimer = Math.max(0, p.slowTimer - dt);
      if (p.boostTimer > 0) p.boostTimer = Math.max(0, p.boostTimer - dt);
      if (p.senseTimer > 0) p.senseTimer = Math.max(0, p.senseTimer - dt);
      if (p.huntAuraTimer > 0) p.huntAuraTimer = Math.max(0, p.huntAuraTimer - dt);
      if (p.revealedTimer > 0) p.revealedTimer = Math.max(0, p.revealedTimer - dt);
      if (p.hurtFlash > 0) p.hurtFlash = Math.max(0, p.hurtFlash - dt);
      if (p.emoteTimer > 0) p.emoteTimer = Math.max(0, p.emoteTimer - dt);
      if (p.stairCd > 0) p.stairCd = Math.max(0, p.stairCd - dt);
      if (p.floorFlash > 0) p.floorFlash = Math.max(0, p.floorFlash - dt);
      p.interactLabel = '';
      p.interactProg = 0;

      // Warden Banished (HP depleted by Runners fighting back!)
      if (p.isWarden && p.banishedTimer > 0) {
        p.banishedTimer = Math.max(0, p.banishedTimer - dt);
        p.moving = false;
        if (p.banishedTimer <= 0) {
          p.hp = p.maxHp;
          p.stunImmuneTimer = C.STUN_IMMUNE_AFTER;
          this.emitCallout(p.x, p.y - 0.7, '👹 ÁC LINH HỒI PHỤC!', '#ff5252', isOnlineHost, p.floor);
        }
        return;
      }

      // Escaped or Dead Runner does nothing
      if (p.status === 'escaped' || p.status === 'dead') {
        if (p.inCloset >= 0) this.exitCloset(p, isOnlineHost, true);
        p.moving = false;
        return;
      }

      // Hiding inside Wooden Wardrobe Closet!
      if (!p.isWarden && p.inCloset >= 0 && p.status === 'alive') {
        p.moving = false;
        p.sprinting = false;
        p.stamina = Math.min(C.STAMINA_MAX, p.stamina + C.STAMINA_REGEN * 1.45 * dt);
        if (p.fatigued && p.stamina >= C.STAMINA_FATIGUE) p.fatigued = false;
        p.closetTimer += dt;
        p.interactLabel = '[F] hoặc [Space] Bước Ra Khỏi Tủ Gỗ';

        // Anti-camp breathing sound if staying inside a closet for too long!
        if (p.closetTimer >= (p.closetNextPing || C.CLOSET_BREATH_WARN || 22)) {
          p.closetNextPing = p.closetTimer + 5.0;
          this.playSfxAndSync('ritual_tick', isOnlineHost);
          this.emitPing(p.x, p.y, '#ff9100', '😮‍💨 TIẾNG THỞ TRONG TỦ!', isOnlineHost, p.floor);
          this.emitCallout(p.x, p.y - 0.65, '😮‍💨 NGẠT THỞ — LỘ TIẾNG TỦ!', '#ffab40', isOnlineHost, p.floor);
        }

        // Smart Bot leaves closet once Warden moves far away or goes to another floor
        if (p.isBot && p.closetTimer > 2.2) {
          const w = st.players[st.wardenSlot];
          const wSafe = !w || w.floor !== p.floor || Math.hypot(w.x - p.x, w.y - p.y) > 8.2;
          if (wSafe || p.closetTimer > 14) {
            this.exitCloset(p, isOnlineHost, false);
          }
        }
        return;
      }

      // Captured Runner (1st strike: sealed in chains waiting for teammate rescue!)
      if (p.status === 'captured') {
        p.moving = false;
        p.captureTimer -= dt;
        if (p.captureTimer <= 0) {
          p.status = 'dead';
          p.captureCount = C.MAX_CAPTURES;
          this.playSfxAndSync('banish', isOnlineHost);
          this.emitBurst(p.x, p.y, '#ff1744', 28, isOnlineHost, p.floor);
          this.emitCallout(p.x, p.y - 0.7, `💀 ${p.name} HẾT SINH LỰC — HỒN TAN!`, '#ff5252', isOnlineHost, p.floor);
        }
        return;
      }

      // Downed Runner bleedout countdown -> triggers Capture (1st) or Death (2nd)
      if (p.status === 'downed') {
        p.bleedTimer -= dt;
        if (p.bleedTimer <= 0) {
          this.captureRunner(p, isOnlineHost);
          return;
        }
      }

      // Check Spirit Trap collision for alive runners on the SAME floor!
      if (!p.isWarden && p.status === 'alive' && p.trappedTimer <= 0) {
        for (let i = st.traps.length - 1; i >= 0; i--) {
          const tr = st.traps[i];
          if ((tr.floor || 0) === p.floor && Math.hypot(p.x - tr.x, p.y - tr.y) < 0.65) {
            st.traps.splice(i, 1);
            p.trappedTimer = 2.6;
            p.revealedTimer = Math.max(p.revealedTimer, 4.5);
            this.damageRunner(p, 20, '🕸️ DÍNH BẪY CHẠC MA!', isOnlineHost);
            this.playSfxAndSync('trap_snap', isOnlineHost);
            this.emitPing(p.x, p.y, '#ff7043', '🕸️ DÍNH BẪY!', isOnlineHost, p.floor);
            this.syncForcePos(p, isOnlineHost);
            break;
          }
        }
      }

      // Check if Warden stepped into Pháp Sư's Ward Circle on the SAME floor
      if (p.isWarden) {
        for (const wd of st.wards) {
          if ((wd.floor || 0) === p.floor && Math.hypot(p.x - wd.x, p.y - wd.y) < wd.radius) {
            p.slowTimer = Math.max(p.slowTimer, 0.25);
          }
        }
      }

      // Handle Remote Human Client (slot > 0 and !isBot)
      const isRemoteHuman = isOnlineHost && !p.isBot && p.index !== st.mySlot;
      if (isRemoteHuman) {
        const rs = this.remoteInputs[p.index];
        if (p.dashTimer > 0) {
          p.dashTimer -= dt;
          this.movePlayer(p, p.dashVx * dt, p.dashVy * dt, false);
          p.moving = true;
          p.animTime += dt * 1.4;
        } else if (p.ghostDashTimer > 0) {
          p.ghostDashTimer -= dt;
          this.movePlayer(p, p.ghostVx * dt, p.ghostVy * dt, true);
          p.moving = true;
          p.animTime += dt * 1.6;
          this.pushTrail(p);
        } else if (rs && rs.hasData && p.stunTimer <= 0 && p.trappedTimer <= 0) {
          const tx = RN.clamp(rs.x, 1.35, C.COLS - 1.35);
          const ty = RN.clamp(rs.y, 1.35, C.ROWS - 1.35);
          const stepX = (tx - p.x) * Math.min(1, dt * 20);
          const stepY = (ty - p.y) * Math.min(1, dt * 20);
          this.movePlayer(p, stepX, stepY, false);
          p.vx = rs.vx; p.vy = rs.vy;
          p.facingX = rs.fx; p.facingY = rs.fy;
          p.moving = rs.mv;
          p.sprinting = rs.sp;
          p.stamina = rs.st;
          p.fatigued = rs.fg;
          if (p.moving) p.animTime += dt;

          // Consume one-shot actions from remote client WITH strict cooldown checks!
          if (rs.attack) { rs.attack = false; if (p.isWarden && p.attackCd <= 0) this.performWardenAttack(p, isOnlineHost); }
          if (rs.s1) { rs.s1 = false; if (p.skill1Cd <= 0) this.performSkill1(p, isOnlineHost); }
          if (rs.s2) { rs.s2 = false; if (p.isWarden && p.skill2Cd <= 0) this.performWardenSkill2(p, isOnlineHost); }
          if (rs.item) { rs.item = false; if (!p.isWarden && p.gear) this.useRunnerGear(p, isOnlineHost); }
          if (rs.interact) { this.handleInteract(p, dt, isOnlineHost); }
        }
        this.checkGateEscape(p, isOnlineHost);
        return;
      }

      // Gather Input (Local Human or Smart Bot AI)
      let inp = { dx: 0, dy: 0, sprint: false, interact: false, attack: false, skill1: false, skill2: false, useItem: false, speedFactor: 1.0 };
      if (p.isBot) {
        inp = this.computeBotInput(p, dt);
      } else if (localInput) {
        inp = Object.assign(inp, localInput);
      }

      const oldX = p.x, oldY = p.y;

      // Active Dash / Knockback
      if (p.dashTimer > 0) {
        p.dashTimer -= dt;
        this.movePlayer(p, p.dashVx * dt, p.dashVy * dt, false);
        p.moving = true;
        p.animTime += dt * 1.4;
        this.pushTrail(p);
        return;
      }

      // Cô Hồn Ghost Phase Dash (moves THROUGH interior walls!)
      if (p.ghostDashTimer > 0) {
        p.ghostDashTimer -= dt;
        const dx = Math.hypot(inp.dx, inp.dy) > 0.1 ? inp.dx : p.ghostVx;
        const dy = Math.hypot(inp.dx, inp.dy) > 0.1 ? inp.dy : p.ghostVy;
        const l = Math.hypot(dx, dy) || 1;
        p.facingX = dx / l; p.facingY = dy / l;
        this.movePlayer(p, (dx / l) * 9.2 * dt, (dy / l) * 9.2 * dt, true);
        p.moving = true;
        p.animTime += dt * 1.6;
        this.pushTrail(p);
        if (p.ghostDashTimer <= 0) {
          this.ejectFromWall(p);
        }
        return;
      }

      // Stunned or Trapped
      if (p.stunTimer > 0 || p.trappedTimer > 0) {
        p.moving = false;
        p.animTime += dt;
        return;
      }

      // Actions
      if (inp.useStair) {
        if (this.useStairs(p, inp.useStair, isOnlineHost)) return;
      }
      if (inp.enterCloset && !p.isWarden) {
        if (this.enterCloset(p, inp.enterCloset, isOnlineHost)) return;
      }
      if (inp.checkCloset && p.isWarden) {
        if (this.checkClosetByWarden(p, inp.checkCloset, isOnlineHost)) return;
      }
      if (p.isWarden) {
        if (inp.attack && p.attackCd <= 0) this.performWardenAttack(p, isOnlineHost);
        if (inp.skill1 && p.skill1Cd <= 0) this.performSkill1(p, isOnlineHost);
        if (inp.skill2 && p.skill2Cd <= 0) this.performWardenSkill2(p, isOnlineHost);
      } else if (p.status === 'alive') {
        if (inp.skill1 && p.skill1Cd <= 0) this.performSkill1(p, isOnlineHost);
        if (inp.useItem && p.gear) this.useRunnerGear(p, isOnlineHost);
      }

      // Interact (Hold [F])
      let busyInteracting = false;
      if (inp.interact) {
        busyInteracting = this.handleInteract(p, dt, isOnlineHost);
      } else {
        this.computeInteractHint(p);
      }

      // Movement & Stamina
      const moving = !busyInteracting && Math.hypot(inp.dx, inp.dy) > 0.05;
      p.moving = moving;
      if (Math.hypot(inp.dx, inp.dy) > 0.05) {
        p.facingX = inp.dx;
        p.facingY = inp.dy;
      }

      const canSprint = inp.sprint && moving && p.status === 'alive' && !p.fatigued && p.stamina > 1;
      p.sprinting = canSprint;
      if (canSprint) {
        p.stamina = Math.max(0, p.stamina - C.STAMINA_DRAIN * dt);
        if (p.stamina <= 0.5) p.fatigued = true;
      } else {
        p.stamina = Math.min(C.STAMINA_MAX, p.stamina + C.STAMINA_REGEN * dt);
        if (p.fatigued && p.stamina >= C.STAMINA_FATIGUE) p.fatigued = false;
      }

      if (moving) {
        const sp = this.computeMoveSpeed(p, canSprint, inp.speedFactor);
        this.movePlayer(p, inp.dx * sp * dt, inp.dy * sp * dt, false);
        p.animTime += dt * (canSprint ? 1.35 : 1.0);
        const grid = this.getGrid(p.floor);
        const gx = RN.clamp(Math.floor(p.x), 0, C.COLS - 1);
        const gy = RN.clamp(Math.floor(p.y), 0, C.ROWS - 1);
        const tile = grid && grid[gy] ? grid[gy][gx] : 0;
        if (p.isWarden) {
          if (Math.random() < (canSprint ? 0.45 : 0.25)) {
            this.spawnParticle(p.x + (Math.random() - 0.5) * 0.3, p.y + 0.22, -inp.dx * 0.4, -inp.dy * 0.4 - 0.4, 'rgba(30,0,10,0.65)', 3.6, 0.42, p.floor, 'smoke');
          }
        } else if (tile === this.T.MUD && Math.random() < 0.36) {
          this.spawnParticle(p.x, p.y + 0.22, (Math.random() - 0.5) * 1.4, -1.1, 'rgba(130, 175, 195, 0.65)', 2.8, 0.3, p.floor, 'dot');
        } else if (canSprint && Math.random() < 0.38) {
          const dustCol = tile === this.T.WOOD ? 'rgba(205,175,140,0.52)' : 'rgba(210,215,225,0.52)';
          this.spawnParticle(p.x, p.y + 0.22, -inp.dx * 0.8 + (Math.random() - 0.5) * 0.5, -inp.dy * 0.8 - 0.2, dustCol, 3.0, 0.32, p.floor, 'dot');
        } else if (Math.random() < 0.12) {
          this.spawnParticle(p.x, p.y + 0.24, -inp.dx * 0.3, -inp.dy * 0.3, 'rgba(195,195,205,0.34)', 2.1, 0.24, p.floor, 'dot');
        }
        if (!p.isWarden && p.hp > 0 && p.hp < p.maxHp * 0.5 && Math.random() < 0.16) {
          this.spawnParticle(p.x + (Math.random() - 0.5) * 0.2, p.y + 0.18, (Math.random() - 0.5) * 0.4, 0.3, 'rgba(210, 18, 35, 0.85)', 2.5, 0.55, p.floor, 'blood');
        }
      }

      p.vx = dt > 0.001 ? (p.x - oldX) / dt : 0;
      p.vy = dt > 0.001 ? (p.y - oldY) / dt : 0;

      if (p.boostTimer > 0) this.pushTrail(p);
      else if (p.trail.length) p.trail.shift();

      this.checkGateEscape(p, isOnlineHost);
    }

    computeMoveSpeed(p, sprinting, speedFactor) {
      const st = this.state;
      const C = this.C;
      const D = this.D;
      if (p.status === 'downed') return C.CRAWL_SPEED;

      let sp;
      if (p.isWarden) {
        const wDef = D.WARDEN_BY_ID[p.wardenId] || D.WARDENS[0];
        sp = C.WARDEN_SPEED * wDef.speedMult;
        if (st.endgame) sp *= 1.10;
        if (p.huntAuraTimer > 0) sp *= 1.16;
        if (st.blackoutTimer > 0) sp *= 1.18;
        if (p.attackAnim > 0.15) sp *= 0.68; // brief swing recovery
      } else {
        const rDef = D.ROLE_BY_ID[p.roleId] || D.RUNNER_ROLES[0];
        sp = C.RUNNER_SPEED * rDef.speedMult;
      }

      sp *= (speedFactor || 1.0);
      if (sprinting) sp *= C.SPRINT_MULT;
      if (p.boostTimer > 0) sp *= 1.28;
      if (p.slowTimer > 0) sp *= 0.64;

      const gx = RN.clamp(Math.floor(p.x), 0, C.COLS - 1);
      const gy = RN.clamp(Math.floor(p.y), 0, C.ROWS - 1);
      const grid = this.getGrid(p.floor);
      if (grid[gy] && grid[gy][gx] === this.T.MUD && !sprinting && p.boostTimer <= 0) {
        sp *= 0.74;
      }
      return sp;
    }

    movePlayer(p, stepX, stepY, phaseInteriorWalls) {
      const st = this.state;
      const C = this.C;
      const T = this.T;
      const grid = this.getGrid(p.floor);
      const r = C.PLAYER_RADIUS;

      const isFree = (cx, cy) => {
        const x = Math.floor(cx), y = Math.floor(cy);
        if (x < 0 || y < 0 || x >= C.COLS || y >= C.ROWS) return false;
        if (x === 0 || y === 0 || x === C.COLS - 1 || y === C.ROWS - 1) {
          // Allow stepping onto open Exit Gate (Floor 1)!
          if (!p.isWarden && p.floor === 0 && p.status === 'alive' && grid[y][x] === T.GATE_TILE) {
            return st.map.gates.some(g => g.open && Math.abs(g.gy - y) === 0 && (x === g.gx || x === g.gx + 1));
          }
          return false;
        }
        if (phaseInteriorWalls) return true;
        return grid[y][x] !== T.WALL && grid[y][x] !== T.GATE_TILE;
      };

      const blocked = (nx, ny) => (
        !isFree(nx - r, ny - r) ||
        !isFree(nx + r, ny - r) ||
        !isFree(nx - r, ny + r) ||
        !isFree(nx + r, ny + r)
      );

      let moved = false;
      if (stepX && !blocked(p.x + stepX, p.y)) { p.x += stepX; moved = true; }
      if (stepY && !blocked(p.x, p.y + stepY)) { p.y += stepY; moved = true; }

      if (!moved && !phaseInteriorWalls) {
        const cx = Math.floor(p.x), cy = Math.floor(p.y);
        const s = Math.hypot(stepX, stepY);
        if (Math.abs(stepX) > 0.001 && isFree(cx + Math.sign(stepX) + 0.5, cy + 0.5)) {
          const diff = cy + 0.5 - p.y;
          p.y += Math.sign(diff) * Math.min(s * 0.9, Math.abs(diff));
        }
        if (Math.abs(stepY) > 0.001 && isFree(cx + 0.5, cy + Math.sign(stepY) + 0.5)) {
          const diff = cx + 0.5 - p.x;
          p.x += Math.sign(diff) * Math.min(s * 0.9, Math.abs(diff));
        }
      }

      p.x = RN.clamp(p.x, 0.5, C.COLS - 0.5);
      p.y = RN.clamp(p.y, 0.5, C.ROWS - 0.5);
    }

    ejectFromWall(p) {
      const C = this.C;
      const grid = this.getGrid(p.floor);
      const gx = RN.clamp(Math.floor(p.x), 1, C.COLS - 2);
      const gy = RN.clamp(Math.floor(p.y), 1, C.ROWS - 2);
      if (grid[gy][gx] !== this.T.WALL) return;
      for (let rad = 1; rad <= 4; rad++) {
        for (let dy = -rad; dy <= rad; dy++) {
          for (let dx = -rad; dx <= rad; dx++) {
            const nx = gx + dx, ny = gy + dy;
            if (nx > 0 && ny > 0 && nx < C.COLS - 1 && ny < C.ROWS - 1 && grid[ny][nx] !== this.T.WALL) {
              p.x = nx + 0.5;
              p.y = ny + 0.5;
              return;
            }
          }
        }
      }
    }

    pushTrail(p) {
      if (Math.random() < 0.5) {
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 6) p.trail.shift();
      }
    }

    // ==================== INTERACTIONS (CHESTS, ALTARS, STAIRS, CLOSETS, REVIVE, BANISH, GATES) ====================
    computeInteractHint(p) {
      const st = this.state;
      p.interactLabel = '';
      p.interactProg = 0;

      if (!p.isWarden && p.inCloset >= 0 && p.status === 'alive') {
        p.interactLabel = '[F] hoặc [Space] 🚪 Bước Ra Khỏi Tủ Gỗ';
        return;
      }

      if (p.isWarden) {
        const downed = st.players.find(o => !o.isWarden && o.status === 'downed' && (o.floor || 0) === p.floor && Math.hypot(o.x - p.x, o.y - p.y) < 1.65);
        if (downed) {
          p.interactLabel = downed.captureCount >= 1
            ? `[F] BẮT LẦN 2 — KẾT LIỄU ${downed.name}!`
            : `[F] Bắt Trói Hồn ${downed.name} (Lần 1/2)`;
          p.interactProg = downed.banishProg;
          return;
        }
        const stair = this.findNearStair(p);
        if (stair) {
          p.interactLabel = p.floor === 0
            ? `[F] 🪜 Leo ${stair.name} Lên Tầng 2`
            : `[F] 🪜 Đi ${stair.name} Xuống Tầng 1`;
          return;
        }
        const cl = this.findNearCloset(p, false);
        if (cl) {
          p.interactLabel = `[F] 🚪 Mở Kiểm Tra Tủ Gỗ`;
        }
        return;
      }

      if (p.status !== 'alive') return;

      // 1. Rescue captured or revive downed teammate (same floor)
      const needHelp = st.players.find(o => o !== p && !o.isWarden && (o.status === 'captured' || o.status === 'downed') && (o.floor || 0) === p.floor && Math.hypot(o.x - p.x, o.y - p.y) < 1.8);
      if (needHelp) {
        p.interactLabel = needHelp.status === 'captured'
          ? `[F] Giải Cứu ${needHelp.name} khỏi Xích Phong Ấn!`
          : `[F] Cứu Dậy ${needHelp.name}`;
        p.interactProg = needHelp.reviveProg;
        return;
      }

      // 2. Unseal Exit Gate (Endgame, Floor 1)
      if (st.endgame) {
        const gate = st.map.gates.find(g => !g.open && (g.floor || 0) === p.floor && Math.hypot(g.x - p.x, g.y - p.y) < 2.25);
        if (gate) {
          p.interactLabel = `[F] Mở Cổng Thoát Hiểm (${Math.round(gate.progress * 100)}%) • Vòng Xanh`;
          p.interactProg = gate.progress;
          return;
        }
      }

      // 3. Ritual Altar (same floor)
      const altar = st.map.altars.find(a => !a.done && (a.floor || 0) === p.floor && Math.hypot(a.x - p.x, a.y - p.y) < 2.05);
      if (altar) {
        p.interactLabel = p.relic
          ? `[F] Dâng Lễ & Làm Nghi Thức (${Math.round(altar.progress * 100)}%)`
          : `[F] Bấm F Làm Nghi Thức (${Math.round(altar.progress * 100)}%)`;
        p.interactProg = altar.progress;
        return;
      }

      // 4. Search Chest (same floor)
      const chest = st.map.chests.find(c => !c.opened && (c.floor || 0) === p.floor && Math.hypot(c.x - p.x, c.y - p.y) < 1.75);
      if (chest) {
        p.interactLabel = `[F] Bấm F Mở Khóa Rương Cổ (${Math.round(chest.progress * 100)}%)`;
        p.interactProg = chest.progress;
        return;
      }

      // 5. Staircase (Floor 1 <-> Floor 2)
      const stair = this.findNearStair(p);
      if (stair) {
        p.interactLabel = p.floor === 0
          ? `[F] 🪜 Leo ${stair.name} Lên Tầng 2`
          : `[F] 🪜 Đi ${stair.name} Xuống Tầng 1`;
        return;
      }

      // 6. Hiding Wardrobe Closet (same floor, empty)
      const cl = this.findNearCloset(p, true);
      if (cl) {
        p.interactLabel = `[F] 🚪 Trốn Vào Trong Tủ Gỗ`;
      }
    }

    completeGateOpen(gate, isOnlineHost) {
      if (gate.open) return;
      const fl = gate.floor || 0;
      gate.open = true;
      gate.progress = 1;
      this.playSfxAndSync('gate_open', isOnlineHost);
      this.emitRing(gate.x, gate.y, 0.4, 4.5, '#69f0ae', 0.6, isOnlineHost, fl);
      this.emitPing(gate.x, gate.y, '#69f0ae', '🚪 CỔNG ĐÃ MỞ! (T1)', isOnlineHost, fl);
      this.emitCallout(gate.x, gate.y + (gate.side === 'top' ? 1 : -1), '🚪 CỔNG MỞ! THOÁT MAU!', '#69f0ae', isOnlineHost, fl);
    }

    completeAltarRitual(altar, isOnlineHost) {
      if (altar.done) return;
      const fl = altar.floor || 0;
      altar.done = true;
      altar.progress = 1;
      altar.beingWorked = false;
      this.state.stats.ritualsDone++;
      this.playSfxAndSync('ritual_done', isOnlineHost);
      this.emitBurst(altar.x, altar.y, '#4fc3f7', 34, isOnlineHost, fl);
      this.emitRing(altar.x, altar.y, 0.4, 5.2, '#ffd54f', 0.65, isOnlineHost, fl);
      this.emitPing(altar.x, altar.y, '#ffd54f', `☯️ XONG TẾ ĐÀN (T${fl + 1})!`, isOnlineHost, fl);
      this.emitCallout(altar.x, altar.y - 0.7, `☯️ XONG ${altar.name.toUpperCase()}!`, '#69f0ae', isOnlineHost, fl);
      this.emitShake(8, isOnlineHost);
    }

    completeChestOpen(p, chest, isOnlineHost) {
      if (chest.opened) return;
      const D = this.D;
      const fl = chest.floor || 0;
      chest.opened = true;
      chest.progress = 1;
      this.state.stats.chestsOpened++;
      this.playSfxAndSync('chest_open', isOnlineHost);
      if (chest.loot.kind === 'relic') {
        if (!p.relic) {
          p.relic = chest.loot.id;
          const rObj = D.RELICS.find(r => r.id === chest.loot.id);
          this.emitCallout(p.x, p.y - 0.6, `${rObj.icon} NHẶT ${rObj.name.toUpperCase()}!`, '#ffd54f', isOnlineHost, fl);
        } else {
          const bonusGear = D.GEAR_POOL[Math.floor(Math.random() * D.GEAR_POOL.length)];
          p.gear = bonusGear;
          const gObj = D.GEAR_ITEMS[bonusGear];
          this.emitCallout(p.x, p.y - 0.6, `${gObj.icon} NHẶT ${gObj.name.toUpperCase()}!`, gObj.color, isOnlineHost, fl);
        }
      } else {
        p.gear = chest.loot.id;
        const gObj = D.GEAR_ITEMS[chest.loot.id];
        this.emitCallout(p.x, p.y - 0.6, `${gObj.icon} NHẶT ${gObj.name.toUpperCase()}!`, gObj.color, isOnlineHost, fl);
      }
      this.emitBurst(chest.x, chest.y, '#ffd54f', 16, isOnlineHost, fl);
    }

    maybeBotSkillCheck(p, kind, obj, dt, isOnlineHost) {
      if (!p.isBot) return;
      if (!p._botScTimer) p._botScTimer = 2.6 + Math.random() * 1.6;
      p._botScTimer -= dt;
      if (p._botScTimer > 0) return;
      p._botScTimer = 2.7 + Math.random() * 1.7;
      const diff = this.state.difficulty || 'normal';
      const missRate = diff === 'hard' ? 0.06 : (diff === 'easy' ? 0.25 : 0.14);
      const r = Math.random();
      const out = r < missRate ? 'miss' : (r > 0.72 ? 'great' : 'good');
      this.applySkillCheckOutcome(p, kind, obj.id, out, isOnlineHost);
    }

    captureRunner(target, isOnlineHost) {
      const C = this.C;
      const fl = target.floor || 0;
      target.captureCount = (target.captureCount || 0) + 1;
      target.reviveProg = 0;
      target.banishProg = 0;
      target.bleedTimer = C.BLEEDOUT_TIME;

      if (target.captureCount >= C.MAX_CAPTURES) {
        // 2nd capture -> INSTANT DEATH!
        target.status = 'dead';
        target.captureTimer = 0;
        this.playSfxAndSync('banish', isOnlineHost);
        this.emitBurst(target.x, target.y, '#ff1744', 32, isOnlineHost, fl);
        this.emitRing(target.x, target.y, 0.2, 3.4, '#ff1744', 0.55, isOnlineHost, fl);
        this.emitPing(target.x, target.y, '#ff1744', `💀 ${target.name} BỊ BẮT LẦN 2 — CHẾT!`, isOnlineHost, fl);
        this.emitCallout(target.x, target.y - 0.75, `💀 BỊ BẮT LẦN 2 — HỒN TAN!`, '#ff5252', isOnlineHost, fl);
        this.emitShake(11, isOnlineHost);
      } else {
        // 1st capture -> Trapped in spirit chains, teammates can rescue — UNLESS no alive teammate remains!
        target.status = 'captured';
        target.captureTimer = C.CAPTURE_SURVIVE_TIME;
        const anyAliveLeft = this.state.players.some(p => !p.isWarden && p.status === 'alive');
        if (!anyAliveLeft) {
          for (const p of this.state.players) {
            if (!p.isWarden && (p.status === 'captured' || p.status === 'downed')) {
              p.status = 'dead';
              p.captureCount = C.MAX_CAPTURES;
              p.captureTimer = 0;
            }
          }
          this.playSfxAndSync('banish', isOnlineHost);
          this.emitBurst(target.x, target.y, '#ff1744', 32, isOnlineHost, fl, 'blood');
          this.emitRing(target.x, target.y, 0.2, 3.6, '#ff1744', 0.55, isOnlineHost, fl);
          this.emitCallout(target.x, target.y - 0.85, '💀 NGƯỜI CUỐI BỊ BẮT — HẾT ĐỒNG ĐỘI CỨU!', '#ff1744', isOnlineHost, fl);
          this.emitShake(12, isOnlineHost);
          return;
        }
        this.playSfxAndSync('trap_snap', isOnlineHost);
        this.emitBurst(target.x, target.y, '#ff7043', 26, isOnlineHost, fl);
        this.emitRing(target.x, target.y, 0.2, 3.0, '#ff7043', 0.5, isOnlineHost, fl);
        this.emitPing(target.x, target.y, '#ff9100', `⛓️ ${target.name} BỊ BẮT (T${fl + 1}) — CỨU MAU!`, isOnlineHost, fl);
        this.emitCallout(target.x, target.y - 0.75, `⛓️ BỊ BẮT LẦN 1! ĐỒNG ĐỘI CỨU NGAY!`, '#ffab40', isOnlineHost, fl);
        this.emitShake(9, isOnlineHost);
      }
    }

    handleInteract(p, dt, isOnlineHost) {
      const st = this.state;
      const C = this.C;
      const D = this.D;
      const fl = p.floor || 0;

      // Warden holding [F] near a downed runner on SAME floor -> Capture (1st = rescuable, 2nd = DEATH!)
      if (p.isWarden) {
        const downed = st.players.find(o => !o.isWarden && o.status === 'downed' && (o.floor || 0) === fl && Math.hypot(o.x - p.x, o.y - p.y) < 1.65);
        if (!downed) return false;
        downed.banishProg = Math.min(1, downed.banishProg + dt / C.CAPTURE_TIME);
        p.interactLabel = downed.captureCount >= 1
          ? `Đang bắt kết liễu ${downed.name} (Lần 2)...`
          : `Đang bắt trói ${downed.name} (Lần 1)...`;
        p.interactProg = downed.banishProg;
        if (downed.banishProg >= 1) {
          this.captureRunner(downed, isOnlineHost);
        }
        return true;
      }

      if (p.status !== 'alive' || p.inCloset >= 0) return false;
      const roleDef = D.ROLE_BY_ID[p.roleId] || D.RUNNER_ROLES[0];

      // 1. Rescue captured or revive downed teammate (same floor)!
      const needHelp = st.players.find(o => o !== p && !o.isWarden && (o.status === 'captured' || o.status === 'downed') && (o.floor || 0) === fl && Math.hypot(o.x - p.x, o.y - p.y) < 1.8);
      if (needHelp) {
        const wasCaptured = needHelp.status === 'captured';
        needHelp.reviveProg = Math.min(1, needHelp.reviveProg + (dt / C.REVIVE_TIME) * roleDef.reviveSpeed);
        p.interactLabel = wasCaptured ? `Đang giải cứu ${needHelp.name}...` : `Đang cứu ${needHelp.name}...`;
        p.interactProg = needHelp.reviveProg;
        if (needHelp.reviveProg >= 1) {
          needHelp.status = 'alive';
          needHelp.hp = Math.round(needHelp.maxHp * (wasCaptured ? 0.70 : 0.55));
          needHelp.bleedTimer = C.BLEEDOUT_TIME;
          needHelp.captureTimer = C.CAPTURE_SURVIVE_TIME;
          needHelp.reviveProg = 0;
          needHelp.banishProg = 0;
          needHelp.boostTimer = wasCaptured ? 2.2 : 1.6;
          st.stats.revives++;
          this.playSfxAndSync('revive', isOnlineHost);
          this.emitBurst(needHelp.x, needHelp.y, '#69f0ae', 22, isOnlineHost, fl);
          this.emitCallout(
            needHelp.x,
            needHelp.y - 0.65,
            wasCaptured ? '⛓️‍💥 GIẢI CỨU! (Lần bắt sau sẽ CHẾT!)' : '💚 CỨU THÀNH CÔNG!',
            '#69f0ae',
            isOnlineHost,
            fl
          );
        }
        return true;
      }

      // 2. Open Exit Gate (Endgame, Floor 1)
      if (st.endgame) {
        const gate = st.map.gates.find(g => !g.open && (g.floor || 0) === fl && Math.hypot(g.x - p.x, g.y - p.y) < 2.25);
        if (gate) {
          gate.progress = Math.min(1, gate.progress + dt / C.GATE_OPEN_TIME);
          p.interactLabel = `Đang mở cổng (${Math.round(gate.progress * 100)}%)...`;
          p.interactProg = gate.progress;
          this.maybeBotSkillCheck(p, 'gate', gate, dt, isOnlineHost);
          if (gate.progress >= 1) this.completeGateOpen(gate, isOnlineHost);
          return true;
        }
      }

      // 3. Ritual Altar (same floor)
      const altar = st.map.altars.find(a => !a.done && (a.floor || 0) === fl && Math.hypot(a.x - p.x, a.y - p.y) < 2.05);
      if (altar) {
        altar.beingWorked = true;
        if (p.relic) {
          const relicObj = D.RELICS.find(r => r.id === p.relic);
          p.relic = null;
          altar.relicsOffered++;
          altar.progress = Math.min(1, altar.progress + C.RELIC_BONUS_PCT);
          this.playSfxAndSync('pickup', isOnlineHost);
          this.emitBurst(altar.x, altar.y, relicObj ? relicObj.color : '#ffd54f', 22, isOnlineHost, fl);
          this.emitRing(altar.x, altar.y, 0.3, 3.0, '#ffd54f', 0.5, isOnlineHost, fl);
          this.emitPing(altar.x, altar.y, '#ffca28', `🕯️ DÂNG LỄ VẬT (T${fl + 1})!`, isOnlineHost, fl);
          this.emitCallout(altar.x, altar.y - 0.65, `✨ DÂNG ${relicObj ? relicObj.name.toUpperCase() : 'LỄ VẬT'}! +25%`, '#ffd54f', isOnlineHost, fl);
        }

        const inWard = st.wards.some(wd => (wd.floor || 0) === fl && Math.hypot(altar.x - wd.x, altar.y - wd.y) < wd.radius + 0.8);
        const speedMult = roleDef.ritualSpeed * (inWard ? 1.5 : 1.0);
        altar.progress = Math.min(1, altar.progress + (dt / C.RITUAL_BASE_TIME) * speedMult);
        altar.noiseTimer -= dt;
        if (altar.noiseTimer <= 0) {
          altar.noiseTimer = 4.6;
          this.playSfxAndSync('ritual_tick', isOnlineHost);
          this.emitPing(altar.x, altar.y, '#4fc3f7', `🔔 NIỆM CHÚ (T${fl + 1})`, isOnlineHost, fl);
        }

        p.interactLabel = `Nghi thức ${altar.name} (${Math.round(altar.progress * 100)}%)`;
        p.interactProg = altar.progress;
        this.maybeBotSkillCheck(p, 'altar', altar, dt, isOnlineHost);
        if (altar.progress >= 1) this.completeAltarRitual(altar, isOnlineHost);
        return true;
      }

      // 4. Search Chest (same floor)
      const chest = st.map.chests.find(c => !c.opened && (c.floor || 0) === fl && Math.hypot(c.x - p.x, c.y - p.y) < 1.75);
      if (chest) {
        chest.progress = Math.min(1, chest.progress + dt / C.CHEST_SEARCH_TIME);
        p.interactLabel = `Đang mở khóa rương (${Math.round(chest.progress * 100)}%)...`;
        p.interactProg = chest.progress;
        this.maybeBotSkillCheck(p, 'chest', chest, dt, isOnlineHost);
        if (chest.progress >= 1) this.completeChestOpen(p, chest, isOnlineHost);
        return true;
      }

      return false;
    }

    checkGateEscape(p, isOnlineHost) {
      const st = this.state;
      if (p.isWarden || p.floor !== 0 || p.inCloset >= 0 || p.status !== 'alive' || !st.endgame) return;
      for (const g of st.map.gates) {
        if (!g.open) continue;
        if (Math.hypot(p.x - g.x, p.y - g.y) < 1.35) {
          p.status = 'escaped';
          this.playSfxAndSync('escaped', isOnlineHost);
          this.emitBurst(p.x, p.y, '#69f0ae', 28, isOnlineHost, 0);
          this.emitCallout(p.x, p.y, `🏃 ${p.name} ĐÃ THOÁT HIỂM!`, '#69f0ae', isOnlineHost, 0);
          return;
        }
      }
    }

    // ==================== COMBAT, SKILLS & GEAR ====================
    performWardenAttack(w, isOnlineHost) {
      if (!w || !w.isWarden || w.attackCd > 0 || w.stunTimer > 0 || w.banishedTimer > 0) return;
      const st = this.state;
      const wfl = w.floor || 0;
      const wDef = this.D.WARDEN_BY_ID[w.wardenId] || this.D.WARDENS[0];
      w.attackCd = st.endgame ? wDef.attackCd * 0.90 : wDef.attackCd;
      w.attackAnim = 0.36;
      this.playSfxAndSync('slash', isOnlineHost);

      const flen = Math.hypot(w.facingX, w.facingY) || 1;
      const fx = w.facingX / flen, fy = w.facingY / flen;
      const ang = Math.atan2(fy, fx);
      this.emitRing(w.x + fx * 0.65, w.y + fy * 0.65, 0.25, wDef.attackRange * 0.85, '#ff1744', 0.26, isOnlineHost, wfl);
      this.emitSkillFx({
        kind: 'claw_slash',
        x: w.x + fx * 0.5,
        y: w.y + fy * 0.5,
        ang,
        color: wDef.id === 'ma_troi' ? '#76ff03' : '#ff1744',
        life: 0.34,
        maxLife: 0.34,
        floor: wfl
      }, isOnlineHost);

      // Lunge slightly forward
      this.movePlayer(w, fx * 0.32, fy * 0.32, false);

      let hitAny = false;
      for (const r of st.players) {
        if (r.isWarden || r.status !== 'alive' || r.inCloset >= 0 || (r.floor || 0) !== wfl) continue;
        const dx = r.x - w.x, dy = r.y - w.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= wDef.attackRange) {
          const dot = dist > 0.05 ? (dx * fx + dy * fy) / dist : 1;
          if (dot > -0.15 || dist < 0.95) {
            hitAny = true;
            this.damageRunner(r, wDef.attackDmg, `🩸 -${wDef.attackDmg} HP!`, isOnlineHost);
            if (r.index === st.mySlot) {
              st.horrorFlash = Math.max(st.horrorFlash, 0.72);
              st.horrorKind = 'hit';
            }
            if (r.status === 'alive') {
              r.boostTimer = Math.max(r.boostTimer, 1.35);
              r.dashVx = (dx / (dist || 1)) * 6.8;
              r.dashVy = (dy / (dist || 1)) * 6.8;
              r.dashTimer = 0.16;
              this.syncForcePos(r, isOnlineHost);
            }
          }
        }
      }
      if (hitAny) this.emitShake(8, isOnlineHost);
    }

    damageRunner(r, dmg, label, isOnlineHost) {
      const st = this.state;
      const fl = r.floor || 0;
      r.hp = Math.max(0, r.hp - dmg);
      r.hurtFlash = 0.45;
      this.playSfxAndSync('hurt', isOnlineHost);
      this.emitBurst(r.x, r.y, '#dc143c', 16, isOnlineHost, fl, 'blood');
      this.emitCallout(r.x, r.y - 0.55, label, '#ff5252', isOnlineHost, fl);

      if (r.hp <= 0 && r.status === 'alive') {
        r.status = 'downed';
        r.bleedTimer = this.C.BLEEDOUT_TIME;
        r.reviveProg = 0;
        r.banishProg = 0;
        st.stats.downs++;
        this.playSfxAndSync('downed', isOnlineHost);
        this.emitPing(r.x, r.y, '#ff1744', `🆘 ${r.name} GỤC NGÃ (T${fl + 1})!`, isOnlineHost, fl);
        this.emitCallout(r.x, r.y - 0.8, '🆘 GỤC NGÃ! CẦN CỨU!', '#ff1744', isOnlineHost, fl);
        this.emitShake(10, isOnlineHost);
      }
    }

    damageAndStunWarden(w, dmg, stunSec, knockFromX, knockFromY, label, isOnlineHost) {
      const st = this.state;
      const fl = w.floor || 0;
      w.hp = Math.max(0, w.hp - dmg);
      w.hurtFlash = 0.5;

      // Prevent back-to-back stunlock spam against the Warden!
      const blockedStun = w.stunImmuneTimer > 0;
      if (!blockedStun) {
        w.stunTimer = Math.max(w.stunTimer, stunSec);
        st.stats.stuns++;
        const dx = w.x - knockFromX, dy = w.y - knockFromY;
        const d = Math.hypot(dx, dy) || 1;
        w.dashVx = (dx / d) * 7.2;
        w.dashVy = (dy / d) * 7.2;
        w.dashTimer = 0.20;
        this.syncForcePos(w, isOnlineHost);
      }

      this.playSfxAndSync('shockwave', isOnlineHost);
      this.emitBurst(w.x, w.y, '#ffd54f', 22, isOnlineHost, fl, 'spark');
      this.emitRing(w.x, w.y, 0.2, 2.7, '#ffeb3b', 0.45, isOnlineHost, fl);
      this.emitSkillFx({ kind: 'exorcist_stun', x: w.x, y: w.y, color: '#ffeb3b', life: 0.55, maxLife: 0.55, floor: fl }, isOnlineHost);
      this.emitCallout(w.x, w.y - 0.7, blockedStun ? `🛡️ KHÁNG CHOÁNG (-${dmg} HP)` : label, blockedStun ? '#ffab91' : '#ffeb3b', isOnlineHost, fl);
      this.emitShake(7, isOnlineHost);

      if (w.hp <= 0 && w.banishedTimer <= 0) {
        w.banishedTimer = this.C.WARDEN_BANISH_STUN;
        this.playSfxAndSync('ritual_done', isOnlineHost);
        this.emitBurst(w.x, w.y, '#4fc3f7', 36, isOnlineHost, fl, 'spark');
        this.emitCallout(w.x, w.y - 0.9, '⚡ ÁC LINH SUY YẾU! (5.5s)', '#4fc3f7', isOnlineHost, fl);
        this.emitShake(12, isOnlineHost);
      }
    }

    performSkill1(p, isOnlineHost) {
      if (!p || p.skill1Cd > 0 || p.stunTimer > 0 || p.trappedTimer > 0 || p.banishedTimer > 0 || p.status !== 'alive' || p.inCloset >= 0) return;
      const st = this.state;
      const D = this.D;
      const floor = p.floor || 0;

      if (p.isWarden) {
        const wDef = D.WARDEN_BY_ID[p.wardenId] || D.WARDENS[0];
        p.skill1Cd = st.endgame ? wDef.skill1Cd * 0.90 : wDef.skill1Cd;

        if (wDef.id === 'co_hon') {
          const fl = Math.hypot(p.facingX, p.facingY) || 1;
          p.ghostVx = p.facingX / fl;
          p.ghostVy = p.facingY / fl;
          p.ghostDashTimer = 0.56;
          this.playSfxAndSync('stealth', isOnlineHost);
          this.emitBurst(p.x, p.y, '#80deea', 24, isOnlineHost, floor, 'smoke');
          this.emitSkillFx({ kind: 'ghost_phase', x: p.x, y: p.y, ang: Math.atan2(p.ghostVy, p.ghostVx), color: '#80deea', life: 0.6, maxLife: 0.6, floor }, isOnlineHost);
          this.emitCallout(p.x, p.y - 0.65, '👻 ĐỘN THỔ XUYÊN TƯỜNG!', '#80deea', isOnlineHost, floor);
        } else if (wDef.id === 'ong_ke') {
          if (st.traps.length >= 3) st.traps.shift();
          st.traps.push({ id: st.nextEntityId++, floor, x: p.x, y: p.y, life: 55, triggered: false });
          this.playSfxAndSync('pickup', isOnlineHost);
          this.emitRing(p.x, p.y, 0.2, 1.4, '#ff7043', 0.4, isOnlineHost, floor);
          this.emitBurst(p.x, p.y, '#ff5722', 14, isOnlineHost, floor, 'spark');
          this.emitCallout(p.x, p.y - 0.65, '🕸️ ĐẶT BẪY CHẠC MA!', '#ffab91', isOnlineHost, floor);
        } else if (wDef.id === 'ma_troi') {
          const fl = Math.hypot(p.facingX, p.facingY) || 1;
          st.projectiles.push({
            id: st.nextEntityId++,
            floor,
            kind: 'fireball',
            owner: p.index,
            x: p.x + (p.facingX / fl) * 0.5,
            y: p.y + (p.facingY / fl) * 0.5,
            vx: (p.facingX / fl) * 9.8,
            vy: (p.facingY / fl) * 9.8,
            life: 0.92,
            color: '#76ff03'
          });
          this.playSfxAndSync('dash', isOnlineHost);
          this.emitBurst(p.x, p.y, '#76ff03', 14, isOnlineHost, floor, 'spark');
          this.emitCallout(p.x, p.y - 0.65, '🔥 CẦU LỬA MA TRƠI!', '#76ff03', isOnlineHost, floor);
        }
        return;
      }

      // Runner Role Skill!
      const rDef = D.ROLE_BY_ID[p.roleId] || D.RUNNER_ROLES[0];
      p.skill1Cd = rDef.cooldown;

      if (rDef.id === 'phap_su') {
        st.wards.push({ floor, x: p.x, y: p.y, radius: 3.1, life: 4.5, maxLife: 4.5 });
        this.playSfxAndSync('shield', isOnlineHost);
        this.emitRing(p.x, p.y, 0.4, 3.1, '#ce93d8', 0.55, isOnlineHost, floor);
        this.emitBurst(p.x, p.y, '#ffd54f', 20, isOnlineHost, floor, 'rune');
        this.emitSkillFx({ kind: 'ward_cast', x: p.x, y: p.y, r: 3.1, color: '#ce93d8', life: 0.7, maxLife: 0.7, floor }, isOnlineHost);
        this.emitCallout(p.x, p.y - 0.65, '☯️ VÒNG TRẤN TÀ!', '#e1bee7', isOnlineHost, floor);
      } else if (rDef.id === 'trinh_sat') {
        for (const ally of st.players) {
          if (!ally.isWarden && Math.hypot(ally.x - p.x, ally.y - p.y) < 14) {
            ally.senseTimer = Math.max(ally.senseTimer, 5.5);
          }
        }
        const w = st.players[st.wardenSlot];
        if (w) w.revealedTimer = Math.max(w.revealedTimer, 4.5);
        this.playSfxAndSync('pickup', isOnlineHost);
        this.emitRing(p.x, p.y, 0.3, 8.5, '#4fc3f7', 0.75, isOnlineHost, floor);
        this.emitSkillFx({ kind: 'psychic_scan', x: p.x, y: p.y, r: 8.5, color: '#4fc3f7', life: 0.85, maxLife: 0.85, floor }, isOnlineHost);
        this.emitCallout(p.x, p.y - 0.65, '👁️ CẢM ỨNG TÂM LINH!', '#4fc3f7', isOnlineHost, floor);
      } else if (rDef.id === 'chien_binh') {
        const fl = Math.hypot(p.facingX, p.facingY) || 1;
        const dx = p.facingX / fl, dy = p.facingY / fl;
        p.dashVx = dx * 10.2;
        p.dashVy = dy * 10.2;
        p.dashTimer = 0.24;
        this.playSfxAndSync('dash', isOnlineHost);
        this.emitBurst(p.x, p.y, '#ffb74d', 20, isOnlineHost, floor, 'spark');
        this.emitSkillFx({ kind: 'exorcist_charge', x: p.x, y: p.y, ang: Math.atan2(dy, dx), color: '#ffca28', life: 0.42, maxLife: 0.42, floor }, isOnlineHost);
        this.emitCallout(p.x, p.y - 0.65, '💥 XUNG KÍCH TRỪ MA!', '#ffca28', isOnlineHost, floor);
        const w = st.players[st.wardenSlot];
        if (w && (w.floor || 0) === floor && Math.hypot(w.x - p.x, w.y - p.y) < 3.0) {
          this.damageAndStunWarden(w, 35, 1.7, p.x, p.y, '💥 HÚC CHOÁNG 1.7s!', isOnlineHost);
        }
      } else if (rDef.id === 'ho_tro') {
        this.playSfxAndSync('revive', isOnlineHost);
        this.emitRing(p.x, p.y, 0.3, 4.8, '#69f0ae', 0.65, isOnlineHost, floor);
        this.emitSkillFx({ kind: 'heal_mist', x: p.x, y: p.y, r: 4.8, color: '#69f0ae', life: 1.15, maxLife: 1.15, floor }, isOnlineHost);
        this.emitBurst(p.x, p.y, '#69f0ae', 20, isOnlineHost, floor, 'leaf');
        this.emitCallout(p.x, p.y - 0.65, '🌿 KHÓI HƯƠNG HỒI SINH!', '#69f0ae', isOnlineHost, floor);
        for (const ally of st.players) {
          if (!ally.isWarden && ally.status === 'alive' && ally.inCloset < 0 && (ally.floor || 0) === floor && Math.hypot(ally.x - p.x, ally.y - p.y) < 4.8) {
            ally.hp = Math.min(ally.maxHp, ally.hp + 38);
            ally.slowTimer = 0;
            this.emitBurst(ally.x, ally.y, '#69f0ae', 12, isOnlineHost, floor, 'plus');
          }
        }
      }
    }

    performWardenSkill2(w, isOnlineHost) {
      if (!w || !w.isWarden || w.skill2Cd > 0 || w.stunTimer > 0 || w.banishedTimer > 0) return;
      const st = this.state;
      const floor = w.floor || 0;
      const wDef = this.D.WARDEN_BY_ID[w.wardenId] || this.D.WARDENS[0];
      w.skill2Cd = st.endgame ? wDef.skill2Cd * 0.90 : wDef.skill2Cd;

      if (wDef.id === 'co_hon') {
        this.playSfxAndSync('ghost_scream', isOnlineHost);
        this.emitRing(w.x, w.y, 0.4, 9.0, '#ff1744', 0.75, isOnlineHost, floor);
        this.emitSkillFx({ kind: 'ghost_scream', x: w.x, y: w.y, r: 9.0, color: '#ff1744', life: 0.9, maxLife: 0.9, floor }, isOnlineHost);
        this.emitShake(9, isOnlineHost);
        this.emitCallout(w.x, w.y - 0.7, '🔊 TIẾNG KHÓC ĐOẠT HỒN!', '#ff8a80', isOnlineHost, floor);
        for (const r of st.players) {
          if (!r.isWarden && r.status === 'alive' && r.inCloset < 0 && (r.floor || 0) === floor && Math.hypot(r.x - w.x, r.y - w.y) < 9.0) {
            r.revealedTimer = Math.max(r.revealedTimer, 4.5);
            r.slowTimer = Math.max(r.slowTimer, 2.2);
            if (r.index === st.mySlot) {
              st.horrorFlash = Math.max(st.horrorFlash, 0.85);
              st.horrorKind = 'scream';
            }
            this.emitPing(r.x, r.y, '#ff5252', `😱 BỊ LỘ (T${floor + 1})!`, isOnlineHost, floor);
          }
        }
      } else if (wDef.id === 'ong_ke') {
        w.huntAuraTimer = 5.0;
        this.playSfxAndSync('horror_sting', isOnlineHost);
        this.emitRing(w.x, w.y, 0.4, 6.2, '#ff3d00', 0.65, isOnlineHost, floor);
        this.emitSkillFx({ kind: 'demon_eye', x: w.x, y: w.y, r: 6.2, color: '#ff3d00', life: 1.0, maxLife: 1.0, floor }, isOnlineHost);
        this.emitCallout(w.x, w.y - 0.7, '👁️ HỒN NHÃN TRUY TUNG!', '#ffab91', isOnlineHost, floor);
        for (const r of st.players) {
          if (!r.isWarden && (r.status === 'alive' || r.status === 'downed') && r.inCloset < 0) {
            r.revealedTimer = Math.max(r.revealedTimer, 5.0);
          }
        }
      } else if (wDef.id === 'ma_troi') {
        st.blackoutTimer = 4.8;
        this.playSfxAndSync('horror_sting', isOnlineHost);
        this.emitHorrorFlash(0.75, 'blackout', isOnlineHost);
        this.emitRing(w.x, w.y, 0.5, 9.0, '#76ff03', 0.72, isOnlineHost, floor);
        this.emitSkillFx({ kind: 'blackout_wave', x: w.x, y: w.y, r: 9.0, color: '#76ff03', life: 0.9, maxLife: 0.9, floor }, isOnlineHost);
        this.emitShake(9, isOnlineHost);
        this.emitCallout(w.x, w.y - 0.7, '🌑 MÀN ĐÊM TẮT ĐÈN!', '#b2ff59', isOnlineHost, floor);
      }
    }

    useRunnerGear(p, isOnlineHost) {
      if (!p || p.isWarden || p.status !== 'alive' || p.inCloset >= 0 || !p.gear || p.stunTimer > 0 || p.trappedTimer > 0) return;
      const st = this.state;
      const floor = p.floor || 0;
      const g = p.gear;
      if (!g) return;
      p.gear = null;

      const w = st.players[st.wardenSlot];
      const fl = Math.hypot(p.facingX, p.facingY) || 1;
      const fx = p.facingX / fl, fy = p.facingY / fl;
      const ang = Math.atan2(fy, fx);

      if (g === 'gay') {
        this.playSfxAndSync('slash', isOnlineHost);
        this.emitRing(p.x + fx * 0.7, p.y + fy * 0.7, 0.25, 2.3, '#ffb74d', 0.34, isOnlineHost, floor);
        this.emitSkillFx({ kind: 'staff_sweep', x: p.x, y: p.y, ang, color: '#ffd54f', life: 0.38, maxLife: 0.38, floor }, isOnlineHost);
        if (w && (w.floor || 0) === floor && Math.hypot(w.x - p.x, w.y - p.y) < 2.65) {
          this.damageAndStunWarden(w, 55, 1.95, p.x, p.y, '🎋 GẬY TRỪ TÀ! CHOÁNG!', isOnlineHost);
        } else {
          this.emitCallout(p.x, p.y - 0.6, '🎋 VUNG GẬY TRỪ TÀ!', '#ffb74d', isOnlineHost, floor);
        }
      } else if (g === 'bua') {
        st.projectiles.push({
          id: st.nextEntityId++,
          floor,
          kind: 'talisman',
          owner: p.index,
          x: p.x + fx * 0.45,
          y: p.y + fy * 0.45,
          vx: fx * 10.5,
          vy: fy * 10.5,
          life: 0.75,
          color: '#ffeb3b'
        });
        this.playSfxAndSync('talisman', isOnlineHost);
        this.emitBurst(p.x, p.y, '#ffeb3b', 10, isOnlineHost, floor, 'rune');
        this.emitCallout(p.x, p.y - 0.6, '🧿 PHÓNG BÙA ĐỊNH THÂN!', '#ffeb3b', isOnlineHost, floor);
      } else if (g === 'phao') {
        st.projectiles.push({
          id: st.nextEntityId++,
          floor,
          kind: 'firecracker',
          owner: p.index,
          x: p.x + fx * 0.45,
          y: p.y + fy * 0.45,
          vx: fx * 8.2,
          vy: fy * 8.2,
          life: 0.55,
          color: '#ff5252'
        });
        this.playSfxAndSync('dash', isOnlineHost);
        this.emitCallout(p.x, p.y - 0.6, '🧨 NÉM PHÁO LẠC HƯỚNG!', '#ff8a80', isOnlineHost, floor);
      } else if (g === 'thuoc') {
        p.hp = Math.min(p.maxHp, p.hp + 55);
        p.boostTimer = Math.max(p.boostTimer, 2.2);
        p.slowTimer = 0;
        this.playSfxAndSync('revive', isOnlineHost);
        this.emitBurst(p.x, p.y, '#69f0ae', 20, isOnlineHost, floor, 'plus');
        this.emitSkillFx({ kind: 'heal_mist', x: p.x, y: p.y, r: 1.9, color: '#69f0ae', life: 0.75, maxLife: 0.75, floor }, isOnlineHost);
        this.emitCallout(p.x, p.y - 0.6, '🍵 HỒI +55 HP!', '#69f0ae', isOnlineHost, floor);
      }
    }

    updateProjectiles(dt, isOnlineHost) {
      const st = this.state;
      const C = this.C;
      const T = this.T;
      const w = st.players[st.wardenSlot];

      for (let i = st.projectiles.length - 1; i >= 0; i--) {
        const pr = st.projectiles[i];
        const fl = pr.floor || 0;
        const grid = this.getGrid(fl);
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
        pr.life -= dt;

        if (Math.random() < 0.65) {
          this.spawnParticle(
            pr.x, pr.y,
            (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9,
            pr.color, pr.kind === 'fireball' ? 3.5 : 2.6, 0.25, fl,
            pr.kind === 'talisman' ? 'rune' : 'spark'
          );
        }

        const gx = Math.floor(pr.x), gy = Math.floor(pr.y);
        const hitWall = gx <= 0 || gy <= 0 || gx >= C.COLS - 1 || gy >= C.ROWS - 1 || (grid && grid[gy] && grid[gy][gx] === T.WALL);

        if (pr.kind === 'talisman') {
          if (w && (w.floor || 0) === fl && Math.hypot(w.x - pr.x, w.y - pr.y) < 0.85) {
            this.damageAndStunWarden(w, 45, 2.4, pr.x, pr.y, '🧿 TRÚNG BÙA! TRÓI 2.4s!', isOnlineHost);
            st.projectiles.splice(i, 1);
            continue;
          }
          if (hitWall || pr.life <= 0) {
            this.emitBurst(pr.x, pr.y, '#ffeb3b', 10, isOnlineHost, fl, 'rune');
            st.projectiles.splice(i, 1);
          }
        } else if (pr.kind === 'firecracker') {
          if (hitWall || pr.life <= 0) {
            this.playSfxAndSync('firecracker', isOnlineHost);
            this.emitBurst(pr.x, pr.y, '#ff5252', 30, isOnlineHost, fl, 'spark');
            this.emitRing(pr.x, pr.y, 0.2, 4.4, '#ffab40', 0.52, isOnlineHost, fl);
            this.emitSkillFx({ kind: 'firecracker_boom', x: pr.x, y: pr.y, r: 3.4, color: '#ffab40', life: 0.55, maxLife: 0.55, floor: fl }, isOnlineHost);
            this.emitPing(pr.x, pr.y, '#ff5252', `🧨 TIẾNG PHÁO NỔ (T${fl + 1})!`, isOnlineHost, fl);
            if (w && (w.floor || 0) === fl && Math.hypot(w.x - pr.x, w.y - pr.y) < 3.0) {
              this.damageAndStunWarden(w, 25, 1.5, pr.x, pr.y, '🧨 CHOÁNG PHÁO NỔ!', isOnlineHost);
            }
            st.projectiles.splice(i, 1);
          }
        } else if (pr.kind === 'fireball') {
          let hitRunner = false;
          for (const r of st.players) {
            if (r.isWarden || r.status !== 'alive' || r.inCloset >= 0 || (r.floor || 0) !== fl) continue;
            if (Math.hypot(r.x - pr.x, r.y - pr.y) < 0.82) {
              hitRunner = true;
              r.slowTimer = Math.max(r.slowTimer, 2.0);
              this.damageRunner(r, 26, '🔥 TRÚNG MA TRƠI! -26 HP', isOnlineHost);
              break;
            }
          }
          if (hitRunner || hitWall || pr.life <= 0) {
            this.emitBurst(pr.x, pr.y, '#76ff03', 18, isOnlineHost, fl, 'spark');
            this.emitRing(pr.x, pr.y, 0.15, 1.8, '#76ff03', 0.3, isOnlineHost, fl);
            st.projectiles.splice(i, 1);
          }
        }
      }
    }

    // ==================== SMART 2-FLOOR 4v1 BOT AI ====================
    pickBestStair(fromX, fromY, toX, toY) {
      const stairs = this.state.map.stairs || [];
      if (!stairs.length) return null;
      let best = stairs[0], bestCost = 1e9;
      for (const s of stairs) {
        const cost = Math.hypot(s.x - fromX, s.y - fromY) + Math.hypot(toX - s.x, toY - s.y) * 0.65;
        if (cost < bestCost) { bestCost = cost; best = s; }
      }
      return best;
    }

    computeBotInput(bot, dt) {
      const st = this.state;
      const C = this.C;
      const fl = bot.floor || 0;
      const grid = this.getGrid(fl);
      const cfg = AI_DIFF[st.difficulty] || AI_DIFF.normal;

      const bx = RN.clamp(Math.floor(bot.x), 1, C.COLS - 2);
      const by = RN.clamp(Math.floor(bot.y), 1, C.ROWS - 2);
      if (!bot._rai) bot._rai = { timer: 0, next: [bx, by], goal: [bx, by], patrolIdx: 0 };
      const mem = bot._rai;
      mem.timer -= dt;

      let interact = false, attack = false, skill1 = false, skill2 = false, useItem = false, sprint = false;

      if (bot.isWarden) {
        const aliveRunners = st.players.filter(p => !p.isWarden && p.status === 'alive' && p.inCloset < 0);
        const downedRunners = st.players.filter(p => !p.isWarden && p.status === 'downed');

        // Pick closest visible/revealed runner (same floor OR globally revealed!)
        let chase = null, bestD = 999;
        for (const r of aliveRunners) {
          const sameFloor = (r.floor || 0) === fl;
          const d = Math.hypot(r.x - bot.x, r.y - bot.y) + (sameFloor ? 0 : 12);
          const rGrid = this.getGrid(r.floor);
          const inBush = sameFloor && rGrid[Math.floor(r.y)] && rGrid[Math.floor(r.y)][Math.floor(r.x)] === this.T.BUSH;
          const visible = r.revealedTimer > 0 || bot.huntAuraTimer > 0 || (sameFloor && d < (inBush ? 2.5 : 8.8));
          if (visible && d < bestD) { bestD = d; chase = r; }
        }

        // Capture downed runner right beside Warden on same floor
        const nearDown = downedRunners.find(r => (r.floor || 0) === fl && Math.hypot(r.x - bot.x, r.y - bot.y) < 1.5);
        if (nearDown && (!chase || bestD > 4.2)) {
          return { dx: 0, dy: 0, sprint: false, interact: true, attack: false, skill1: false, skill2: false, useItem: false, speedFactor: cfg.speed };
        }

        // Check closet if Warden hears breathing nearby or occasionally sweeps closets!
        if (!chase && bot.attackCd <= 0 && bot.stairCd <= 0) {
          const nearCl = this.findNearCloset(bot, false);
          if (nearCl) {
            const heardPing = st.noisePings.some(np => (np.floor || 0) === fl && Math.hypot(np.x - nearCl.x, np.y - nearCl.y) < 2.2);
            if (heardPing || Math.random() < dt * 0.45) {
              return { dx: 0, dy: 0, sprint: false, interact: false, attack: false, skill1: false, skill2: false, useItem: false, checkCloset: nearCl, speedFactor: cfg.speed };
            }
          }
        }

        // Determine target (floor + x, y)
        let targetFloor = fl, tx = bx + 0.5, ty = by + 0.5;
        if (chase) {
          targetFloor = chase.floor || 0;
          tx = chase.x; ty = chase.y;
        } else if (downedRunners.length && Math.hypot(downedRunners[0].x - bot.x, downedRunners[0].y - bot.y) < 10) {
          targetFloor = downedRunners[0].floor || 0;
          tx = downedRunners[0].x; ty = downedRunners[0].y;
        } else if (st.noisePings.length) {
          const np = st.noisePings[st.noisePings.length - 1];
          targetFloor = np.floor || 0;
          tx = np.x; ty = np.y;
        } else {
          const pois = st.endgame ? st.map.gates : st.map.altars.filter(a => !a.done);
          if (pois.length) {
            const targetPoi = pois[mem.patrolIdx % pois.length];
            if ((targetPoi.floor || 0) === fl && Math.hypot(targetPoi.x - bot.x, targetPoi.y - bot.y) < 2.2) {
              mem.patrolIdx++;
            }
            const tp = pois[mem.patrolIdx % pois.length];
            targetFloor = tp.floor || 0;
            tx = tp.x; ty = tp.y;
          }
        }

        // If target is on the OTHER floor, navigate to best staircase & climb!
        if (targetFloor !== fl) {
          const stair = this.pickBestStair(bot.x, bot.y, tx, ty);
          if (stair) {
            if (Math.hypot(stair.x - bot.x, stair.y - bot.y) < 1.55 && bot.stairCd <= 0) {
              return { dx: 0, dy: 0, sprint: false, interact: false, attack: false, skill1: false, skill2: false, useItem: false, useStair: stair, speedFactor: cfg.speed };
            }
            tx = stair.x; ty = stair.y;
          }
        }

        const gx = RN.clamp(Math.floor(tx), 1, C.COLS - 2);
        const gy = RN.clamp(Math.floor(ty), 1, C.ROWS - 2);
        if (mem.timer <= 0 || Math.hypot(mem.next[0] + 0.5 - bot.x, mem.next[1] + 0.5 - bot.y) < 0.25) {
          mem.timer = cfg.thinkRate;
          mem.goal = [gx, gy];
          mem.next = this.nextStepTowards(fl, bx, by, gx, gy);
        }

        const sameFloorChase = chase && (chase.floor || 0) === fl;
        const chaseDist = sameFloorChase ? Math.hypot(chase.x - bot.x, chase.y - bot.y) : 99;
        let dx = 0, dy = 0;
        if (sameFloorChase && chaseDist < 2.3) {
          dx = chase.x - bot.x; dy = chase.y - bot.y;
        } else {
          dx = mem.next[0] + 0.5 - bot.x; dy = mem.next[1] + 0.5 - bot.y;
        }
        const l = Math.hypot(dx, dy);
        if (l > 0.02) { dx /= l; dy /= l; }

        const wDef = this.D.WARDEN_BY_ID[bot.wardenId] || this.D.WARDENS[0];
        if (sameFloorChase && chaseDist <= wDef.attackRange * 0.95 && bot.attackCd <= 0 && Math.random() < cfg.attackAcc) {
          attack = true;
        }
        if (sameFloorChase && chaseDist < 6.5 && !bot.fatigued && bot.stamina > 25) sprint = true;

        // Smart Warden Skills!
        if (bot.skill1Cd <= 0 && Math.random() < cfg.skillChance * dt * 2.5) {
          if (wDef.id === 'co_hon' && sameFloorChase && chaseDist > 3.2 && chaseDist < 7.8) skill1 = true;
          if (wDef.id === 'ong_ke' && st.traps.length < 3) {
            const nearPoi = st.map.altars.some(a => !a.done && (a.floor || 0) === fl && Math.hypot(a.x - bot.x, a.y - bot.y) < 3.0)
              || (st.endgame && fl === 0 && st.map.gates.some(g => Math.hypot(g.x - bot.x, g.y - bot.y) < 3.2));
            if (nearPoi) skill1 = true;
          }
          if (wDef.id === 'ma_troi' && sameFloorChase && chaseDist > 2.2 && chaseDist < 7.2) skill1 = true;
        }
        if (bot.skill2Cd <= 0 && Math.random() < cfg.skillChance * dt * 1.8) {
          if (wDef.id === 'co_hon' && sameFloorChase && chaseDist < 7.5) skill2 = true;
          if (wDef.id === 'ong_ke' && !chase) skill2 = true;
          if (wDef.id === 'ma_troi' && aliveRunners.length > 0) skill2 = true;
        }

        return { dx, dy, sprint, interact, attack, skill1, skill2, useItem, speedFactor: cfg.speed };
      }

      // ===== BOT RUNNER AI (2-FLOOR + CLOSETS + STAIRS) =====
      const w = st.players[st.wardenSlot];
      const wSameFloor = w && (w.floor || 0) === fl;
      const wDist = wSameFloor ? Math.hypot(w.x - bot.x, w.y - bot.y) : 99;

      // Downed Bot crawls away from Warden toward nearest alive ally on same floor!
      if (bot.status === 'downed') {
        const ally = st.players.find(o => o !== bot && !o.isWarden && o.status === 'alive' && (o.floor || 0) === fl);
        let dx = ally ? ally.x - bot.x : (wSameFloor ? bot.x - w.x : 0);
        let dy = ally ? ally.y - bot.y : (wSameFloor ? bot.y - w.y : 0);
        const l = Math.hypot(dx, dy) || 1;
        return { dx: dx / l, dy: dy / l, sprint: false, interact: false, attack: false, skill1: false, skill2: false, useItem: false, speedFactor: 1 };
      }

      // Use healing medicine if low HP!
      if (bot.gear === 'thuoc' && bot.hp < bot.maxHp * 0.62) useItem = true;
      // Use Hỗ Trợ skill when hurt or ally hurt on same floor
      if (bot.roleId === 'ho_tro' && bot.skill1Cd <= 0 && (bot.hp < 70 || st.players.some(a => !a.isWarden && a.status === 'alive' && a.inCloset < 0 && (a.floor || 0) === fl && a.hp < 65 && Math.hypot(a.x - bot.x, a.y - bot.y) < 4.5))) {
        skill1 = true;
      }
      if (bot.roleId === 'trinh_sat' && bot.skill1Cd <= 0 && Math.random() < dt * 0.45) skill1 = true;

      // Danger response when Warden is close on the SAME floor!
      if (wSameFloor && wDist < 6.4 && w.banishedTimer <= 0 && w.stunTimer <= 0) {
        // Fight back or distract!
        if (bot.roleId === 'chien_binh' && bot.skill1Cd <= 0 && wDist < 2.9) {
          const dx = w.x - bot.x, dy = w.y - bot.y, l = Math.hypot(dx, dy) || 1;
          return { dx: dx / l, dy: dy / l, sprint: true, interact: false, attack: false, skill1: true, skill2: false, useItem: false, speedFactor: cfg.speed };
        }
        if ((bot.gear === 'gay' && wDist < 2.4) || (bot.gear === 'bua' && wDist < 5.2) || (bot.gear === 'phao' && wDist < 4.5)) {
          const dx = w.x - bot.x, dy = w.y - bot.y, l = Math.hypot(dx, dy) || 1;
          return { dx: dx / l, dy: dy / l, sprint: true, interact: false, attack: false, skill1: false, skill2: false, useItem: true, speedFactor: cfg.speed };
        }

        // Duck into a nearby empty closet if Warden hasn't spotted us point-blank!
        if (wDist > 3.1 && bot.stairCd <= 0) {
          const emptyCl = this.findNearCloset(bot, true);
          if (emptyCl && Math.random() < 0.35) {
            return { dx: 0, dy: 0, sprint: false, interact: false, attack: false, skill1: false, skill2: false, useItem: false, enterCloset: emptyCl, speedFactor: cfg.speed };
          }
          // Or escape to the other floor via nearby staircase!
          const nearSt = this.findNearStair(bot);
          if (nearSt && Math.random() < 0.45) {
            return { dx: 0, dy: 0, sprint: false, interact: false, attack: false, skill1: false, skill2: false, useItem: false, useStair: nearSt, speedFactor: cfg.speed };
          }
        }

        // Flee smartly toward an open cell far from Warden (avoids backing into dead ends!)
        if (mem.timer <= 0) {
          mem.timer = 0.28;
          let bestCell = [bx, by], bestScore = -1e9;
          for (const [ddx, ddy] of DIRS) {
            const nx = bx + ddx, ny = by + ddy;
            if (nx > 0 && ny > 0 && nx < C.COLS - 1 && ny < C.ROWS - 1 && grid[ny][nx] !== this.T.WALL) {
              let exits = 0;
              for (const [ex, ey] of DIRS) {
                const tx = nx + ex, ty = ny + ey;
                if (tx > 0 && ty > 0 && tx < C.COLS - 1 && ty < C.ROWS - 1 && grid[ty][tx] !== this.T.WALL) exits++;
              }
              const sc = Math.hypot(nx + 0.5 - w.x, ny + 0.5 - w.y) * 2.2 + exits * 1.1 - (grid[ny][nx] === this.T.MUD ? 1.5 : 0);
              if (sc > bestScore) { bestScore = sc; bestCell = [nx, ny]; }
            }
          }
          mem.next = bestCell;
        }
        const dx = mem.next[0] + 0.5 - bot.x, dy = mem.next[1] + 0.5 - bot.y;
        const l = Math.hypot(dx, dy) || 1;
        return { dx: dx / l, dy: dy / l, sprint: !bot.fatigued && bot.stamina > 20, interact: false, attack: false, skill1, skill2: false, useItem, speedFactor: cfg.speed };
      }

      // Priority 1: Rescue captured (1st strike!) or downed teammate (cross-floor aware!)
      const helpAlly = st.players.find(o => o !== bot && !o.isWarden && (o.status === 'captured' || o.status === 'downed') && (!w || (w.floor || 0) !== (o.floor || 0) || Math.hypot(w.x - o.x, w.y - o.y) > 4.5));
      if (helpAlly && (helpAlly.status === 'captured' || bot.roleId === 'ho_tro' || Math.hypot(helpAlly.x - bot.x, helpAlly.y - bot.y) < 18)) {
        if ((helpAlly.floor || 0) === fl && Math.hypot(helpAlly.x - bot.x, helpAlly.y - bot.y) < 1.65) {
          return { dx: 0, dy: 0, sprint: false, interact: true, attack: false, skill1, skill2: false, useItem, speedFactor: cfg.speed };
        }
        return this.steerBotToFloor(bot, mem, bx, by, helpAlly.floor || 0, Math.floor(helpAlly.x), Math.floor(helpAlly.y), cfg, true, skill1, useItem);
      }

      // Priority 2: Endgame -> Go down to Floor 1 & Open/Escape via safest gate!
      if (st.endgame) {
        let bestGate = st.map.gates[0];
        if (w && (w.floor || 0) === 0) {
          const d0 = Math.hypot(st.map.gates[0].x - w.x, st.map.gates[0].y - w.y);
          const d1 = Math.hypot(st.map.gates[1].x - w.x, st.map.gates[1].y - w.y);
          bestGate = d0 >= d1 ? st.map.gates[0] : st.map.gates[1];
        }
        const gd = Math.hypot(bestGate.x - bot.x, bestGate.y - bot.y);
        if (fl === 0 && !bestGate.open && gd < 1.95) {
          return { dx: 0, dy: 0, sprint: false, interact: true, attack: false, skill1, skill2: false, useItem, speedFactor: cfg.speed };
        }
        const gy = bestGate.side === 'top' ? 1 : C.ROWS - 2;
        return this.steerBotToFloor(bot, mem, bx, by, 0, Math.floor(bestGate.x), gy, cfg, true, skill1, useItem);
      }

      // Priority 3: Loot an unopened chest (splits team across Floor 1 & Floor 2 when Warden is on Floor 1!)
      if (!bot.relic && !bot.gear) {
        const unopened = st.map.chests.filter(c => !c.opened);
        if (unopened.length) {
          unopened.sort((a, b) => {
            const prefF2 = (bot.index % 2 === 1 && w && (w.floor || 0) === 0) ? -32 : 0;
            const da = Math.hypot(a.x - bot.x, a.y - bot.y) + ((a.floor || 0) === fl ? 0 : 12) + ((a.floor || 0) === 1 ? prefF2 : 0);
            const db = Math.hypot(b.x - bot.x, b.y - bot.y) + ((b.floor || 0) === fl ? 0 : 12) + ((b.floor || 0) === 1 ? prefF2 : 0);
            return da - db;
          });
          const ch = unopened[0];
          if ((ch.floor || 0) === fl && Math.hypot(ch.x - bot.x, ch.y - bot.y) < 1.55) {
            return { dx: 0, dy: 0, sprint: false, interact: true, attack: false, skill1, skill2: false, useItem, speedFactor: cfg.speed };
          }
          if (Math.hypot(ch.x - bot.x, ch.y - bot.y) < 20 || bot.roleId !== 'phap_su') {
            return this.steerBotToFloor(bot, mem, bx, by, ch.floor || 0, Math.floor(ch.x), Math.floor(ch.y), cfg, false, skill1, useItem);
          }
        }
      }

      // Priority 4: Complete safest Ritual Altar (smartly splits team across Floor 1 & Floor 2!)
      const remAltars = st.map.altars.filter(a => !a.done);
      if (remAltars.length) {
        remAltars.sort((a, b) => {
          const scoreAltar = (al) => {
            const sameF = (al.floor || 0) === fl;
            const wOnAltarFloor = w && (w.floor || 0) === (al.floor || 0);
            const distCost = Math.hypot(al.x - bot.x, al.y - bot.y) + (sameF ? 0 : 6);
            const safetyBonus = wOnAltarFloor ? Math.hypot(al.x - w.x, al.y - w.y) * 0.65 : 22;
            const teamSplit = ((al.floor || 0) === 1 && bot.index % 2 === 1) ? -12 : 0;
            return distCost - safetyBonus + teamSplit;
          };
          return scoreAltar(a) - scoreAltar(b);
        });
        const al = remAltars[0];
        if ((al.floor || 0) === fl && Math.hypot(al.x - bot.x, al.y - bot.y) < 1.7) {
          if (bot.roleId === 'phap_su' && bot.skill1Cd <= 0) skill1 = true;
          return { dx: 0, dy: 0, sprint: false, interact: true, attack: false, skill1, skill2: false, useItem, speedFactor: cfg.speed };
        }
        return this.steerBotToFloor(bot, mem, bx, by, al.floor || 0, Math.floor(al.x), Math.floor(al.y), cfg, false, skill1, useItem);
      }

      return { dx: 0, dy: 0, sprint: false, interact: false, attack: false, skill1: false, skill2: false, useItem: false, speedFactor: cfg.speed };
    }

    steerBotToFloor(bot, mem, bx, by, targetFloor, gx, gy, cfg, wantSprint, skill1, useItem) {
      const fl = bot.floor || 0;
      if (fl !== targetFloor) {
        const stair = this.pickBestStair(bot.x, bot.y, gx + 0.5, gy + 0.5);
        if (stair) {
          if (Math.hypot(stair.x - bot.x, stair.y - bot.y) < 1.55 && bot.stairCd <= 0) {
            return { dx: 0, dy: 0, sprint: false, interact: false, attack: false, skill1, skill2: false, useItem, useStair: stair, speedFactor: cfg.speed };
          }
          gx = Math.floor(stair.x);
          gy = Math.floor(stair.y);
        }
      }
      return this.steerBotTo(bot, mem, bx, by, gx, gy, cfg, wantSprint, skill1, useItem);
    }

    steerBotTo(bot, mem, bx, by, gx, gy, cfg, wantSprint, skill1, useItem) {
      const fl = bot.floor || 0;
      if (mem.timer <= 0 || Math.hypot(mem.next[0] + 0.5 - bot.x, mem.next[1] + 0.5 - bot.y) < 0.25) {
        mem.timer = cfg.thinkRate;
        mem.next = this.nextStepTowards(fl, bx, by, gx, gy);
      }
      const dx = mem.next[0] + 0.5 - bot.x;
      const dy = mem.next[1] + 0.5 - bot.y;
      const l = Math.hypot(dx, dy);
      return {
        dx: l > 0.02 ? dx / l : 0,
        dy: l > 0.02 ? dy / l : 0,
        sprint: wantSprint && !bot.fatigued && bot.stamina > 35,
        interact: false,
        attack: false,
        skill1,
        skill2: false,
        useItem,
        speedFactor: cfg.speed
      };
    }

    nextStepTowards(floor, sx, sy, gx, gy) {
      const C = this.C;
      const grid = this.getGrid(floor);
      if (sx === gx && sy === gy) return [sx, sy];
      const back = this.D.bfs(grid, gx, gy).dist;
      let best = [sx, sy];
      let bestScore = back[sy] ? back[sy][sx] : 999;
      for (const [dx, dy] of DIRS) {
        const nx = sx + dx, ny = sy + dy;
        if (nx > 0 && ny > 0 && nx < C.COLS - 1 && ny < C.ROWS - 1 && grid[ny][nx] !== this.T.WALL && grid[ny][nx] !== this.T.GATE_TILE) {
          let sc = back[ny][nx];
          if (grid[ny][nx] === this.T.MUD) sc += 0.7;
          if (sc < bestScore) {
            bestScore = sc;
            best = [nx, ny];
          }
        }
      }
      return best;
    }

    // ==================== CAMERA, VFX, AUDIO & SNAPSHOTS ====================
    tickCameraAndVfx(dt, viewerSlot) {
      const st = this.state;
      const C = this.C;

      if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 26);
      if (st.horrorFlash > 0) st.horrorFlash = Math.max(0, st.horrorFlash - dt * 2.1);

      // Storm Lightning flashes on 'storm' weather maps!
      if (st.map.theme && st.map.theme.weather === 'storm') {
        if (st.lightning > 0) st.lightning = Math.max(0, st.lightning - dt * 3.8);
        st.lightningTimer -= dt;
        if (st.lightningTimer <= 0) {
          st.lightning = 0.85;
          st.lightningTimer = 7.5 + Math.random() * 11;
          RN.Audio.play('thunder');
        }
      }

      for (let i = st.rings.length - 1; i >= 0; i--) {
        st.rings[i].life -= dt;
        if (st.rings[i].life <= 0) st.rings.splice(i, 1);
      }
      for (let i = st.particles.length - 1; i >= 0; i--) {
        const pt = st.particles[i];
        pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
        if (pt.life <= 0) st.particles.splice(i, 1);
      }
      for (let i = st.callouts.length - 1; i >= 0; i--) {
        st.callouts[i].life -= dt;
        if (st.callouts[i].life <= 0) st.callouts.splice(i, 1);
      }
      for (let i = st.noisePings.length - 1; i >= 0; i--) {
        st.noisePings[i].life -= dt;
        if (st.noisePings[i].life <= 0) st.noisePings.splice(i, 1);
      }
      for (let i = st.skillFx.length - 1; i >= 0; i--) {
        st.skillFx[i].life -= dt;
        if (st.skillFx[i].life <= 0) st.skillFx.splice(i, 1);
      }

      // Auto-pick spectated target if viewer escaped or died (keep following while captured so they watch rescues!)
      let camTarget = st.players[st.spectateSlot] || st.players[viewerSlot] || st.players[0];
      const self = st.players[viewerSlot];
      const activeSt = (s) => s === 'alive' || s === 'downed' || s === 'captured';
      if (self && activeSt(self.status)) {
        st.spectateSlot = viewerSlot;
        camTarget = self;
      } else if (!camTarget || !activeSt(camTarget.status)) {
        const alive = st.players.find(p => activeSt(p.status));
        if (alive) {
          st.spectateSlot = alive.index;
          camTarget = alive;
        }
      }

      if (camTarget) {
        const mapW = C.COLS * C.TILE;
        const mapH = C.ROWS * C.TILE;
        const targetX = RN.clamp(camTarget.x * C.TILE, C.VIEW_W / 2, mapW - C.VIEW_W / 2);
        const targetY = RN.clamp(camTarget.y * C.TILE, C.VIEW_H / 2, mapH - C.VIEW_H / 2);
        st.camX = RN.lerp(st.camX, targetX, Math.min(1, dt * 10));
        st.camY = RN.lerp(st.camY, targetY, Math.min(1, dt * 10));

        // Update explored minimap tiles around viewer on their current floor
        const visRad = camTarget.isWarden
          ? C.VISION_WARDEN
          : (C.VISION_RUNNER + (this.D.ROLE_BY_ID[camTarget.roleId]?.visionBonus || 0));
        this.markExplored(camTarget.floor || 0, camTarget.x, camTarget.y, visRad * 0.92);
      }

      // Heartbeat Terror Tension & Haunted BGM!
      let targetTension = 0;
      const w = st.players[st.wardenSlot];
      if ((st.phase === 'ritual' || st.phase === 'endgame') && camTarget && w) {
        const sameFl = (w.floor || 0) === (camTarget.floor || 0);
        if (!camTarget.isWarden && (camTarget.status === 'alive' || camTarget.status === 'downed')) {
          const d = Math.hypot(w.x - camTarget.x, w.y - camTarget.y);
          if (sameFl && d < C.TERROR_RADIUS) {
            targetTension = RN.clamp((C.TERROR_RADIUS - d) / (C.TERROR_RADIUS - 1.5), 0, 1);
          } else if (!sameFl && d < 5.5) {
            // Subtle muffled heartbeat when Warden walks right above/below!
            targetTension = RN.clamp(((5.5 - d) / 5.5) * 0.30, 0, 0.30);
          }
        } else if (camTarget.isWarden) {
          let minD = 99;
          for (const r of st.players) {
            if (!r.isWarden && r.status === 'alive' && r.inCloset < 0 && (r.floor || 0) === (camTarget.floor || 0)) {
              minD = Math.min(minD, Math.hypot(r.x - camTarget.x, r.y - camTarget.y));
            }
          }
          if (minD < 4.5) targetTension = RN.clamp((4.5 - minD) / 4.5 * 0.45, 0, 0.45);
        }
      }
      st.tension = RN.lerp(st.tension, targetTension, Math.min(1, dt * 7));
      RN.Audio.updateHeartbeat(dt, st.tension);
      const urgency = (st.phase === 'ritual' || st.phase === 'endgame')
        ? Math.max(st.tension, st.endgame ? 0.88 : 0.15) : 0;
      RN.Audio.updateBgm(dt, st.phase === 'ritual' || st.phase === 'endgame', urgency, 'ritual');
    }

    finishMatch(isOnlineHost) {
      const st = this.state;
      if (st.phase === 'over') return;
      st.phase = 'over';

      const w = st.players[st.wardenSlot];
      const wDef = this.D.WARDEN_BY_ID[w.wardenId] || this.D.WARDENS[0];
      let title, sub, winnerTeam;

      if (st.escapedCount >= 2) {
        winnerTeam = 'runners';
        title = '🏆 PHE CHẠY CHIẾN THẮNG!';
        sub = `${st.escapedCount}/4 Người Chạy hoàn thành nghi thức & thoát khỏi ${w.name} (${wDef.name}) tại ${st.map.theme.name}!`;
      } else if (st.escapedCount === 1) {
        winnerTeam = 'draw';
        title = '⚖️ HÒA KỊCH TÍNH — 1 NGƯỜI SỐNG SÓT!';
        sub = `1 Người Chạy thoát khỏi ${st.map.theme.name}; Ác Linh ${w.name} chặn được 3 người!`;
      } else {
        winnerTeam = 'warden';
        title = `👻 ÁC LINH ${w.name.toUpperCase()} TOÀN THẮNG!`;
        sub = `${wDef.name} đã phong ấn ${st.map.theme.name}, không một ai thoát ra được trong đêm tối!`;
      }

      const me = st.players[st.mySlot];
      const didIWin = (winnerTeam === 'warden' && me.isWarden) || (winnerTeam === 'runners' && !me.isWarden);
      RN.Audio.play(didIWin ? 'win' : 'lose');

      const summary = {
        winnerTeam,
        title,
        sub,
        mapName: `${st.map.theme.icon} ${st.map.theme.name}`,
        wardenName: `${w.name} (${wDef.name})`,
        ritualsDone: st.completedAltars,
        escapedCount: st.escapedCount,
        stuns: st.stats.stuns,
        revives: st.stats.revives
      };

      if (isOnlineHost) {
        RN.Net.send({ t: 'rover', summary });
      }

      setTimeout(() => {
        if (this.app.inGame && this.state === st && st.phase === 'over') {
          this.app.showRitualResult(summary, false);
        }
      }, 650);
    }

    maybeBroadcastSnapshot(dt) {
      if (!RN.Net.connected) return;
      this.snapAccum += dt;
      const interval = RN.Net.isFastServer ? 0.05 : 0.078;
      if (this.snapAccum < interval) return;
      this.snapAccum = 0;

      const st = this.state;
      RN.Net.send({
        t: 'rsnap',
        ph: st.phase,
        rv: +st.revealTimer.toFixed(2),
        tm: +st.time.toFixed(1),
        eg: st.endgame ? 1 : 0,
        ca: st.completedAltars,
        ec: st.escapedCount,
        dc: st.deadCount,
        bo: +st.blackoutTimer.toFixed(1),
        al: st.map.altars.map(a => [+a.progress.toFixed(2), a.done ? 1 : 0, a.relicsOffered, a.beingWorked ? 1 : 0]),
        ch: st.map.chests.map(c => [c.opened ? 1 : 0, +c.progress.toFixed(2)]),
        gt: st.map.gates.map(g => [+g.progress.toFixed(2), g.open ? 1 : 0]),
        tr: st.traps.map(t => [+t.x.toFixed(2), +t.y.toFixed(2), t.triggered ? 1 : 0, t.floor || 0]),
        pr: st.projectiles.map(p => [p.kind, +p.x.toFixed(2), +p.y.toFixed(2), +p.vx.toFixed(1), +p.vy.toFixed(1), p.color, p.floor || 0]),
        wd: st.wards.map(w => [+w.x.toFixed(2), +w.y.toFixed(2), w.radius, +w.life.toFixed(1), w.floor || 0]),
        pls: st.players.map(p => [
          +p.x.toFixed(2), +p.y.toFixed(2), +p.facingX.toFixed(2), +p.facingY.toFixed(2),
          p.moving ? 1 : 0, Math.round(p.hp), p.status, +p.bleedTimer.toFixed(1),
          Math.round(p.stamina), p.fatigued ? 1 : 0, p.relic || '', p.gear || '',
          +p.skill1Cd.toFixed(1), +p.skill2Cd.toFixed(1), +p.stunTimer.toFixed(1),
          +p.trappedTimer.toFixed(1), +p.slowTimer.toFixed(1), +p.boostTimer.toFixed(1),
          +p.vx.toFixed(1), +p.vy.toFixed(1), p.posSeq, +p.ghostDashTimer.toFixed(2),
          +p.senseTimer.toFixed(1), +p.huntAuraTimer.toFixed(1), +p.revealedTimer.toFixed(1),
          +p.banishedTimer.toFixed(1), +p.attackAnim.toFixed(2), +p.reviveProg.toFixed(2), +p.banishProg.toFixed(2),
          +p.attackCd.toFixed(1), p.captureCount || 0, +p.captureTimer.toFixed(1),
          p.floor || 0, typeof p.inCloset === 'number' ? p.inCloset : -1
        ])
      });
    }

    syncForcePos(p, isOnlineHost) {
      if (!isOnlineHost || !p || p.isBot || p.index === this.state.mySlot || !p.peerId) return;
      p.posSeq++;
      RN.Net.send({
        t: 'rforcePos',
        seq: p.posSeq,
        x: +p.x.toFixed(3),
        y: +p.y.toFixed(3),
        floor: p.floor || 0,
        inCloset: typeof p.inCloset === 'number' ? p.inCloset : -1,
        dashVx: +p.dashVx.toFixed(2),
        dashVy: +p.dashVy.toFixed(2),
        dashTimer: +p.dashTimer.toFixed(2),
        stunTimer: +p.stunTimer.toFixed(2),
        trappedTimer: +p.trappedTimer.toFixed(2)
      }, p.peerId);
    }

    spawnParticle(x, y, vx, vy, color, size, life, floor, kind) {
      if (!this.state) return;
      this.state.particles.push({
        x, y, vx, vy, color, size, life, maxLife: life,
        floor: floor || 0,
        kind: kind || 'dot'
      });
    }
    spawnBurst(x, y, color, count, floor, kind) {
      const fl = floor || 0;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 1.1 + Math.random() * 4.2;
        this.spawnParticle(x, y, Math.cos(a) * sp, Math.sin(a) * sp, color, 2.4 + Math.random() * 3.2, 0.35 + Math.random() * 0.38, fl, kind || 'dot');
      }
    }
    addCallout(x, y, text, color, floor) {
      if (!this.state) return;
      this.state.callouts.push({ x, y, text, color, life: 1.45, maxLife: 1.45, floor: floor || 0 });
    }
    playSfxAndSync(sfx, isOnlineHost) {
      RN.Audio.play(sfx);
      if (isOnlineHost) RN.Net.send({ t: 'rfx', sfx });
    }
    emitCallout(x, y, text, color, isOnlineHost, floor) {
      const fl = floor || 0;
      this.addCallout(x, y, text, color, fl);
      if (isOnlineHost) RN.Net.send({ t: 'rfx', callout: { x, y, text, color, floor: fl } });
    }
    emitRing(x, y, r0, r1, color, life, isOnlineHost, floor) {
      const ring = { x, y, r0, r1, color, life, maxLife: life, floor: floor || 0 };
      this.state.rings.push(ring);
      if (isOnlineHost) RN.Net.send({ t: 'rfx', ring });
    }
    emitBurst(x, y, color, n, isOnlineHost, floor, kind) {
      const fl = floor || 0;
      this.spawnBurst(x, y, color, n, fl, kind);
      if (isOnlineHost) RN.Net.send({ t: 'rfx', burst: { x, y, color, n, floor: fl, kind } });
    }
    emitPing(x, y, color, label, isOnlineHost, floor) {
      const ping = { x, y, color, label, life: 3.4, maxLife: 3.4, floor: floor || 0 };
      this.state.noisePings.push(ping);
      if (isOnlineHost) RN.Net.send({ t: 'rfx', ping });
    }
    emitSkillFx(fxObj, isOnlineHost) {
      if (!this.state) return;
      this.state.skillFx.push(fxObj);
      if (isOnlineHost) RN.Net.send({ t: 'rfx', skillFx: fxObj });
    }
    emitHorrorFlash(val, kind, isOnlineHost) {
      if (!this.state) return;
      this.state.horrorFlash = Math.max(this.state.horrorFlash || 0, val);
      this.state.horrorKind = kind || 'hit';
      if (isOnlineHost) RN.Net.send({ t: 'rfx', horrorFlash: { val, kind } });
    }
    emitShake(val, isOnlineHost) {
      this.state.shake = Math.max(this.state.shake, val);
      if (isOnlineHost) RN.Net.send({ t: 'rfx', shake: val });
    }
  }

  RN.RitualEngine = RitualEngine;
})(window);
