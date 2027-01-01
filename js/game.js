(function (global) {
  'use strict';
  const RN = (global.RunNow = global.RunNow || {});
  const CFG = RN.CFG;
  const T = RN.TILES;
  const $ = (id) => document.getElementById(id);

  class RunNowApp {
    constructor() {
      this.playType = 'pve'; // 'pve' | 'local' | 'online'
      this.pickerTarget = 0; // 0 = P1, 1 = P2 (for local 2P)

      this.settings = {
        mode: 'classic',      // 'classic' | 'tagswap' | 'survival' | 'ritual'
        difficulty: 'normal', // 'easy' | 'normal' | 'hard'
        role: 'runner',       // 'runner' | 'chaser'
        botCount: 2,          // 2 | 3 (for survival)
        shiftSec: 11,
        skills: true,
        boTarget: 2,
        p1Name: 'Tí Lém',
        p1Char: 'ti',
        p2Name: 'Bống Nhí',
        p2Char: 'bong',
        ritualRole: 'phap_su',
        ritualWarden: 'co_hon',
        ritualAppearance: this.loadSavedAppearance(),
        ritualMap: 'random',
        ritualSide: 'random',
        ritualWardens: 1,
        ritualRunners: 4
      };

      this.remoteInfo = { name: 'Bạn Chơi', charId: 'bong', connected: false };
      this.onlinePeers = new Map(); // Host: peerId -> { peerId, name, charId, roleId, wardenId }
      this.onlineRoster = [];       // Synced roster list for 2–5 player display
      this.netRole = null; // null | 'host' | 'client'
      this.remoteState = { x: 0, y: 0, vx: 0, vy: 0, fx: -1, fy: 0, mv: false, st: 100, fg: false, hasData: false };
      this.remoteSkillReq = false;
      this.p0History = [];
      this.p0HistAccum = 0;
      this.tagClaimCd = 0;
      this.lastSentDirSig = '';
      this.snapAccum = 0;
      this.inputAccum = 0;
      this.hudAccum = 0;

      this.keys = {};
      this.touch = [{ u: 0, d: 0, l: 0, r: 0, sprint: 0, skill: 0, interact: 0, sub: 0 }];
      this.skillQueued = [false, false];
      this.ritualQueue = { attack: false, skill1: false, skill2: false, useItem: false };
      this.ritualPreviewCanvas = null;
      this.quitModalOpen = false;

      this.canvas = $('game-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.mapRenderer = new RN.Maps.MapRenderer();
      this.renderer = new RN.Renderer.GameRenderer(this.mapRenderer);
      this.ritualEngine = new RN.RitualEngine(this);
      this.ritualRenderer = new RN.RitualRenderer.RitualRenderer();

      this.inGame = false;
      this.state = null;
      this.portraitCanvases = [];
      this.ritualPortraits = [];
      this.lastFrame = 0;
      this.clock = 0;

      this.initUI();
      this.initNetwork();
      this.checkUrlRoomParam();
      this.setupCanvasHiDPI();

      // Keep Host ticking if Host tab is backgrounded (e.g., testing multiple tabs on 1 device!)
      setInterval(() => {
        if (!this.inGame || !document.hidden || this.playType !== 'online' || this.netRole !== 'host') return;
        if (this.isRitualActive()) {
          this.ritualEngine.updateHostOrLocal(0.065, this.readRitualInput(), true);
        } else if (this.state) {
          this.updateHostOrLocal(0.065);
        }
      }, 65);

      requestAnimationFrame((t) => this.loop(t));
    }

    loadSavedAppearance() {
      const D = RN.RitualData;
      try {
        const raw = global.localStorage && global.localStorage.getItem('rn_runner_look');
        if (raw) return D.normalizeAppearance(raw, 0);
      } catch (_) {}
      return D.makeAppearancePreset(0);
    }

    saveAppearance() {
      try {
        if (global.localStorage) {
          global.localStorage.setItem('rn_runner_look', RN.RitualData.encodeAppearance(this.settings.ritualAppearance));
        }
      } catch (_) {}
    }

    setupCanvasHiDPI() {
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(CFG.WIDTH * dpr);
      this.canvas.height = Math.round(CFG.HEIGHT * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // ==================== UI INITIALIZATION ====================
    initUI() {
      // Biome showcase strip (show 8 iconic base scenes + summary of 40 extra weather/layout variants!)
      const strip = $('biome-strip');
      const baseBiomes = RN.Maps.BIOMES.slice(0, 8);
      baseBiomes.forEach(b => {
        const el = document.createElement('div');
        el.className = 'biome-pill';
        el.textContent = `${b.icon} ${b.name}`;
        el.title = b.subtitle;
        strip.appendChild(el);
      });
      if (RN.Maps.BIOMES.length > 8) {
        const extra = document.createElement('div');
        extra.className = 'biome-pill';
        extra.style.borderColor = '#ffca28';
        extra.textContent = `✨ +${RN.Maps.BIOMES.length - 8} Biến Thể (${RN.Maps.BIOMES.length} Map Cổ Điển!)`;
        strip.appendChild(extra);
      }

      // Emote buttons in game footer
      const emoteBar = $('emote-bar');
      RN.EMOTES.forEach((em, idx) => {
        const btn = document.createElement('button');
        btn.className = 'emote-btn';
        btn.textContent = `${em.icon} ${em.text} (${em.key})`;
        btn.onclick = () => { this.triggerLocalEmote(idx); btn.blur(); };
        emoteBar.appendChild(btn);
      });

      // Character selection grid
      this.buildCharGrid();
      this.buildRitualCharGrids();
      this.buildRitualMapPicker();

      // Top bar actions
      $('btn-sfx').onclick = () => {
        RN.Audio.setSfx(!RN.Audio.sfxEnabled);
        $('btn-sfx').classList.toggle('off', !RN.Audio.sfxEnabled);
        RN.Audio.play('click');
      };
      $('btn-bgm').onclick = () => {
        RN.Audio.setBgm(!RN.Audio.bgmEnabled);
        $('btn-bgm').classList.toggle('off', !RN.Audio.bgmEnabled);
        RN.Audio.play('click');
      };

      // Music Volume Slider (default 30%, persisted)
      const volSlider = $('bgm-volume');
      const volLabel = $('bgm-vol-label');
      if (volSlider) {
        const initPct = Math.round((RN.Audio.bgmVolume ?? 0.30) * 100);
        volSlider.value = String(initPct);
        if (volLabel) volLabel.textContent = `${initPct}%`;
        volSlider.oninput = (e) => {
          const pct = RN.clamp(parseInt(e.target.value, 10) || 0, 0, 100);
          RN.Audio.setBgmVolume(pct / 100);
          if (volLabel) volLabel.textContent = `${pct}%`;
        };
      }

      // Queue lobby music (sanhcho.mp3) and auto-unlock on first user gesture!
      if (RN.Audio.playMusic) RN.Audio.playMusic('sanhcho');
      const unlockAudioOnce = () => {
        RN.Audio.unlock();
        global.removeEventListener('pointerdown', unlockAudioOnce);
        global.removeEventListener('keydown', unlockAudioOnce);
      };
      global.addEventListener('pointerdown', unlockAudioOnce);
      global.addEventListener('keydown', unlockAudioOnce);
      $('btn-help').onclick = () => { RN.Audio.play('click'); $('modal-help').classList.remove('hidden'); };
      $('btn-close-help').onclick = () => { RN.Audio.play('click'); $('modal-help').classList.add('hidden'); };
      $('modal-help').onclick = (e) => { if (e.target === $('modal-help')) $('modal-help').classList.add('hidden'); };

      $('btn-touch-toggle').onclick = () => {
        $('touch-controls').classList.toggle('hidden');
      };
      if ($('btn-switch-ritual-map')) {
        $('btn-switch-ritual-map').onclick = () => {
          if (!this.inGame || !this.isRitualActive()) return;
          if (this.playType === 'online' && this.netRole !== 'host') return;
          RN.Audio.play('shift');
          const prev = this.settings.ritualMap;
          this.settings.ritualMap = 'random';
          this.startRitualMatch();
          this.settings.ritualMap = prev;
        };
      }
      $('btn-back-lobby').onclick = () => this.requestQuitGame();
      if ($('btn-quit-game')) $('btn-quit-game').onclick = () => this.requestQuitGame();
      if ($('btn-canvas-quit')) {
        $('btn-canvas-quit').addEventListener('pointerdown', (e) => e.stopPropagation());
        $('btn-canvas-quit').onclick = (e) => { e.stopPropagation(); this.requestQuitGame(); };
      }
      if ($('btn-quit-resume')) $('btn-quit-resume').onclick = () => this.closeQuitModal();
      if ($('btn-quit-confirm')) $('btn-quit-confirm').onclick = () => this.returnToLobby(false);
      if ($('btn-quit-disconnect')) $('btn-quit-disconnect').onclick = () => this.returnToLobby(true);
      if ($('modal-quit')) {
        $('modal-quit').onclick = (e) => { if (e.target === $('modal-quit')) this.closeQuitModal(); };
      }
      $('btn-result-lobby').onclick = () => this.returnToLobby(false);
      $('btn-next-round').onclick = () => this.handleNextRoundClick();

      // Main Play Type Tabs
      document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.onclick = () => {
          RN.Audio.play('click');
          document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          this.playType = btn.dataset.playType;
          this.refreshLobbyUI();
        };
      });

      // Local P1/P2 Picker target toggle
      $('pick-p1').onclick = () => {
        this.pickerTarget = 0;
        $('pick-p1').className = 'chip-btn active';
        $('pick-p2').className = 'chip-btn';
        this.refreshCharSelection();
      };
      $('pick-p2').onclick = () => {
        this.pickerTarget = 1;
        $('pick-p1').className = 'chip-btn';
        $('pick-p2').className = 'chip-btn active-blue';
        this.refreshCharSelection();
      };

      // Name inputs
      $('input-p1-name').oninput = (e) => {
        this.settings.p1Name = e.target.value.trim() || 'Người 1';
        this.syncOnlineLobby();
      };
      $('input-p2-name').oninput = (e) => {
        this.settings.p2Name = e.target.value.trim() || 'Người 2';
      };

      // Segmented setting buttons
      this.bindSeg('seg-mode', (val) => {
        this.settings.mode = val;
        this.refreshLobbyUI();
        this.syncOnlineLobby();
      });
      this.bindSeg('seg-diff', (val) => { this.settings.difficulty = val; });
      this.bindSeg('seg-role', (val) => { this.settings.role = val; });
      this.bindSeg('seg-bots', (val) => { this.settings.botCount = parseInt(val, 10); });
      this.bindSeg('seg-shift', (val) => { this.settings.shiftSec = parseInt(val, 10); this.syncOnlineLobby(); });
      this.bindSeg('seg-skills', (val) => { this.settings.skills = val === '1'; this.syncOnlineLobby(); });
      this.bindSeg('seg-bo', (val) => { this.settings.boTarget = parseInt(val, 10); this.syncOnlineLobby(); });
      this.bindSeg('seg-ritual-side', (val) => { this.settings.ritualSide = val; });
      this.bindSeg('seg-ritual-wardens', (val) => {
        const wc = RN.clamp(parseInt(val, 10) || 1, 1, 2);
        this.settings.ritualWardens = wc;
        if (this.settings.ritualRunners + wc > 5) {
          this.settings.ritualRunners = Math.max(1, 5 - wc);
        }
        this.refreshRitualCountsUI();
        this.refreshLobbyUI();
        this.syncOnlineLobby();
      });
      this.bindSeg('seg-ritual-runners', (val) => {
        const rc = RN.clamp(parseInt(val, 10) || 4, 1, 4);
        this.settings.ritualRunners = rc;
        if (this.settings.ritualWardens + rc > 5) {
          this.settings.ritualWardens = Math.max(1, 5 - rc);
        }
        this.refreshRitualCountsUI();
        this.refreshLobbyUI();
        this.syncOnlineLobby();
      });

      // Prevent browser right-click menu on canvas during Ritual mode (Right-Click toggles Flashlight!)
      this.canvas.addEventListener('contextmenu', (e) => {
        if (this.inGame && this.isRitualActive()) e.preventDefault();
      });

      const canvasToViewXY = (e) => {
        const rect = this.canvas.getBoundingClientRect();
        return {
          sx: ((e.clientX - rect.left) / rect.width) * RN.RitualData.CFG.VIEW_W,
          sy: ((e.clientY - rect.top) / rect.height) * RN.RitualData.CFG.VIEW_H
        };
      };

      // Canvas pointer events in Ritual mode (Connect-the-Dots Gate Puzzle, Skill Check, Right-Click Flashlight, Aim & Attack/Gear!)
      this.canvas.addEventListener('pointerdown', (e) => {
        if (!this.inGame || this.quitModalOpen || !this.isRitualActive()) return;
        const st = this.ritualEngine.state;
        if (!st || (st.phase !== 'ritual' && st.phase !== 'endgame')) return;
        const isHost = this.playType === 'online' && this.netRole === 'host';
        const isClient = this.playType === 'online' && this.netRole === 'client';
        const me = st.players[st.mySlot];

        // 1. Connect-the-Dots Gate Minigame interactive drag!
        if (this.ritualEngine.gatePuzzle && this.ritualEngine.gatePuzzle.active) {
          e.preventDefault();
          const { sx, sy } = canvasToViewXY(e);
          this.ritualEngine.handleGatePuzzlePointer('down', sx, sy, isHost, isClient);
          return;
        }

        // 2. Right-Click toggles Runner Flashlight!
        if (e.button === 2 && me && !me.isWarden && me.status === 'alive') {
          e.preventDefault();
          this.ritualEngine.toggleFlashlight(me, isHost, isClient);
          return;
        }

        // 3. 3-Ring Green Zone Skill Check hit!
        if (this.ritualEngine.skillCheck.active) {
          this.ritualEngine.attemptSkillCheckHit(isHost, isClient);
          return;
        }

        if (!me || me.status !== 'alive' || me.inCloset >= 0) return;
        const { sx, sy } = canvasToViewXY(e);
        const worldX = (st.camX - RN.RitualData.CFG.VIEW_W / 2 + sx) / RN.RitualData.CFG.TILE;
        const worldY = (st.camY - RN.RitualData.CFG.VIEW_H / 2 + sy) / RN.RitualData.CFG.TILE;
        const dx = worldX - me.x, dy = worldY - me.y;
        const l = Math.hypot(dx, dy);
        if (l > 0.1) { me.facingX = dx / l; me.facingY = dy / l; }
        if (me.isWarden) this.ritualQueue.attack = true;
        else if (me.gear || me.gear2) this.ritualQueue.skill1 = true;
      });

      this.canvas.addEventListener('pointermove', (e) => {
        if (!this.inGame || !this.isRitualActive()) return;
        const gp = this.ritualEngine.gatePuzzle;
        if (!gp || !gp.active || gp.activePair < 0) return;
        e.preventDefault();
        const { sx, sy } = canvasToViewXY(e);
        const isHost = this.playType === 'online' && this.netRole === 'host';
        const isClient = this.playType === 'online' && this.netRole === 'client';
        this.ritualEngine.handleGatePuzzlePointer('move', sx, sy, isHost, isClient);
      });

      const endGateDrag = (e) => {
        if (!this.inGame || !this.isRitualActive()) return;
        const gp = this.ritualEngine.gatePuzzle;
        if (!gp || !gp.active) return;
        const { sx, sy } = canvasToViewXY(e);
        const isHost = this.playType === 'online' && this.netRole === 'host';
        const isClient = this.playType === 'online' && this.netRole === 'client';
        this.ritualEngine.handleGatePuzzlePointer('up', sx, sy, isHost, isClient);
      };
      global.addEventListener('pointerup', endGateDrag);
      global.addEventListener('pointercancel', endGateDrag);

      // Start button
      $('btn-start-game').onclick = () => {
        RN.Audio.unlock();
        RN.Audio.play('click');
        this.startMatch();
      };

      // Keyboard events
      global.addEventListener('keydown', (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
          if (this.inGame) e.preventDefault();
        }
        // Prevent browser shortcuts if player accidentally hits Ctrl + key in-game
        if (this.inGame && (e.ctrlKey || e.metaKey) && ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyE', 'KeyR', 'KeyT', 'KeyW'].includes(e.code)) {
          e.preventDefault();
        }
        if (!this.inGame) return;
        const firstDown = !this.keys[e.code];
        if (this.quitModalOpen) {
          if (firstDown) {
            if (e.code === 'Escape') this.closeQuitModal();
            else if (e.code === 'Enter') this.returnToLobby(false);
          }
          return;
        }
        this.keys[e.code] = true;

        if (firstDown) {
          if (this.isRitualActive()) {
            const rst = this.ritualEngine.state;
            if (rst && (rst.phase === 'ritual' || rst.phase === 'endgame')) {
              const me = rst.players[rst.mySlot];
              const isHost = this.playType === 'online' && this.netRole === 'host';
              const isClient = this.playType === 'online' && this.netRole === 'client';
              const gpActive = !!(this.ritualEngine.gatePuzzle && this.ritualEngine.gatePuzzle.active);

              if (e.code === 'Escape') {
                if (gpActive) this.ritualEngine.cancelGatePuzzle();
                else if (this.ritualEngine.skillCheck.active) this.ritualEngine.cancelSkillCheck();
                else if (me && !me.isWarden && me.inCloset >= 0) this.ritualEngine.tryQuickTerrainAction(me, isHost, isClient);
                else this.requestQuitGame();
              } else if (e.code === 'KeyT' && me && !me.isWarden && me.status === 'alive') {
                this.ritualEngine.toggleFlashlight(me, isHost, isClient);
              } else if (e.code === 'KeyF' && me && me.status === 'alive') {
                if (gpActive) {
                  this.ritualEngine.cancelGatePuzzle();
                } else if (this.ritualEngine.skillCheck.active) {
                  this.ritualEngine.cancelSkillCheck();
                } else {
                  this.ritualEngine.tryQuickTerrainAction(me, isHost, isClient);
                }
              } else if (gpActive) {
                // While Connect-the-Dots Gate Puzzle is open, keep Space/E/Q safe from accidental gear use
                if (e.code === 'KeyR') this.ritualEngine.resetGatePuzzle();
              } else if ((e.code === 'KeyQ' || e.code === 'Space') && this.ritualEngine.skillCheck.active) {
                this.ritualEngine.attemptSkillCheckHit(isHost, isClient);
              } else if (e.code === 'Space' && me && !me.isWarden && me.inCloset >= 0) {
                this.ritualEngine.tryQuickTerrainAction(me, isHost, isClient);
              } else {
                if (e.code === 'KeyE') this.ritualQueue.skill1 = true;
                if (e.code === 'KeyR') this.ritualQueue.skill2 = true;
                if (e.code === 'KeyQ') this.ritualQueue.useItem = true;
                if (e.code === 'Space') {
                  if (me && me.isWarden) this.ritualQueue.attack = true;
                  else this.ritualQueue.useItem = true;
                }
              }
              if (e.code === 'Tab' && me && (me.status === 'escaped' || me.status === 'dead')) {
                const alive = rst.players.filter(p => p.status === 'alive' || p.status === 'downed');
                if (alive.length) {
                  const idx = alive.findIndex(p => p.index === rst.spectateSlot);
                  rst.spectateSlot = alive[(idx + 1) % alive.length].index;
                }
              }
            } else if (e.code === 'Escape') {
              this.requestQuitGame();
            } else if (e.code === 'Space' && rst && rst.phase === 'over') {
              this.handleNextRoundClick();
            }
          } else {
            if (e.code === 'Escape') {
              this.requestQuitGame();
              return;
            }
            if (this.state && this.state.phase === 'play') {
              if (e.code === 'KeyE' || (this.playType !== 'local' && e.code === 'Space')) {
                this.skillQueued[0] = true;
              }
              if (this.playType === 'local' && (e.code === 'KeyM' || e.code === 'Slash')) {
                this.skillQueued[1] = true;
              }
            }
            if (e.code === 'Space' && this.state && this.state.phase === 'over') {
              this.handleNextRoundClick();
            }
          }
          if (e.code === 'Digit1') this.triggerLocalEmote(0);
          if (e.code === 'Digit2') this.triggerLocalEmote(1);
          if (e.code === 'Digit3') this.triggerLocalEmote(2);
          if (e.code === 'Digit4') this.triggerLocalEmote(3);
        }
      });

      global.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
      global.addEventListener('blur', () => { this.keys = {}; });
      // Guard against accidental Ctrl+W tab close mid-match!
      global.addEventListener('beforeunload', (e) => {
        if (this.inGame) {
          e.preventDefault();
          e.returnValue = '';
        }
      });

      // Touch controls binding (with smooth finger-slide across D-pad!)
      const dpadEl = $('dpad-p0');
      const dpadBtns = dpadEl ? Array.from(dpadEl.querySelectorAll('.touch-btn')) : [];
      const setDpadDir = (dirKey) => {
        ['u', 'd', 'l', 'r'].forEach(k => { this.touch[0][k] = k === dirKey ? 1 : 0; });
        dpadBtns.forEach(b => b.classList.toggle('pressed', b.dataset.k === dirKey));
      };
      if (dpadEl) {
        let activeDpadPtr = null;
        const updateFromPoint = (clientX, clientY) => {
          const rect = dpadEl.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const dx = clientX - cx, dy = clientY - cy;
          if (Math.hypot(dx, dy) < 12) { setDpadDir(null); return; }
          if (Math.abs(dx) > Math.abs(dy)) setDpadDir(dx > 0 ? 'r' : 'l');
          else setDpadDir(dy > 0 ? 'd' : 'u');
        };
        dpadEl.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          RN.Audio.unlock();
          activeDpadPtr = e.pointerId;
          if (dpadEl.setPointerCapture) try { dpadEl.setPointerCapture(e.pointerId); } catch (_) {}
          updateFromPoint(e.clientX, e.clientY);
        });
        dpadEl.addEventListener('pointermove', (e) => {
          if (activeDpadPtr === e.pointerId) { e.preventDefault(); updateFromPoint(e.clientX, e.clientY); }
        });
        const releaseDpad = (e) => {
          if (activeDpadPtr === e.pointerId) { activeDpadPtr = null; setDpadDir(null); }
        };
        dpadEl.addEventListener('pointerup', releaseDpad);
        dpadEl.addEventListener('pointercancel', releaseDpad);
      }

      document.querySelectorAll('.touch-action-btn').forEach(btn => {
        const k = btn.dataset.k;
        const down = (e) => {
          e.preventDefault();
          RN.Audio.unlock();
          btn.classList.add('pressed');
          this.touch[0][k] = 1;
          if (this.isRitualActive()) {
            const rst = this.ritualEngine.state;
            const me = rst ? rst.players[rst.mySlot] : null;
            const isHost = this.playType === 'online' && this.netRole === 'host';
            const isClient = this.playType === 'online' && this.netRole === 'client';
            if (k === 'light' && me && !me.isWarden && me.status === 'alive') {
              this.ritualEngine.toggleFlashlight(me, isHost, isClient);
              return;
            }
            if ((k === 'interact' || k === 'sub') && this.ritualEngine.skillCheck.active) {
              this.ritualEngine.attemptSkillCheckHit(isHost, isClient);
              return;
            }
            if (k === 'skill') this.ritualQueue.skill1 = true;
            if (k === 'sub') {
              if (me && me.isWarden) this.ritualQueue.skill2 = true;
              else this.ritualQueue.useItem = true;
            }
            if (k === 'interact' && me && me.status === 'alive') {
              const didTerrain = this.ritualEngine.tryQuickTerrainAction(me, isHost, isClient);
              if (!didTerrain && me.isWarden) {
                this.ritualQueue.attack = true;
              }
            }
          } else if (k === 'skill' && this.state && this.state.phase === 'play') {
            this.skillQueued[0] = true;
          }
        };
        const up = (e) => {
          e.preventDefault();
          btn.classList.remove('pressed');
          this.touch[0][k] = 0;
        };
        btn.addEventListener('pointerdown', down);
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointerleave', up);
        btn.addEventListener('pointercancel', up);
      });

      if ('ontouchstart' in global || navigator.maxTouchPoints > 0) {
        $('touch-controls').classList.remove('hidden');
      }

      this.refreshLobbyUI();
    }

    bindSeg(containerId, onChange) {
      const box = $(containerId);
      if (!box) return;
      box.querySelectorAll('.seg-btn').forEach(btn => {
        btn.onclick = () => {
          RN.Audio.play('click');
          box.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          onChange(btn.dataset.val);
        };
      });
    }

    buildCharGrid() {
      const grid = $('char-grid');
      grid.innerHTML = '';
      this.portraitCanvases = [];

      RN.CHARS.forEach(c => {
        const card = document.createElement('div');
        card.className = 'char-card';
        card.dataset.charId = c.id;
        card.innerHTML = `
          <div class="char-badge-row"><span class="p-tag p1 hidden">P1</span><span class="p-tag p2 hidden">P2</span></div>
          <canvas class="char-portrait" width="96" height="96"></canvas>
          <div class="char-name">${c.name}</div>
          <div class="char-skill">${c.skillIcon} ${c.skillName}</div>
        `;
        card.onclick = () => {
          RN.Audio.play('click');
          if (this.playType === 'local' && this.pickerTarget === 1) {
            this.settings.p2Char = c.id;
            if ($('input-p2-name').value === '' || RN.CHARS.some(x => x.name === $('input-p2-name').value)) {
              $('input-p2-name').value = c.name;
              this.settings.p2Name = c.name;
            }
          } else {
            this.settings.p1Char = c.id;
            if ($('input-p1-name').value === '' || RN.CHARS.some(x => x.name === $('input-p1-name').value)) {
              $('input-p1-name').value = c.name;
              this.settings.p1Name = c.name;
            }
            this.syncOnlineLobby();
          }
          this.refreshCharSelection();
        };
        grid.appendChild(card);
        this.portraitCanvases.push({ canvas: card.querySelector('canvas'), charId: c.id });
      });

      this.refreshCharSelection();
    }

    isRitualActive() {
      return !!(this.ritualEngine && this.ritualEngine.state);
    }

    buildRitualCharGrids() {
      const D = RN.RitualData;
      const A = D.RUNNER_APPEARANCE;
      const wGrid = $('ritual-warden-grid');
      if (!wGrid) return;
      wGrid.innerHTML = '';
      this.ritualPortraits = [];

      // Populate Runner Appearance Customizer dropdowns
      this.ritualPreviewCanvas = $('ritual-runner-preview');
      const fillSel = (id, items, getVal, getLbl) => {
        const el = $(id);
        if (!el) return;
        el.innerHTML = items.map((it, idx) => `<option value="${getVal(it, idx)}">${getLbl(it, idx)}</option>`).join('');
      };
      fillSel('sel-hair-style', A.hairStyles, it => it.id, it => it.name);
      fillSel('sel-hair-color', A.hairColors, it => it.id, it => it.name);
      fillSel('sel-hat', A.hats, it => it.id, it => it.name);
      fillSel('sel-outfit', A.outfits, it => it.id, it => it.name);
      fillSel('sel-skin', A.skins, (_, i) => String(i), (_, i) => ['Sáng Ấm', 'Trắng Hồng', 'Ngăm Khỏe', 'Sáng Dịu'][i] || `Tông ${i + 1}`);

      const onLookChange = () => {
        RN.Audio.play('click');
        const ap = this.settings.ritualAppearance;
        if ($('sel-hair-style')) ap.hairStyle = $('sel-hair-style').value;
        if ($('sel-hair-color')) ap.hairColor = $('sel-hair-color').value;
        if ($('sel-hat')) ap.hat = $('sel-hat').value;
        if ($('sel-outfit')) ap.outfit = $('sel-outfit').value;
        if ($('sel-skin')) ap.skinIdx = parseInt($('sel-skin').value, 10) || 0;
        this.saveAppearance();
        this.syncOnlineLobby();
      };
      ['sel-hair-style', 'sel-hair-color', 'sel-hat', 'sel-outfit', 'sel-skin'].forEach(id => {
        if ($(id)) $(id).onchange = onLookChange;
      });
      if ($('btn-random-look')) {
        $('btn-random-look').onclick = () => {
          RN.Audio.play('click');
          this.settings.ritualAppearance = {
            hairStyle: A.hairStyles[Math.floor(Math.random() * A.hairStyles.length)].id,
            hairColor: A.hairColors[Math.floor(Math.random() * A.hairColors.length)].id,
            hat: A.hats[Math.floor(Math.random() * A.hats.length)].id,
            outfit: A.outfits[Math.floor(Math.random() * A.outfits.length)].id,
            skinIdx: Math.floor(Math.random() * A.skins.length)
          };
          this.refreshAppearanceUI();
          this.saveAppearance();
          this.syncOnlineLobby();
        };
      }
      this.refreshAppearanceUI();
      this.refreshRitualCountsUI();

      // Build 3 Boss / Warden cards
      D.WARDENS.forEach(w => {
        const card = document.createElement('div');
        card.className = 'ritual-card warden-card';
        card.dataset.wardenId = w.id;
        card.innerHTML = `
          <canvas class="char-portrait" width="84" height="84"></canvas>
          <div class="char-name">${w.icon} ${w.name}</div>
          <div class="char-skill">${w.title}</div>
        `;
        card.onclick = () => {
          RN.Audio.play('click');
          this.settings.ritualWarden = w.id;
          this.refreshRitualCharSelection('warden');
          this.syncOnlineLobby();
        };
        wGrid.appendChild(card);
        this.ritualPortraits.push({ canvas: card.querySelector('canvas'), kind: 'warden', id: w.id });
      });

      this.refreshRitualCharSelection('warden');
    }

    refreshAppearanceUI() {
      const ap = this.settings.ritualAppearance;
      if (!ap) return;
      if ($('sel-hair-style')) $('sel-hair-style').value = ap.hairStyle;
      if ($('sel-hair-color')) $('sel-hair-color').value = ap.hairColor;
      if ($('sel-hat')) $('sel-hat').value = ap.hat;
      if ($('sel-outfit')) $('sel-outfit').value = ap.outfit;
      if ($('sel-skin')) $('sel-skin').value = String(ap.skinIdx || 0);
    }

    refreshRitualCountsUI() {
      const wc = RN.clamp(this.settings.ritualWardens || 1, 1, 2);
      const rc = RN.clamp(this.settings.ritualRunners || 4, 1, Math.min(4, 5 - wc));
      this.settings.ritualWardens = wc;
      this.settings.ritualRunners = rc;
      const wBox = $('seg-ritual-wardens');
      const rBox = $('seg-ritual-runners');
      if (wBox) wBox.querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', parseInt(b.dataset.val, 10) === wc));
      if (rBox) rBox.querySelectorAll('.seg-btn').forEach(b => {
        const v = parseInt(b.dataset.val, 10);
        b.classList.toggle('active', v === rc);
        b.disabled = (v + wc > 5);
        b.style.opacity = b.disabled ? '0.4' : '1';
      });
      const badge = $('ritual-count-badge');
      if (badge) badge.textContent = `${rc} Chạy vs ${wc} Đuổi (${rc + wc}/5)`;
    }

    buildRitualMapPicker() {
      const D = RN.RitualData;
      const select = $('select-ritual-arch');
      const randomBtn = $('btn-ritual-map-random');
      if (!select || !D || !D.MAPS) return;

      this.ritualMapFilter = 'all';
      if (D.ARCHETYPES) {
        select.innerHTML = `<option value="all">📍 Tất cả ${D.ARCHETYPES.length} Khu Vực (${D.MAPS.length} Map)</option>` +
          D.ARCHETYPES.map(a => `<option value="${a.arch}">${a.icon} ${a.name} (4 thời tiết)</option>`).join('');
      }
      select.onchange = () => {
        this.ritualMapFilter = select.value;
        this.renderRitualMapGrid();
      };
      if (randomBtn) {
        randomBtn.onclick = () => {
          RN.Audio.play('click');
          this.settings.ritualMap = 'random';
          this.refreshRitualMapSelection();
          this.syncOnlineLobby();
        };
      }
      this.renderRitualMapGrid();
    }

    renderRitualMapGrid() {
      const D = RN.RitualData;
      const grid = $('ritual-map-grid');
      if (!grid || !D || !D.MAPS) return;
      const filter = this.ritualMapFilter || 'all';
      const list = filter === 'all' ? D.MAPS : D.MAPS.filter(m => m.arch === filter);
      grid.innerHTML = '';
      list.forEach(m => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ritual-map-card' + (this.settings.ritualMap === m.id ? ' selected' : '');
        btn.dataset.mapId = m.id;
        btn.title = `${m.name} — ${m.subtitle}`;
        btn.innerHTML = `
          <span class="rm-icon">${m.icon}</span>
          <span class="rm-info">
            <div class="rm-name">${m.shortName || m.name}</div>
            <div class="rm-meta">${m.weatherBadge || '🌫️ Sương Mù'} • 2 Tầng</div>
          </span>
        `;
        btn.onclick = () => {
          RN.Audio.play('click');
          this.settings.ritualMap = m.id;
          this.refreshRitualMapSelection();
          this.syncOnlineLobby();
        };
        grid.appendChild(btn);
      });
      this.refreshRitualMapSelection();
    }

    refreshRitualMapSelection() {
      const D = RN.RitualData;
      const sel = this.settings.ritualMap || 'random';
      const randomBtn = $('btn-ritual-map-random');
      if (randomBtn) randomBtn.classList.toggle('active', sel === 'random');
      document.querySelectorAll('#ritual-map-grid .ritual-map-card').forEach(card => {
        card.classList.toggle('selected', card.dataset.mapId === sel);
      });
      const badge = $('ritual-map-selected-label');
      if (badge && D && D.MAPS) {
        if (sel === 'random') {
          badge.textContent = `🎲 Ngẫu nhiên (${D.MAPS.length} Map)`;
        } else {
          const m = D.MAPS.find(x => x.id === sel);
          badge.textContent = m ? `${m.icon} ${m.shortName || m.name}` : sel;
        }
      }
    }

    refreshRitualCharSelection() {
      const D = RN.RitualData;
      document.querySelectorAll('#ritual-warden-grid .ritual-card').forEach(c => {
        c.classList.toggle('selected', c.dataset.wardenId === this.settings.ritualWarden);
      });
      const detail = $('ritual-char-detail');
      if (!detail) return;
      const w = D.WARDEN_BY_ID[this.settings.ritualWarden] || D.WARDENS[0];
      detail.innerHTML = `
        <b>${w.icon} ${w.name}</b> — <i>${w.title}</i> (Sát thương: ${w.attackDmg} • <b>🩸 Hút máu 45%</b> • <b>🔥 Mạnh dần theo số Nghi Lễ!</b>)<br>
        <b>[E] ${w.skill1Icon} ${w.skill1Name}:</b> ${w.skill1Desc}<br>
        <b>[R] ${w.skill2Icon} ${w.skill2Name}:</b> ${w.skill2Desc}
      `;
    }

    refreshCharSelection() {
      const activeId = (this.playType === 'local' && this.pickerTarget === 1) ? this.settings.p2Char : this.settings.p1Char;
      document.querySelectorAll('.char-card').forEach(card => {
        const id = card.dataset.charId;
        const isP1 = id === this.settings.p1Char;
        const isP2 = this.playType === 'local' && id === this.settings.p2Char;
        card.classList.remove('selected-p1', 'selected-p2', 'selected-both');
        if (isP1 && isP2) card.classList.add('selected-both');
        else if (isP1) card.classList.add('selected-p1');
        else if (isP2) card.classList.add('selected-p2');

        card.querySelector('.p1').classList.toggle('hidden', !isP1);
        card.querySelector('.p2').classList.toggle('hidden', !isP2);
      });

      const c = RN.CHAR_BY_ID[activeId] || RN.CHARS[0];
      $('char-detail').innerHTML = `
        <b>${c.name}</b> — <i>${c.title}</i><br>
        <b>Tuyệt chiêu ${c.skillIcon} ${c.skillName}:</b> ${c.skillDesc} <span style="color:var(--ink-muted)">(Hồi chiêu: ${c.cooldown}s)</span>
      `;
    }

    refreshLobbyUI() {
      const isPve = this.playType === 'pve';
      const isLocal = this.playType === 'local';
      const isOnline = this.playType === 'online';

      $('local-picker-bar').classList.toggle('hidden', !isLocal);
      $('field-p2-name').classList.toggle('hidden', !isLocal);
      $('label-p1-name').textContent = isLocal ? 'Tên Người 1 (WASD)' : 'Tên của bạn';
      $('panel-online').classList.toggle('hidden', !isOnline);
      $('btn-mode-survival').classList.toggle('hidden', !isPve);
      $('btn-mode-ritual').classList.toggle('hidden', isLocal);

      if ((!isPve && this.settings.mode === 'survival') || (isLocal && this.settings.mode === 'ritual')) {
        this.settings.mode = 'classic';
        $('seg-mode').querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b.dataset.val === 'classic'));
      }

      const isRitual = this.settings.mode === 'ritual';
      const isSurv = this.settings.mode === 'survival';

      // Toggle Classic vs 4v1 Ritual Character Picker on Left Card
      const rTotal = (this.settings.ritualWardens || 1) + (this.settings.ritualRunners || 4);
      const rRatio = `${this.settings.ritualRunners || 4}v${this.settings.ritualWardens || 1}`;
      $('classic-char-panel').classList.toggle('hidden', isRitual);
      $('ritual-char-panel').classList.toggle('hidden', !isRitual);
      $('left-card-heading').textContent = isRitual ? `🕯️ Ngoại Hình & Ác Linh (${rRatio})` : '🎭 Chọn Nhân Vật Tuổi Thơ';
      $('left-card-badge').textContent = isRitual ? 'Tùy biến Ngoại Hình • 3 Boss' : '6 nhân vật & tuyệt chiêu';

      // Toggle settings visibility
      $('group-pve-opts').classList.toggle('hidden', !isPve && !isRitual);
      $('seg-role').classList.toggle('hidden', !isPve || isSurv || isRitual);
      $('seg-bots').classList.toggle('hidden', !isPve || !isSurv);
      $('group-ritual-opts').classList.toggle('hidden', !isRitual);
      $('group-ritual-side').classList.toggle('hidden', !isPve);
      $('group-shift').classList.toggle('hidden', isRitual);
      $('group-classic-extras').classList.toggle('hidden', isRitual);
      $('group-bo').classList.toggle('hidden', this.settings.mode !== 'classic');

      const modeInfo = RN.MODES[this.settings.mode];
      $('mode-hint').textContent = modeInfo ? modeInfo.desc : '';

      // Online start button gating
      const startBtn = $('btn-start-game');
      if (isOnline) {
        $('right-card-heading').textContent = isRitual ? '🌐 Phòng Đêm Nghi Thức (2–5 Người)' : '🌐 Phòng Chơi Online P2P';
        const totalHumans = 1 + (this.netRole === 'host' ? RN.Net.peerCount : Math.max(0, this.onlineRoster.length - 1));
        if (!RN.Net.connected) {
          startBtn.disabled = true;
          startBtn.textContent = '⏳ Kết nối ít nhất 1 bạn ở trên để bắt đầu';
          $('right-card-badge').textContent = 'Chờ kết nối';
          $('match-settings').style.opacity = '0.65';
        } else if (this.netRole === 'host') {
          startBtn.disabled = false;
          startBtn.textContent = isRitual
            ? `🕯️ BẮT ĐẦU ${rRatio} (${Math.min(totalHumans, rTotal)} Người + ${Math.max(0, rTotal - totalHumans)} Bot)!`
            : '🔥 BẮT ĐẦU TRẬN ONLINE!';
          $('right-card-badge').textContent = `Chủ phòng (${totalHumans}/${rTotal})`;
          $('match-settings').style.opacity = '1';
        } else {
          startBtn.disabled = true;
          startBtn.textContent = '✅ Đã sẵn sàng — Chờ Chủ phòng bấm Bắt đầu!';
          $('right-card-badge').textContent = 'Khách đã vào';
          $('match-settings').style.opacity = '0.7';
        }
      } else {
        $('right-card-heading').textContent = isRitual ? `🕯️ Thiết Lập Đêm Nghi Thức ${rRatio}` : '⚙️ Thiết Lập Trận Đấu';
        $('right-card-badge').textContent = isRitual ? `${rTotal} Người (${rRatio})` : (isPve ? 'Đấu với Máy' : '2 Người');
        $('match-settings').style.opacity = '1';
        startBtn.disabled = false;
        startBtn.textContent = isRitual ? `🕯️ VÀO ĐÊM NGHI THỨC ${rRatio}!` : '🎮 BẮT ĐẦU ĐUỔI BẮT!';
      }

      this.refreshCharSelection();
      this.refreshOnlineRoster();
    }

    // ==================== ONLINE HYBRID WSS/P2P NETWORKING ====================
    initNetwork() {
      $('btn-host-room').onclick = async () => {
        RN.Audio.play('click');
        try {
          const info = await RN.Net.hostRoom();
          this.netRole = 'host';
          $('host-code-box').classList.remove('hidden');
          $('btn-disconnect').classList.remove('hidden');
          $('join-room-section').classList.add('hidden');
          $('room-code-text').textContent = info.code;
          $('btn-copy-link').classList.toggle('hidden', !info.shareUrl);
          $('btn-copy-link').dataset.url = info.shareUrl || '';
          if (info.shareUrl && navigator.clipboard) {
            navigator.clipboard.writeText(info.shareUrl).then(() => {
              $('btn-copy-link').textContent = '✅ Đã copy Link!';
              setTimeout(() => { $('btn-copy-link').textContent = '🔗 Copy Link Mời'; }, 2200);
            }).catch(() => {});
          }
          this.refreshLobbyUI();
        } catch (_) {}
      };

      const doJoin = async (rawCode) => {
        try {
          this.netRole = 'client';
          $('btn-disconnect').classList.remove('hidden');
          await RN.Net.joinRoom(rawCode);
          $('join-room-section').classList.add('hidden');
        } catch (_) {
          this.netRole = null;
          $('btn-disconnect').classList.add('hidden');
          $('join-room-section').classList.remove('hidden');
        }
      };
      this._doJoinRoom = doJoin;

      $('btn-join-room').onclick = () => {
        RN.Audio.play('click');
        doJoin($('input-room-code').value);
      };
      $('input-room-code').onkeydown = (e) => {
        if (e.key === 'Enter') {
          RN.Audio.play('click');
          doJoin($('input-room-code').value);
        }
      };

      $('btn-disconnect').onclick = () => {
        RN.Net.disconnect();
        this.netRole = null;
        this.remoteInfo.connected = false;
        this.onlinePeers.clear();
        this.onlineRoster = [];
        $('host-code-box').classList.add('hidden');
        $('btn-disconnect').classList.add('hidden');
        $('online-roster').classList.add('hidden');
        $('join-room-section').classList.remove('hidden');
        this.refreshLobbyUI();
      };

      $('btn-copy-code').onclick = () => {
        const txt = $('room-code-text').textContent;
        if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
        $('btn-copy-code').textContent = '✅ Đã copy!';
        setTimeout(() => { $('btn-copy-code').textContent = '📋 Copy Mã'; }, 1400);
      };

      $('btn-copy-link').onclick = () => {
        const url = $('btn-copy-link').dataset.url;
        if (url && navigator.clipboard) navigator.clipboard.writeText(url).catch(() => {});
        $('btn-copy-link').textContent = '✅ Đã copy Link!';
        setTimeout(() => { $('btn-copy-link').textContent = '🔗 Copy Link Mời'; }, 1600);
      };

      // Net callbacks
      RN.Net.onStatus = (st) => {
        const kind = st.state === 'connected' ? 'ok' : st.state === 'error' ? 'err' : '';
        this.setOnlineStatus(kind, st.text);
        if (this.inGame && st.ping > 0) {
          const pingText = `${st.p2p ? '⚡' : '🌐'}${st.ping}ms`;
          $('hud-ping').classList.remove('hidden');
          $('hud-ping').textContent = pingText;
          if ($('hud-r-ping')) {
            $('hud-r-ping').classList.remove('hidden');
            $('hud-r-ping').textContent = pingText;
          }
        }
      };

      RN.Net.onConnected = (role) => {
        this.netRole = role;
        this.remoteInfo.connected = true;
        RN.Audio.play('pickup');
        $('online-roster').classList.remove('hidden');
        $('join-room-section').classList.add('hidden');
        this.syncOnlineLobby();
        this.refreshLobbyUI();
      };

      RN.Net.onPeerJoined = (peerId) => {
        if (this.netRole !== 'host') return;
        if (!this.onlinePeers.has(peerId)) {
          this.onlinePeers.set(peerId, {
            peerId,
            name: `Khách ${this.onlinePeers.size + 1}`,
            charId: 'bong',
            roleId: RN.RitualData.RUNNER_ROLES[(this.onlinePeers.size + 1) % 4].id,
            wardenId: 'co_hon'
          });
        }
        RN.Audio.play('pickup');
        this.syncOnlineLobby();
        this.refreshLobbyUI();
      };

      RN.Net.onPeerLeft = (peerId) => {
        if (this.netRole !== 'host') return;
        this.onlinePeers.delete(peerId);
        // Mid-game 4v1 Ritual resilience: seamlessly convert disconnected player into a Bot!
        if (this.inGame && this.isRitualActive()) {
          const rst = this.ritualEngine.state;
          const p = rst.players.find(pl => pl.peerId === peerId);
          if (p) {
            p.isBot = true;
            p.peerId = null;
            this.ritualEngine.emitCallout(p.x, p.y - 0.7, `🤖 Bot thay thế ${p.name}!`, '#ffd54f', true);
          }
        }
        this.syncOnlineLobby();
        this.refreshLobbyUI();
      };

      RN.Net.onDisconnected = () => {
        this.remoteInfo.connected = false;
        this.onlinePeers.clear();
        this.onlineRoster = [];
        this.refreshOnlineRoster();
        if (this.inGame && this.playType === 'online') {
          this.showModalResult('⚠️ Kết nối phòng đã đóng', 'Kết nối đã ngắt. Bạn có thể quay về sảnh để tạo phòng mới!', true);
        }
        this.refreshLobbyUI();
      };

      RN.Net.onMessage = (msg) => this.handleNetMessage(msg);
    }

    setOnlineStatus(kind, text) {
      const el = $('online-status');
      el.className = 'status-banner' + (kind ? ' ' + kind : '');
      el.textContent = text;
    }

    checkUrlRoomParam() {
      try {
        const params = new URLSearchParams(global.location.search);
        const room = params.get('room');
        if (room) {
          const clean = room.trim().toUpperCase();
          this.playType = 'online';
          document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.playType === 'online'));
          $('input-room-code').value = clean;
          this.refreshLobbyUI();
          this.setOnlineStatus('', `Đang tự động vào phòng ${clean} từ link mời...`);
          // Auto-join immediately (waiting briefly if CDN fallback script is still loading)
          const tryJoin = (retries) => {
            if (RN.Net.hasMqtt()) {
              this._doJoinRoom(clean);
            } else if (retries > 0) {
              setTimeout(() => tryJoin(retries - 1), 250);
            } else {
              this.setOnlineStatus('err', 'Không tải được kết nối mạng. Hãy kiểm tra Internet rồi bấm "Vào"!');
            }
          };
          setTimeout(() => tryJoin(12), 180);
        }
      } catch (_) {}
    }

    buildHostRosterList() {
      const list = [{
        peerId: RN.Net.myId,
        isHost: true,
        name: this.settings.p1Name,
        charId: this.settings.p1Char,
        roleId: this.settings.ritualRole,
        wardenId: this.settings.ritualWarden,
        appearance: RN.RitualData.encodeAppearance(this.settings.ritualAppearance)
      }];
      for (const peer of this.onlinePeers.values()) {
        list.push(Object.assign({ isHost: false }, peer));
      }
      return list;
    }

    syncOnlineLobby() {
      if (!RN.Net.connected) return;
      const encLook = RN.RitualData.encodeAppearance(this.settings.ritualAppearance);
      if (this.netRole === 'host') {
        this.onlineRoster = this.buildHostRosterList();
        RN.Net.send({
          t: 'lobby',
          name: this.settings.p1Name,
          charId: this.settings.p1Char,
          roleId: this.settings.ritualRole,
          wardenId: this.settings.ritualWarden,
          appearance: encLook,
          mode: this.settings.mode,
          shiftSec: this.settings.shiftSec,
          skills: this.settings.skills,
          boTarget: this.settings.boTarget,
          ritualMap: this.settings.ritualMap,
          ritualWardens: this.settings.ritualWardens,
          ritualRunners: this.settings.ritualRunners,
          difficulty: this.settings.difficulty,
          roster: this.onlineRoster
        });
      } else {
        RN.Net.send({
          t: 'lobby',
          name: this.settings.p1Name,
          charId: this.settings.p1Char,
          roleId: this.settings.ritualRole,
          wardenId: this.settings.ritualWarden,
          appearance: encLook
        });
      }
      this.refreshOnlineRoster();
    }

    refreshOnlineRoster() {
      const box = $('online-roster');
      if (!box || !RN.Net.connected) return;
      const isRitual = this.settings.mode === 'ritual';
      box.classList.toggle('five', isRitual);

      const roster = this.netRole === 'host'
        ? this.buildHostRosterList()
        : (this.onlineRoster.length ? this.onlineRoster : [
            { isHost: true, name: this.remoteInfo.name, charId: this.remoteInfo.charId, roleId: 'phap_su' },
            { isHost: false, name: this.settings.p1Name, charId: this.settings.p1Char, roleId: this.settings.ritualRole }
          ]);

      const maxSlots = isRitual ? ((this.settings.ritualWardens || 1) + (this.settings.ritualRunners || 4)) : 2;
      let html = '';
      for (let i = 0; i < maxSlots; i++) {
        const entry = roster[i];
        if (entry) {
          const badge = entry.isHost ? '👑 Chủ phòng' : `⚡ Người ${i + 1}`;
          let subName;
          if (isRitual) {
            const wDef = RN.RitualData.WARDEN_BY_ID[entry.wardenId] || RN.RitualData.WARDENS[0];
            subName = `Sẵn sàng • ${wDef.icon}`;
          } else {
            const cDef = RN.CHAR_BY_ID[entry.charId] || RN.CHARS[0];
            subName = cDef.name;
          }
          html += `<div class="roster-slot ready"><b>${badge}</b><br>${entry.name} (${subName})</div>`;
        } else {
          html += `<div class="roster-slot bot-fill"><b>🤖 Ô ${i + 1}</b><br>Tự điền Bot</div>`;
        }
      }
      box.innerHTML = html;
    }

    handleNetMessage(msg) {
      switch (msg.t) {
        case 'lobby':
          if (this.netRole === 'host') {
            const fromId = msg._from || RN.Net.peerId;
            if (fromId) {
              this.onlinePeers.set(fromId, {
                peerId: fromId,
                name: msg.name || 'Bạn Chơi',
                charId: msg.charId || 'bong',
                roleId: msg.roleId || 'trinh_sat',
                wardenId: msg.wardenId || 'co_hon',
                appearance: msg.appearance || null
              });
              if (fromId === RN.Net.peerId) {
                this.remoteInfo.name = msg.name || 'Bạn Chơi';
                this.remoteInfo.charId = msg.charId || 'bong';
              }
            }
            this.syncOnlineLobby();
          } else {
            this.remoteInfo.name = msg.name || 'Chủ phòng';
            this.remoteInfo.charId = msg.charId || 'ti';
            if (Array.isArray(msg.roster)) this.onlineRoster = msg.roster;
            this.settings.mode = msg.mode || 'classic';
            this.settings.shiftSec = msg.shiftSec || 11;
            this.settings.skills = !!msg.skills;
            this.settings.boTarget = msg.boTarget || 2;
            if (msg.ritualMap) this.settings.ritualMap = msg.ritualMap;
            if (msg.ritualWardens) this.settings.ritualWardens = msg.ritualWardens;
            if (msg.ritualRunners) this.settings.ritualRunners = msg.ritualRunners;
            if (msg.difficulty) this.settings.difficulty = msg.difficulty;
            $('seg-mode').querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b.dataset.val === this.settings.mode));
            $('seg-shift').querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', parseInt(b.dataset.val, 10) === this.settings.shiftSec));
            $('seg-skills').querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', (b.dataset.val === '1') === this.settings.skills));
            $('seg-bo').querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', parseInt(b.dataset.val, 10) === this.settings.boTarget));
            this.refreshRitualMapSelection();
            this.refreshRitualCountsUI();
            $('seg-diff').querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b.dataset.val === this.settings.difficulty));
          }
          this.refreshOnlineRoster();
          this.refreshLobbyUI();
          break;

        // ---- 4v1 RITUAL ONLINE PROTOCOL ----
        case 'rstart':
          if (this.netRole === 'client' && msg.payload) {
            this.settings.mode = 'ritual';
            const mySlot = Math.max(0, msg.payload.players.findIndex(p => p.peerId === RN.Net.myId));
            this.ritualEngine.applyClientStart(msg.payload, mySlot);
            this.state = null;
            this.showGameScreen(true);
            this.updateRitualHUD();
          }
          break;

        case 'rcpos':
          if (this.netRole === 'host' && this.isRitualActive()) {
            this.ritualEngine.receiveClientInput(msg.sl, msg);
          }
          break;

        case 'rskillcheck':
          if (this.netRole === 'host' && this.isRitualActive()) {
            const p = this.ritualEngine.state.players[msg.sl];
            this.ritualEngine.applySkillCheckOutcome(p, msg.kind, msg.id, msg.out, true);
          }
          break;

        case 'raction':
          if (this.netRole === 'host' && this.isRitualActive()) {
            this.ritualEngine.handleRemoteAction(msg.sl, msg);
          }
          break;

        case 'rgateStage':
          if (this.netRole === 'host' && this.isRitualActive()) {
            const p = this.ritualEngine.state.players[msg.sl];
            this.ritualEngine.applyGateStageComplete(p, msg.gateId, msg.stage, true);
          }
          break;

        case 'rmapshift':
          if (this.netRole === 'client' && this.isRitualActive()) {
            this.ritualEngine.applyClientMapShift(msg);
          }
          break;

        case 'rforcePos':
          if (this.netRole === 'client' && this.isRitualActive()) {
            this.ritualEngine.applyForcePos(msg);
          }
          break;

        case 'rsnap':
          if (this.netRole === 'client' && this.isRitualActive()) {
            this.ritualEngine.applyClientSnapshot(msg);
          }
          break;

        case 'rfx':
          if (this.netRole === 'client' && this.isRitualActive()) {
            this.ritualEngine.applyFx(msg);
          }
          break;

        case 'rover':
          if (this.netRole === 'client' && this.isRitualActive() && msg.summary) {
            const rst = this.ritualEngine.state;
            rst.phase = 'over';
            const me = rst.players[rst.mySlot];
            const won = (msg.summary.winnerTeam === 'warden' && me.isWarden) || (msg.summary.winnerTeam === 'runners' && !me.isWarden);
            RN.Audio.play(won ? 'win' : 'lose');
            this.showRitualResult(msg.summary, true);
          }
          break;

        case 'matchAbort':
          if (this.netRole === 'client' && this.inGame) {
            this.returnToLobby(false, true);
            this.setOnlineStatus('', 'Chủ phòng đã thoát trận đấu hiện tại và quay về sảnh.');
          }
          break;

        case 'rquit':
          if (this.netRole === 'host' && this.inGame && this.isRitualActive()) {
            const rst = this.ritualEngine.state;
            const qp = rst && rst.players[msg.sl];
            if (qp && !qp.isBot) {
              qp.isBot = true;
              qp.peerId = null;
              this.ritualEngine.emitCallout(qp.x, qp.y - 0.7, `🤖 Bot thay thế ${qp.name}!`, '#ffd54f', true, qp.floor || 0);
            }
          }
          break;

        case 'cpos':
          if (this.netRole === 'host' && this.state && this.state.players[1]) {
            const p1 = this.state.players[1];
            // Ignore stale in-flight positions from before an authoritative teleport/shift
            if (typeof msg.seq === 'number' && msg.seq < p1.posSeq) break;
            this.remoteState.x = msg.x;
            this.remoteState.y = msg.y;
            this.remoteState.vx = msg.vx || 0;
            this.remoteState.vy = msg.vy || 0;
            this.remoteState.fx = msg.fx || p1.facingX;
            this.remoteState.fy = msg.fy || p1.facingY;
            this.remoteState.mv = !!msg.mv;
            this.remoteState.st = typeof msg.st === 'number' ? msg.st : p1.stamina;
            this.remoteState.fg = !!msg.fg;
            this.remoteState.hasData = true;
            if (msg.sk) this.remoteSkillReq = true;
          }
          break;

        case 'forcePos':
          if (this.netRole === 'client' && this.state && this.state.players[1]) {
            const me = this.state.players[1];
            if (msg.seq >= me.posSeq) {
              me.posSeq = msg.seq;
              me.x = msg.x;
              me.y = msg.y;
              me.targetX = msg.x;
              me.targetY = msg.y;
              if (msg.dashTimer > 0) {
                me.dashVx = msg.dashVx || 0;
                me.dashVy = msg.dashVy || 0;
                me.dashTimer = msg.dashTimer;
              }
              if (msg.stunTimer > 0) {
                me.stunTimer = Math.max(me.stunTimer, msg.stunTimer);
              }
            }
          }
          break;

        case 'emote':
          if (this.isRitualActive()) {
            const rst = this.ritualEngine.state;
            const em = RN.EMOTES[msg.idx];
            const slot = typeof msg.sl === 'number' ? msg.sl : 0;
            const p = rst.players[slot];
            if (p && em) {
              p.emote = em;
              p.emoteTimer = 2.4;
              RN.Audio.play('emote');
              if (this.netRole === 'host') {
                RN.Net.send({ t: 'emote', idx: msg.idx, sl: slot });
              }
            }
          } else if (this.state && this.state.players) {
            const idx = this.netRole === 'host' ? 1 : 0;
            const p = this.state.players[idx];
            const em = RN.EMOTES[msg.idx];
            if (p && em) {
              p.emote = em;
              p.emoteTimer = 2.4;
              RN.Audio.play('emote');
            }
          }
          break;

        case 'start':
          if (this.netRole === 'client') {
            this.applyClientMatchStart(msg);
          }
          break;

        case 'tagClaim':
          if (this.netRole === 'host' && this.state && this.state.phase === 'play') {
            const p0 = this.state.players[0], p1 = this.state.players[1];
            if (p0 && p1 && p1.isChaser && !p0.isChaser && p0.immuneTimer <= 0) {
              // Lag compensation: check Host's current position AND recent position history!
              const now = performance.now();
              const maxAge = Math.min(Math.max((RN.Net.pingMs || 150) * 2.2 + 260, 400), 1000);
              let minDist = Math.hypot(p0.x - msg.x, p0.y - msg.y);
              for (const h of this.p0History) {
                if (now - h.t <= maxAge) {
                  const d = Math.hypot(h.x - msg.x, h.y - msg.y);
                  if (d < minDist) minDist = d;
                }
              }
              if (minDist < CFG.TAG_RADIUS + 0.45) {
                this.resolveTag(p1, p0, Math.max(0.2, minDist));
              }
            }
          }
          break;

        case 'nextMap':
          if (this.netRole === 'client' && this.state && msg.map) {
            this.state.nextMap = this.decodeCompactMap(msg.map);
          }
          break;

        case 'mapShift':
          if (this.netRole === 'client' && this.state) {
            if (msg.useNext && this.state.nextMap) {
              this.state.map = this.state.nextMap;
              if (msg.carved && msg.carved.length) {
                for (const [cx, cy] of msg.carved) {
                  if (this.state.map.grid[cy]) this.state.map.grid[cy][cx] = T.FLOOR;
                }
                this.mapRenderer.cachedKey = ''; // force re-bake if carved
              }
            } else if (msg.map) {
              this.state.map = this.decodeCompactMap(msg.map);
            }
            this.state.nextMap = null;
            this.state.shiftTimer = this.state.shiftInterval;
            this.state.event = msg.event || null;
            this.state.eventBannerTimer = msg.event ? 3.2 : 0;
            this.state.morphProgress = 0;
            this.state.morphFlash = 1;
            this.state.mapsVisited = (this.state.mapsVisited || 1) + 1;
            if (msg.p1 && this.state.players[1]) {
              const me = this.state.players[1];
              me.x = msg.p1.x;
              me.y = msg.p1.y;
              me.targetX = msg.p1.x;
              me.targetY = msg.p1.y;
              me.posSeq = msg.p1.seq;
              me.dashTimer = 0;
            }
            RN.Audio.play('shift');
            this.spawnBurst(CFG.COLS / 2, CFG.ROWS / 2, this.state.map.biome.particle, 24);
          }
          break;

        case 'snap':
          if (this.netRole === 'client' && this.state) {
            this.applyClientSnapshot(msg);
          }
          break;

        case 'fx':
          if (this.netRole === 'client' && this.state) {
            if (msg.sfx) RN.Audio.play(msg.sfx);
            if (msg.callout) this.addCallout(msg.callout.x, msg.callout.y, msg.callout.text, msg.callout.color);
            if (msg.ring) this.state.rings.push(msg.ring);
            if (msg.burst) this.spawnBurst(msg.burst.x, msg.burst.y, msg.burst.color, msg.burst.n);
            if (msg.shake) this.state.shake = Math.max(this.state.shake, msg.shake);
          }
          break;

        case 'roundOver':
          if (this.netRole === 'client' && this.state) {
            this.state.phase = 'over';
            this.state.scores = msg.scores;
            this.state.mapsVisited = msg.stats.maps;
            this.state.nearMissCount = msg.stats.dodges;
            this.state.itemsPicked = msg.stats.items;
            RN.Audio.play(msg.winnerIdx === 1 ? 'win' : 'lose');
            this.showModalResult(msg.title, msg.sub, msg.matchOver, true);
          }
          break;

        case 'rematchReq':
          if (this.netRole === 'host') {
            if ((this.isRitualActive() && this.ritualEngine.state.phase === 'over') || (this.state && this.state.phase === 'over')) {
              this.handleNextRoundClick();
            }
          }
          break;
      }
    }

    // ==================== MATCH & ROUND LIFECYCLE ====================
    startMatch() {
      const s = this.settings;
      if (s.mode === 'ritual') {
        this.startRitualMatch();
        return;
      }
      this.ritualEngine.state = null;
      const scores = [0, 0];
      const chaserIdx = (this.playType === 'pve' && s.role === 'chaser') ? 0 : 1;

      this.showGameScreen(false);
      this.beginRound(1, scores, chaserIdx);
    }

    startRitualMatch() {
      const s = this.settings;
      const isOnline = this.playType === 'online';
      const humanRoster = isOnline
        ? this.buildHostRosterList()
        : [{
            peerId: null,
            name: s.p1Name,
            roleId: s.ritualRole,
            wardenId: s.ritualWarden,
            appearance: RN.RitualData.encodeAppearance(s.ritualAppearance),
            isHost: true
          }];

      this.state = null;
      const payload = this.ritualEngine.startMatch({
        isOnline,
        mapChoice: s.ritualMap,
        difficulty: s.difficulty,
        pveSide: isOnline ? 'random' : s.ritualSide,
        wardenCount: s.ritualWardens || 1,
        runnerCount: s.ritualRunners || 4,
        humanRoster
      });

      this.showGameScreen(true);
      this.updateRitualHUD();

      if (isOnline && this.netRole === 'host') {
        RN.Net.send({ t: 'rstart', payload });
      }
    }

    showGameScreen(isRitual = false) {
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      this.inGame = true;
      this.quitModalOpen = false;
      if ($('modal-quit')) $('modal-quit').classList.add('hidden');
      this.skillQueued = [false, false];
      this.ritualQueue = { attack: false, skill1: false, skill2: false, useItem: false };
      this.remoteState.hasData = false;
      this.remoteSkillReq = false;
      $('screen-lobby').classList.add('hidden');
      $('screen-game').classList.remove('hidden');
      $('btn-back-lobby').classList.remove('hidden');
      $('btn-touch-toggle').classList.remove('hidden');
      if ($('btn-switch-ritual-map')) {
        const canSwitch = isRitual && (this.playType !== 'online' || this.netRole === 'host');
        $('btn-switch-ritual-map').classList.toggle('hidden', !canSwitch);
      }
      $('modal-result').classList.add('hidden');
      $('hud-ping').classList.toggle('hidden', this.playType !== 'online');
      if ($('hud-r-ping')) $('hud-r-ping').classList.toggle('hidden', this.playType !== 'online');

      $('hud-classic').classList.toggle('hidden', isRitual);
      $('hud-ritual').classList.toggle('hidden', !isRitual);
      $('btn-touch-interact').classList.toggle('hidden', !isRitual);
      $('btn-touch-sub').classList.toggle('hidden', !isRitual);
      if ($('btn-touch-light')) $('btn-touch-light').classList.toggle('hidden', !isRitual);
      if ($('btn-touch-skill') && !isRitual) $('btn-touch-skill').innerHTML = '✨<br>Chiêu';

      // Switch MP3 background track according to active game mode!
      if (RN.Audio.playMusic) {
        if (isRitual) RN.Audio.playMusic('4v1');
        else if (this.playType === 'pve') RN.Audio.playMusic('pve');
        else RN.Audio.playMusic('pvp');
      }

      if (isRitual) {
        $('controls-legend').innerHTML = 'Đi bộ: <b>WASD / Mũi tên</b> • Chạy nhanh: <b>Shift</b> • Đèn pin: <b>T / Chuột Phải</b> • <b>[F]</b>: Mở Rương / Tế Đàn / Cổng / Thang / Trốn • Đồ/Chiêu: <b>E / Q / R</b> • <b>Esc</b>: Thoát';
      } else {
        $('controls-legend').innerHTML = this.playType === 'local'
          ? '<b>Người 1:</b> WASD + LShift (nhanh) + E (chiêu) &nbsp;|&nbsp; <b>Người 2:</b> Mũi tên + RShift/Enter (nhanh) + M (chiêu) • <b>Esc</b>: Thoát'
          : 'Đi bộ: <b>WASD / Mũi tên</b> • Chạy nhanh: <b>Shift</b> • Chiêu: <b>Space / E</b> • Biểu cảm: <b>1-4</b> • <b>Esc</b>: Thoát';
      }
    }

    requestQuitGame() {
      if (!this.inGame) return;
      const isOver = (this.isRitualActive() && this.ritualEngine.state.phase === 'over') ||
        (this.state && this.state.phase === 'over') ||
        !$('modal-result').classList.contains('hidden');
      if (isOver) {
        this.returnToLobby(false);
        return;
      }
      RN.Audio.play('click');
      this.quitModalOpen = true;
      this.keys = {};
      if ($('quit-modal-sub')) {
        $('quit-modal-sub').textContent = this.playType === 'online'
          ? (this.netRole === 'host'
            ? 'Bạn đang làm Chủ phòng — thoát sẽ đưa cả phòng về sảnh.'
            : 'Bạn đang chơi Online — thoát trận sẽ để Bot thay bạn tiếp tục.')
          : 'Trận đấu đang tạm dừng. Bạn có chắc muốn thoát về sảnh chính?';
      }
      if ($('quit-online-row')) {
        $('quit-online-row').classList.toggle('hidden', !(this.playType === 'online' && RN.Net.connected));
      }
      if ($('modal-quit')) $('modal-quit').classList.remove('hidden');
    }

    closeQuitModal() {
      if (!this.quitModalOpen) return;
      RN.Audio.play('click');
      this.quitModalOpen = false;
      this.keys = {};
      if ($('modal-quit')) $('modal-quit').classList.add('hidden');
    }

    returnToLobby(alsoDisconnect = false, fromRemoteAbort = false) {
      RN.Audio.play('click');
      if (!fromRemoteAbort && this.inGame && this.playType === 'online' && RN.Net.connected) {
        if (this.netRole === 'host') {
          RN.Net.send({ t: 'matchAbort' });
        } else if (this.netRole === 'client' && this.isRitualActive()) {
          RN.Net.send({ t: 'rquit', sl: this.ritualEngine.state.mySlot });
        }
      }
      if (this.ritualEngine) {
        this.ritualEngine.cancelSkillCheck();
        this.ritualEngine.cancelGatePuzzle();
      }
      this.quitModalOpen = false;
      this.inGame = false;
      this.keys = {};
      this.touch = [{ u: 0, d: 0, l: 0, r: 0, sprint: 0, skill: 0, interact: 0, sub: 0 }];
      this.state = null;
      this.ritualEngine.state = null;
      if ($('modal-quit')) $('modal-quit').classList.add('hidden');
      $('modal-result').classList.add('hidden');
      $('modal-help').classList.add('hidden');
      $('screen-game').classList.add('hidden');
      $('screen-lobby').classList.remove('hidden');
      $('btn-back-lobby').classList.add('hidden');
      $('btn-touch-toggle').classList.add('hidden');
      if ($('btn-switch-ritual-map')) $('btn-switch-ritual-map').classList.add('hidden');
      RN.Audio.updateHeartbeat(0, 0);
      if (RN.Audio.playMusic) RN.Audio.playMusic('sanhcho');

      if (alsoDisconnect && this.playType === 'online') {
        RN.Net.disconnect();
        this.netRole = null;
        this.remoteInfo.connected = false;
        this.onlinePeers.clear();
        this.onlineRoster = [];
        $('host-code-box').classList.add('hidden');
        $('btn-disconnect').classList.add('hidden');
        $('online-roster').classList.add('hidden');
        $('join-room-section').classList.remove('hidden');
      }
      this.refreshLobbyUI();
    }

    createPlayer(index, name, charId, x, y, isChaser, isBot) {
      return {
        index,
        name,
        charId,
        x,
        y,
        vx: 0,
        vy: 0,
        targetX: x,
        targetY: y,
        posSeq: 0,
        facingX: index === 0 ? 1 : -1,
        facingY: 0,
        moving: false,
        animTime: 0,
        isChaser,
        isBot,
        stamina: CFG.STAMINA_MAX,
        fatigued: false,
        skillCd: 0,
        boostTimer: 0,
        stunTimer: 0,
        slowTimer: 0,
        stealthTimer: 0,
        revealedTimer: 0,
        immuneTimer: 0,
        padCd: 0,
        dashTimer: 0,
        dashVx: 0,
        dashVy: 0,
        shield: false,
        escapeTime: 0,
        nearMissArmed: false,
        nearMissCd: 0,
        trail: [],
        emote: null,
        emoteTimer: 0
      };
    }

    beginRound(roundNum, scores, chaserIdx) {
      const s = this.settings;
      const mode = s.mode;
      const players = [];

      if (this.playType === 'pve') {
        if (mode === 'survival') {
          players.push(this.createPlayer(0, s.p1Name, s.p1Char, 2.5, 7.5, false, false));
          const botSpawns = [[CFG.COLS - 2.5, 2.5], [CFG.COLS - 2.5, CFG.ROWS - 2.5], [Math.floor(CFG.COLS / 2) + 0.5, 2.5]];
          const botPool = RN.CHARS.filter(c => c.id !== s.p1Char);
          for (let i = 0; i < s.botCount; i++) {
            const bc = botPool[i % botPool.length];
            players.push(this.createPlayer(i + 1, `Bot ${bc.name}`, bc.id, botSpawns[i][0], botSpawns[i][1], true, true));
          }
        } else {
          const botChar = RN.CHARS.find(c => c.id !== s.p1Char) || RN.CHARS[1];
          players.push(this.createPlayer(0, s.p1Name, s.p1Char, 2.5, 2.5, chaserIdx === 0, false));
          players.push(this.createPlayer(1, `Bot ${botChar.name}`, botChar.id, CFG.COLS - 2.5, CFG.ROWS - 2.5, chaserIdx === 1, true));
        }
      } else if (this.playType === 'local') {
        players.push(this.createPlayer(0, s.p1Name, s.p1Char, 2.5, 2.5, chaserIdx === 0, false));
        players.push(this.createPlayer(1, s.p2Name, s.p2Char, CFG.COLS - 2.5, CFG.ROWS - 2.5, chaserIdx === 1, false));
      } else if (this.playType === 'online' && this.netRole === 'host') {
        players.push(this.createPlayer(0, s.p1Name, s.p1Char, 2.5, 2.5, chaserIdx === 0, false));
        players.push(this.createPlayer(1, this.remoteInfo.name, this.remoteInfo.charId, CFG.COLS - 2.5, CFG.ROWS - 2.5, chaserIdx === 1, false));
      }

      const biome0 = Math.floor(Math.random() * RN.Maps.BIOMES.length);
      const seed0 = (Math.random() * 1e9) | 0;
      const keep = players.map(p => [Math.floor(p.x), Math.floor(p.y)]);
      const map = RN.Maps.generateMapData(biome0, seed0, keep);
      map._keep = keep;

      const roundTime = mode === 'tagswap' ? CFG.ROUND_TIME_TAGSWAP : mode === 'survival' ? CFG.ROUND_TIME_SURVIVAL : CFG.ROUND_TIME_CLASSIC;

      this.state = {
        mode,
        round: roundNum,
        scores: scores.slice(),
        chaserIdx,
        skillsEnabled: s.skills,
        shiftInterval: s.shiftSec,
        boTarget: s.boTarget,
        phase: 'countdown',
        countdownTimer: 2.6,
        lastCountdownInt: 3,
        time: roundTime,
        shiftTimer: s.shiftSec,
        lastShiftWarnInt: 4,
        itemTimer: 2.2,
        map,
        nextMap: null,
        morphProgress: 1,
        morphFlash: 0,
        event: null,
        eventBannerTimer: 0,
        players,
        items: [],
        traps: [],
        smokes: [],
        rings: [],
        particles: [],
        callouts: [],
        shake: 0,
        hitStop: 0,
        tension: 0,
        mapsVisited: 1,
        nearMissCount: 0,
        itemsPicked: 0
      };

      this.skillQueued = [false, false];
      this.remoteState.hasData = false;
      this.remoteSkillReq = false;
      this.p0History = [];
      this.tagClaimCd = 0;
      this.spawnRandomItem();
      $('modal-result').classList.add('hidden');

      if (this.playType === 'online' && this.netRole === 'host') {
        RN.Net.send({
          t: 'start',
          mode,
          round: roundNum,
          scores: this.state.scores,
          skillsEnabled: s.skills,
          shiftInterval: s.shiftSec,
          boTarget: s.boTarget,
          time: roundTime,
          map: { b: map.biomeIdx, s: map.seed, k: map._keep },
          players: players.map(p => ({ index: p.index, name: p.name, charId: p.charId, x: p.x, y: p.y, isChaser: p.isChaser }))
        });
      }

      this.updateHUD();
    }

    decodeCompactMap(m) {
      if (m && m.grid) return RN.Maps.buildVisualMeta(m);
      return RN.Maps.generateMapData(m.b, m.s, m.k);
    }

    applyClientMatchStart(msg) {
      this.ritualEngine.state = null;
      this.showGameScreen(false);
      const map = this.decodeCompactMap(msg.map);
      const players = msg.players.map(pm => this.createPlayer(pm.index, pm.name, pm.charId, pm.x, pm.y, pm.isChaser, false));
      this.state = {
        mode: msg.mode,
        round: msg.round,
        scores: msg.scores,
        skillsEnabled: msg.skillsEnabled,
        shiftInterval: msg.shiftInterval,
        boTarget: msg.boTarget,
        phase: 'countdown',
        countdownTimer: 2.6,
        time: msg.time,
        shiftTimer: msg.shiftInterval,
        map,
        nextMap: null,
        morphProgress: 1,
        morphFlash: 0,
        event: null,
        eventBannerTimer: 0,
        players,
        items: [],
        traps: [],
        smokes: [],
        rings: [],
        particles: [],
        callouts: [],
        shake: 0,
        hitStop: 0,
        tension: 0,
        mapsVisited: 1,
        nearMissCount: 0,
        itemsPicked: 0
      };
      this.updateHUD();
    }

    applyClientSnapshot(snap) {
      const st = this.state;
      st.phase = snap.ph;
      st.time = snap.tm;
      st.shiftTimer = snap.st;
      st.countdownTimer = snap.cd;
      st.scores = snap.sc;

      // Player 0 (Host): smooth target + velocity extrapolation
      const sp0 = snap.pls[0];
      const p0 = st.players[0];
      if (sp0 && p0) {
        p0.targetX = sp0[0];
        p0.targetY = sp0[1];
        p0.vx = sp0[16] || 0;
        p0.vy = sp0[17] || 0;
        p0.facingX = sp0[2];
        p0.facingY = sp0[3];
        p0.moving = !!sp0[4];
        p0.isChaser = !!sp0[5];
        p0.stamina = sp0[6];
        p0.fatigued = !!sp0[7];
        p0.skillCd = sp0[8];
        p0.boostTimer = sp0[9];
        p0.stunTimer = sp0[10];
        p0.stealthTimer = sp0[11];
        p0.revealedTimer = sp0[12];
        p0.immuneTimer = sp0[13];
        p0.shield = !!sp0[14];
        p0.escapeTime = sp0[15];
      }

      // Player 1 (Client SELF): NEVER overwrite smooth local movement unless authoritative forcePos/seq!
      const sp1 = snap.pls[1];
      const me = st.players[1];
      if (sp1 && me) {
        const hostSeq = snap.p1seq || 0;
        const drift = Math.hypot(me.x - sp1[0], me.y - sp1[1]);
        if (hostSeq > me.posSeq || drift > 3.8) {
          me.posSeq = hostSeq;
          me.x = sp1[0];
          me.y = sp1[1];
          me.targetX = sp1[0];
          me.targetY = sp1[1];
        }
        me.isChaser = !!sp1[5];
        me.skillCd = sp1[8];
        me.boostTimer = sp1[9];
        me.stunTimer = sp1[10];
        me.stealthTimer = sp1[11];
        me.revealedTimer = sp1[12];
        me.immuneTimer = sp1[13];
        me.shield = !!sp1[14];
        me.escapeTime = sp1[15];
        if (sp1[18] > 0) me.slowTimer = sp1[18];
      }

      st.items = snap.its || [];
      st.traps = snap.trs || [];
      st.smokes = snap.sms || [];
    }

    // ==================== INPUT HANDLING ====================
    readKeyboardFor(slot) {
      const k = this.keys;
      let dx = 0, dy = 0, sprint = false, skill = false;

      if (slot === 0) {
        const allowArrows = this.playType !== 'local';
        if (k.KeyA || (allowArrows && k.ArrowLeft) || this.touch[0].l) dx -= 1;
        if (k.KeyD || (allowArrows && k.ArrowRight) || this.touch[0].r) dx += 1;
        if (k.KeyW || (allowArrows && k.ArrowUp) || this.touch[0].u) dy -= 1;
        if (k.KeyS || (allowArrows && k.ArrowDown) || this.touch[0].d) dy += 1;
        sprint = !!(k.ShiftLeft || (allowArrows && k.ShiftRight) || this.touch[0].sprint);
        skill = this.skillQueued[0];
        this.skillQueued[0] = false;
      } else {
        if (k.ArrowLeft) dx -= 1;
        if (k.ArrowRight) dx += 1;
        if (k.ArrowUp) dy -= 1;
        if (k.ArrowDown) dy += 1;
        sprint = !!(k.ShiftRight || k.Enter);
        skill = this.skillQueued[1];
        this.skillQueued[1] = false;
      }

      if (dx && dy) { dx *= 0.7071; dy *= 0.7071; }
      return { dx, dy, sprint, skill };
    }

    readRitualInput() {
      const k = this.keys;
      let dx = 0, dy = 0;
      if (k.KeyA || k.ArrowLeft || this.touch[0].l) dx -= 1;
      if (k.KeyD || k.ArrowRight || this.touch[0].r) dx += 1;
      if (k.KeyW || k.ArrowUp || this.touch[0].u) dy -= 1;
      if (k.KeyS || k.ArrowDown || this.touch[0].d) dy += 1;
      if (dx && dy) { dx *= 0.7071; dy *= 0.7071; }
      // Default = Walk; Hold Shift = Sprint (drains Stamina); Sneak/Crouch removed!
      const sprint = !!(k.ShiftLeft || k.ShiftRight || this.touch[0].sprint);
      const interact = !!(k.KeyF || this.touch[0].interact);
      const out = {
        dx,
        dy,
        sprint,
        interact,
        attack: this.ritualQueue.attack,
        skill1: this.ritualQueue.skill1,
        skill2: this.ritualQueue.skill2,
        useItem: this.ritualQueue.useItem
      };
      this.ritualQueue.attack = false;
      this.ritualQueue.skill1 = false;
      this.ritualQueue.skill2 = false;
      this.ritualQueue.useItem = false;
      return out;
    }

    triggerLocalEmote(idx) {
      if (!this.inGame) return;
      const em = RN.EMOTES[idx];
      if (!em) return;
      if (this.isRitualActive()) {
        const rst = this.ritualEngine.state;
        const p = rst.players[rst.mySlot];
        if (p) {
          p.emote = em;
          p.emoteTimer = 2.4;
          RN.Audio.play('emote');
        }
        if (this.playType === 'online' && RN.Net.connected) {
          RN.Net.send({ t: 'emote', idx, sl: rst.mySlot });
        }
        return;
      }
      if (!this.state) return;
      const viewerIdx = (this.playType === 'online' && this.netRole === 'client') ? 1 : 0;
      const p = this.state.players[viewerIdx];
      if (p) {
        p.emote = em;
        p.emoteTimer = 2.4;
        RN.Audio.play('emote');
      }
      if (this.playType === 'online' && RN.Net.connected) {
        RN.Net.send({ t: 'emote', idx });
      }
    }

    // ==================== MAIN LOOP ====================
    loop(ts) {
      requestAnimationFrame((t) => this.loop(t));
      try {
        const dt = Math.min((ts - this.lastFrame) / 1000 || 0.016, 0.05);
        this.lastFrame = ts;
        this.clock += dt;

        if (!this.inGame) {
          // Animate live character portraits in lobby!
          if (this.settings.mode === 'ritual') {
            if (this.ritualPreviewCanvas) {
              RN.RitualRenderer.renderRitualPortrait(this.ritualPreviewCanvas, 'runner', this.settings.ritualAppearance, this.clock);
            }
            for (const rp of this.ritualPortraits) {
              RN.RitualRenderer.renderRitualPortrait(rp.canvas, rp.kind, rp.id, this.clock);
            }
          } else {
            for (const pc of this.portraitCanvases) {
              RN.Renderer.renderPortrait(pc.canvas, pc.charId, this.clock);
            }
          }
        } else if (this.isRitualActive()) {
          const pausedLocal = this.quitModalOpen && this.playType !== 'online';
          if (!pausedLocal) {
            const inp = this.readRitualInput();
            if (this.playType === 'online' && this.netRole === 'client') {
              this.ritualEngine.updateClient(dt, inp);
            } else {
              this.ritualEngine.updateHostOrLocal(dt, inp, this.playType === 'online' && this.netRole === 'host');
            }
          }
          this.ritualRenderer.render(this.ctx, this.ritualEngine, this.clock, pausedLocal ? 0 : dt);
          this.hudAccum += dt;
          if (this.hudAccum >= 0.12) {
            this.hudAccum = 0;
            this.updateRitualHUD();
          }
        } else if (this.state) {
          const pausedLocal = this.quitModalOpen && this.playType !== 'online';
          if (!pausedLocal) {
            if (this.playType === 'online' && this.netRole === 'client') {
              this.updateClient(dt);
            } else {
              this.updateHostOrLocal(dt);
            }
          }
          const viewerIdx = (this.playType === 'online' && this.netRole === 'client') ? 1 : 0;
          this.renderer.render(this.ctx, this.state, viewerIdx, this.clock, pausedLocal ? 0 : dt);
          this.hudAccum += dt;
          if (this.hudAccum >= 0.1) {
            this.hudAccum = 0;
            this.updateHUD();
          }
        }
      } catch (err) {
        if (!this._lastLoopErr || Date.now() - this._lastLoopErr > 2000) {
          this._lastLoopErr = Date.now();
          console.error('[RunNow loop error]', err);
        }
      }
    }

    updateClient(dt) {
      const st = this.state;
      const p0 = st.players[0]; // Host
      const me = st.players[1]; // Client (LOCAL 60FPS — ZERO INPUT LAG!)

      // Keep timers flowing smoothly between snapshots
      if (st.phase === 'countdown') {
        st.countdownTimer = Math.max(0, st.countdownTimer - dt);
        if (st.countdownTimer <= 0) st.phase = 'play';
      } else if (st.phase === 'play') {
        st.time = Math.max(0, st.time - dt);
        st.shiftTimer = Math.max(0, st.shiftTimer - dt);
      }

      // 1. Simulate Client's own character locally at full 60fps!
      let wantSkill = false;
      if (me && st.phase === 'play') {
        if (me.skillCd > 0) me.skillCd = Math.max(0, me.skillCd - dt);
        if (me.boostTimer > 0) me.boostTimer = Math.max(0, me.boostTimer - dt);
        if (me.stunTimer > 0) me.stunTimer = Math.max(0, me.stunTimer - dt);
        if (me.slowTimer > 0) me.slowTimer = Math.max(0, me.slowTimer - dt);
        if (me.stealthTimer > 0) me.stealthTimer = Math.max(0, me.stealthTimer - dt);
        if (me.padCd > 0) me.padCd = Math.max(0, me.padCd - dt);

        const inp = this.readKeyboardFor(0);
        const oldX = me.x, oldY = me.y;

        if (me.dashTimer > 0) {
          me.dashTimer -= dt;
          this.moveWithSlide(me, me.dashVx * dt, me.dashVy * dt);
          me.moving = true;
          me.animTime += dt * 1.5;
          me.trail.push({ x: me.x, y: me.y });
          if (me.trail.length > 6) me.trail.shift();
        } else if (me.stunTimer > 0) {
          me.moving = false;
          me.animTime += dt;
        } else {
          if (inp.skill && st.skillsEnabled && me.skillCd <= 0) {
            wantSkill = true;
            // Instant local feel for movement skills (Host still executes authoritative skill!)
            if (me.charId === 'bong') {
              const dx = inp.dx || me.facingX || 1, dy = inp.dy || me.facingY || 0;
              const l = Math.hypot(dx, dy) || 1;
              me.dashVx = (dx / l) * 11.4;
              me.dashVy = (dy / l) * 11.4;
              me.dashTimer = 0.22;
            } else if (me.charId === 'ti') {
              me.boostTimer = Math.max(me.boostTimer, 1.65);
              me.stamina = Math.min(CFG.STAMINA_MAX, me.stamina + 35);
              me.fatigued = false;
            }
          }

          const moving = Math.hypot(inp.dx, inp.dy) > 0.05;
          me.moving = moving;
          if (moving) { me.facingX = inp.dx; me.facingY = inp.dy; }

          const canSprint = inp.sprint && moving && !me.fatigued && me.stamina > 1;
          const regenMult = (st.event && st.event.id === 'rain') ? 1.55 : 1.0;
          if (canSprint) {
            me.stamina = Math.max(0, me.stamina - CFG.STAMINA_DRAIN * dt);
            if (me.stamina <= 0.5) me.fatigued = true;
          } else {
            me.stamina = Math.min(CFG.STAMINA_MAX, me.stamina + CFG.STAMINA_REGEN * regenMult * dt);
            if (me.fatigued && me.stamina >= CFG.STAMINA_FATIGUE_THRESHOLD) me.fatigued = false;
          }

          const tx = RN.clamp(Math.floor(me.x), 0, CFG.COLS - 1);
          const ty = RN.clamp(Math.floor(me.y), 0, CFG.ROWS - 1);
          const tile = st.map.grid[ty] ? st.map.grid[ty][tx] : T.FLOOR;

          if (tile === T.BUSH && moving) this.mapRenderer.triggerRustle(tx, ty);

          let speed = me.isChaser ? CFG.BASE_CHASER_SPEED : CFG.BASE_RUNNER_SPEED;
          if (canSprint) speed *= CFG.SPRINT_MULT;
          if (me.boostTimer > 0) speed *= 1.42;
          if (me.stealthTimer > 0) speed *= 1.14;
          if (me.slowTimer > 0) speed *= 0.62;
          if (st.event && st.event.id === 'speed') speed *= 1.16;
          if (tile === T.MUD && me.boostTimer <= 0 && !canSprint) {
            speed *= 0.72;
            if (moving && Math.random() < 0.22) {
              this.spawnParticle(me.x, me.y + 0.2, (Math.random() - 0.5) * 1.6, -1.2, '#6d4c41', 3, 0.35);
            }
          }

          if (moving) {
            this.moveWithSlide(me, inp.dx * speed * dt, inp.dy * speed * dt);
            me.animTime += dt * (canSprint || me.boostTimer > 0 ? 1.35 : 1.0);
            if ((canSprint || me.boostTimer > 0) && Math.random() < 0.32) {
              this.spawnParticle(me.x, me.y + 0.22, -inp.dx * 0.8, -inp.dy * 0.8, me.boostTimer > 0 ? '#ffb300' : '#f5ebd6', 3.2, 0.3);
            }
          }

          // Instant local jump pad boost!
          if (tile === T.PAD && me.padCd <= 0) {
            me.padCd = 1.6;
            const dl = Math.hypot(me.facingX, me.facingY) || 1;
            me.dashVx = (me.facingX / dl) * 11.2;
            me.dashVy = (me.facingY / dl) * 11.2;
            me.dashTimer = 0.23;
            RN.Audio.play('bounce');
            st.rings.push({ x: me.x, y: me.y, r0: 0.2, r1: 1.4, color: '#ffca28', life: 0.35, maxLife: 0.35 });
            this.addCallout(me.x, me.y - 0.4, '🚀 BOING!', '#ffd54f');
          }

          if (me.boostTimer > 0 || canSprint) {
            if (Math.random() < 0.4) {
              me.trail.push({ x: me.x, y: me.y });
              if (me.trail.length > 5) me.trail.shift();
            }
          } else if (me.trail.length) {
            me.trail.shift();
          }
        }

        me.vx = dt > 0.001 ? (me.x - oldX) / dt : 0;
        me.vy = dt > 0.001 ? (me.y - oldY) / dt : 0;

        // Send compact cpos to Host at ~14Hz while moving (22Hz on dedicated WS/P2P), 2.5Hz idle, or IMMEDIATELY on direction change / skill!
        this.inputAccum += dt;
        const dirSig = `${Math.round(inp.dx * 4)},${Math.round(inp.dy * 4)},${me.moving ? 1 : 0}`;
        const fastNet = RN.Net.p2pReady || RN.Net.isFastServer;
        const sendRate = fastNet ? (me.moving ? 0.045 : 0.25) : (me.moving ? 0.072 : 0.35);
        if (wantSkill || dirSig !== this.lastSentDirSig || this.inputAccum >= sendRate) {
          this.lastSentDirSig = dirSig;
          this.inputAccum = 0;
          RN.Net.send({
            t: 'cpos',
            x: +me.x.toFixed(3),
            y: +me.y.toFixed(3),
            vx: +me.vx.toFixed(2),
            vy: +me.vy.toFixed(2),
            fx: +me.facingX.toFixed(2),
            fy: +me.facingY.toFixed(2),
            mv: me.moving ? 1 : 0,
            st: Math.round(me.stamina),
            fg: me.fatigued ? 1 : 0,
            sk: wantSkill ? 1 : 0,
            seq: me.posSeq
          });
        }

        // Client-side Lag-Compensated Tag Claim! Fixes "cannot touch Host" at any ping!
        if (this.tagClaimCd > 0) this.tagClaimCd -= dt;
        if (me.isChaser && p0 && p0.immuneTimer <= 0 && this.tagClaimCd <= 0) {
          if (Math.hypot(me.x - p0.x, me.y - p0.y) < CFG.TAG_RADIUS + 0.16) {
            this.tagClaimCd = 0.22;
            RN.Net.send({ t: 'tagClaim', x: +me.x.toFixed(3), y: +me.y.toFixed(3) });
          }
        }
      }

      // 2. Smoothly extrapolate + interpolate Host (p0) so Host moves with zero stutter!
      if (p0) {
        if (p0.moving && (p0.vx || p0.vy)) {
          const ex = p0.targetX + p0.vx * dt * 0.65;
          const ey = p0.targetY + p0.vy * dt * 0.65;
          const gx = RN.clamp(Math.floor(ex), 0, CFG.COLS - 1);
          const gy = RN.clamp(Math.floor(ey), 0, CFG.ROWS - 1);
          if (st.map.grid[gy] && st.map.grid[gy][gx] !== T.WALL) {
            p0.targetX = ex;
            p0.targetY = ey;
          }
        }
        p0.x = RN.lerp(p0.x, p0.targetX, Math.min(1, dt * 15));
        p0.y = RN.lerp(p0.y, p0.targetY, Math.min(1, dt * 15));
        if (p0.moving) {
          p0.animTime += dt;
          const tx = RN.clamp(Math.floor(p0.x), 0, CFG.COLS - 1);
          const ty = RN.clamp(Math.floor(p0.y), 0, CFG.ROWS - 1);
          if (st.map.grid[ty] && st.map.grid[ty][tx] === T.BUSH) {
            this.mapRenderer.triggerRustle(tx, ty);
          }
        }
        if (p0.boostTimer > 0 && Math.random() < 0.4) {
          p0.trail.push({ x: p0.x, y: p0.y });
          if (p0.trail.length > 5) p0.trail.shift();
        } else if (p0.trail.length) {
          p0.trail.shift();
        }
      }

      for (const p of st.players) {
        if (p.emoteTimer > 0) p.emoteTimer -= dt;
      }
      this.tickVisualEffects(dt, 1);
    }

    updateHostOrLocal(dt) {
      const st = this.state;

      if (st.hitStop > 0) {
        st.hitStop -= dt;
        this.tickVisualEffects(dt * 0.25, 0);
        return;
      }

      if (st.phase === 'countdown') {
        st.countdownTimer -= dt;
        const ci = Math.ceil(st.countdownTimer);
        if (ci < st.lastCountdownInt && ci > 0) {
          st.lastCountdownInt = ci;
          this.playSfxAndSync('countdown');
        }
        if (st.countdownTimer <= 0) {
          st.phase = 'play';
          this.snapAccum = 1; // Broadcast start of play immediately!
          this.playSfxAndSync('shift');
        }
        this.tickVisualEffects(dt, 0);
        this.maybeBroadcastSnapshot(dt);
        return;
      }

      if (st.phase !== 'play') {
        this.tickVisualEffects(dt, 0);
        return;
      }

      // Main Round Timers
      st.time -= dt;
      st.shiftTimer -= dt;
      st.itemTimer -= dt;

      // Pre-generate incoming map right as preview starts (tiny 40-byte seed sync!)
      if (st.shiftTimer <= CFG.PREVIEW_LEAD_TIME && !st.nextMap) {
        const nextBiome = (st.map.biomeIdx + 1 + Math.floor(Math.random() * (RN.Maps.BIOMES.length - 1))) % RN.Maps.BIOMES.length;
        const nextSeed = (Math.random() * 1e9) | 0;
        const keep = st.players.map(p => [Math.floor(p.x), Math.floor(p.y)]);
        st.nextMap = RN.Maps.generateMapData(nextBiome, nextSeed, keep);
        st.nextMap._keep = keep;
        if (this.playType === 'online' && this.netRole === 'host') {
          RN.Net.send({
            t: 'nextMap',
            map: { b: st.nextMap.biomeIdx, s: st.nextMap.seed, k: keep }
          });
        }
      }
      if (st.shiftTimer <= CFG.PREVIEW_LEAD_TIME) {
        const wi = Math.ceil(st.shiftTimer);
        if (wi < st.lastShiftWarnInt && wi > 0) {
          st.lastShiftWarnInt = wi;
          st.shake = Math.max(st.shake, 2.2);
          this.playSfxAndSync('countdown');
        }
      }
      if (st.shiftTimer <= 0) {
        this.performMapShift();
      }

      // Spawn Power-ups periodically
      if (st.itemTimer <= 0) {
        st.itemTimer = CFG.ITEM_SPAWN_INTERVAL;
        if (st.items.length < CFG.MAX_ITEMS) this.spawnRandomItem();
      }

      // Decay traps & smoke clouds
      for (let i = st.traps.length - 1; i >= 0; i--) {
        st.traps[i].life -= dt;
        st.traps[i].arm -= dt;
        if (st.traps[i].life <= 0) st.traps.splice(i, 1);
      }
      for (let i = st.smokes.length - 1; i >= 0; i--) {
        st.smokes[i].life -= dt;
        if (st.smokes[i].life <= 0) st.smokes.splice(i, 1);
      }

      // Update each player
      for (const p of st.players) {
        this.updatePlayer(p, dt);
      }

      // Record Host position history for lag-compensated tag checks!
      if (this.playType === 'online' && this.netRole === 'host' && st.players[0]) {
        this.p0HistAccum += dt;
        if (this.p0HistAccum >= 0.045) {
          this.p0HistAccum = 0;
          const now = performance.now();
          this.p0History.push({ t: now, x: st.players[0].x, y: st.players[0].y });
          while (this.p0History.length > 26) this.p0History.shift();
        }
      }

      // Check Tag Collisions & Near-Misses
      this.checkTagsAndNearMisses(dt);

      // Check Time Over
      if (st.time <= 0 && st.phase === 'play') {
        if (st.mode === 'classic') {
          const runnerIdx = st.players.findIndex(p => !p.isChaser);
          this.finishRound(runnerIdx >= 0 ? runnerIdx : 0, 'Hết giờ! Người chạy trốn thành công!');
        } else if (st.mode === 'survival') {
          this.finishRound(0, 'Sống sót ngoạn mục trước bầy Bot trong 60 giây!');
        } else if (st.mode === 'tagswap') {
          // In Tag-Swap, whoever is NOT chaser at buzzer wins! (Tiebreaker: higher escapeTime)
          const p0 = st.players[0], p1 = st.players[1];
          const winner = !p0.isChaser ? 0 : 1;
          this.finishRound(winner, `Hết giờ Chuyền Lửa! ${st.players[winner].name} thoát kiếp đuổi phút chót!`);
        }
      }

      this.tickVisualEffects(dt, 0);
      this.maybeBroadcastSnapshot(dt);
    }

    updatePlayer(p, dt) {
      const st = this.state;
      // Cooldowns & status timers
      if (p.skillCd > 0) p.skillCd = Math.max(0, p.skillCd - dt);
      if (p.boostTimer > 0) p.boostTimer = Math.max(0, p.boostTimer - dt);
      if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);
      if (p.slowTimer > 0) p.slowTimer = Math.max(0, p.slowTimer - dt);
      if (p.stealthTimer > 0) p.stealthTimer = Math.max(0, p.stealthTimer - dt);
      if (p.revealedTimer > 0) p.revealedTimer = Math.max(0, p.revealedTimer - dt);
      if (p.immuneTimer > 0) p.immuneTimer = Math.max(0, p.immuneTimer - dt);
      if (p.padCd > 0) p.padCd = Math.max(0, p.padCd - dt);
      if (p.nearMissCd > 0) p.nearMissCd = Math.max(0, p.nearMissCd - dt);
      if (p.emoteTimer > 0) p.emoteTimer = Math.max(0, p.emoteTimer - dt);

      if (st.mode === 'tagswap' && !p.isChaser) {
        p.escapeTime += dt;
      }

      // Online Host receiving Client's smooth local movement (cpos)!
      if (this.playType === 'online' && this.netRole === 'host' && p.index === 1) {
        if (p.dashTimer > 0) {
          p.dashTimer -= dt;
          this.moveWithSlide(p, p.dashVx * dt, p.dashVy * dt);
          p.trail.push({ x: p.x, y: p.y });
          if (p.trail.length > 6) p.trail.shift();
          p.moving = true;
          p.animTime += dt * 1.5;
        } else if (p.stunTimer > 0) {
          p.moving = false;
          p.animTime += dt;
        } else {
          if (this.remoteSkillReq) {
            this.remoteSkillReq = false;
            if (st.skillsEnabled && p.skillCd <= 0) {
              this.activateSkill(p, { dx: p.facingX, dy: p.facingY });
            }
          }
          if (this.remoteState.hasData) {
            const rs = this.remoteState;
            const targetX = RN.clamp(rs.x, 1.35, CFG.COLS - 1.35);
            const targetY = RN.clamp(rs.y, 1.35, CFG.ROWS - 1.35);
            const gx = Math.floor(targetX), gy = Math.floor(targetY);
            if (st.map.grid[gy] && st.map.grid[gy][gx] !== T.WALL) {
              const stepX = (targetX - p.x) * Math.min(1, dt * 22);
              const stepY = (targetY - p.y) * Math.min(1, dt * 22);
              this.moveWithSlide(p, stepX, stepY);
            }
            p.vx = rs.vx;
            p.vy = rs.vy;
            p.facingX = rs.fx;
            p.facingY = rs.fy;
            p.moving = rs.mv;
            p.stamina = rs.st;
            p.fatigued = rs.fg;
            if (p.moving) {
              p.animTime += dt;
              const tx = RN.clamp(Math.floor(p.x), 0, CFG.COLS - 1);
              const ty = RN.clamp(Math.floor(p.y), 0, CFG.ROWS - 1);
              if (st.map.grid[ty] && st.map.grid[ty][tx] === T.BUSH) this.mapRenderer.triggerRustle(tx, ty);
            }
          }
        }
        // Still run authoritative Banana Trap & Item Pickup checks for Client!
        for (let i = st.traps.length - 1; i >= 0; i--) {
          const tr = st.traps[i];
          if (tr.arm > 0 && tr.owner === p.index) continue;
          if (Math.hypot(p.x - tr.x, p.y - tr.y) < 0.56) {
            st.traps.splice(i, 1);
            p.stunTimer = 1.25;
            this.syncForceClientPos(p);
            this.playSfxAndSync('slip');
            this.emitBurst(p.x, p.y, '#ffee58', 14);
            this.emitCallout(p.x, p.y - 0.5, '🍌 TRƯỢT CHÂN!', '#ffee58');
            break;
          }
        }
        for (let i = st.items.length - 1; i >= 0; i--) {
          const it = st.items[i];
          if (Math.hypot(p.x - (it.x + 0.5), p.y - (it.y + 0.5)) < 0.62) {
            st.items.splice(i, 1);
            st.itemsPicked++;
            this.applyItem(p, it.type);
            break;
          }
        }
        return;
      }

      // Gather control input (Local Player / Bot)
      let inp = { dx: 0, dy: 0, sprint: false, skill: false, speedFactor: 1 };
      if (p.isBot) {
        const ai = RN.AI.computeBotInput(p, st, this.settings.difficulty, dt);
        inp = { dx: ai.dx, dy: ai.dy, sprint: ai.sprint, skill: ai.useSkill, speedFactor: ai.speedFactor };
      } else {
        const kb = this.readKeyboardFor(p.index);
        inp.dx = kb.dx; inp.dy = kb.dy; inp.sprint = kb.sprint; inp.skill = kb.skill;
      }

      const oldX = p.x, oldY = p.y;

      // Handle Active Dash / Knockback impulse
      if (p.dashTimer > 0) {
        p.dashTimer -= dt;
        this.moveWithSlide(p, p.dashVx * dt, p.dashVy * dt);
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 6) p.trail.shift();
        p.moving = true;
        p.animTime += dt * 1.5;
        return;
      }

      // Stunned (slipped on banana)
      if (p.stunTimer > 0) {
        p.moving = false;
        p.animTime += dt;
        return;
      }

      // Activate Character Skill
      if (inp.skill && st.skillsEnabled && p.skillCd <= 0) {
        this.activateSkill(p, inp);
      }

      // Movement & Stamina
      const moving = Math.hypot(inp.dx, inp.dy) > 0.05;
      p.moving = moving;
      if (moving) {
        p.facingX = inp.dx;
        p.facingY = inp.dy;
      }

      const canSprint = inp.sprint && moving && !p.fatigued && p.stamina > 1;
      const regenMult = (st.event && st.event.id === 'rain') ? 1.55 : 1.0;
      if (canSprint) {
        p.stamina = Math.max(0, p.stamina - CFG.STAMINA_DRAIN * dt);
        if (p.stamina <= 0.5) {
          p.fatigued = true;
          this.emitCallout(p.x, p.y - 0.5, '💦 Hết hơi!', '#4fc3f7');
        }
      } else {
        p.stamina = Math.min(CFG.STAMINA_MAX, p.stamina + CFG.STAMINA_REGEN * regenMult * dt);
        if (p.fatigued && p.stamina >= CFG.STAMINA_FATIGUE_THRESHOLD) p.fatigued = false;
      }

      // Tile effects underfoot
      const tx = RN.clamp(Math.floor(p.x), 0, CFG.COLS - 1);
      const ty = RN.clamp(Math.floor(p.y), 0, CFG.ROWS - 1);
      const tile = st.map.grid[ty][tx];

      if (tile === T.BUSH && moving) {
        this.mapRenderer.triggerRustle(tx, ty);
      }

      let speed = (p.isChaser ? CFG.BASE_CHASER_SPEED : CFG.BASE_RUNNER_SPEED) * inp.speedFactor;
      if (canSprint) speed *= CFG.SPRINT_MULT;
      if (p.boostTimer > 0) speed *= 1.42;
      if (p.stealthTimer > 0) speed *= 1.14;
      if (p.slowTimer > 0) speed *= 0.62;
      if (st.event && st.event.id === 'speed') speed *= 1.16;
      if (tile === T.MUD && p.boostTimer <= 0 && !canSprint) {
        speed *= 0.72;
        if (moving && Math.random() < 0.22) {
          this.spawnParticle(p.x, p.y + 0.2, (Math.random() - 0.5) * 1.6, -1.2, '#6d4c41', 3, 0.35);
        }
      }

      if (moving) {
        this.moveWithSlide(p, inp.dx * speed * dt, inp.dy * speed * dt);
        p.animTime += dt * (canSprint || p.boostTimer > 0 ? 1.35 : 1.0);
        if ((canSprint || p.boostTimer > 0) && Math.random() < 0.35) {
          this.spawnParticle(p.x, p.y + 0.22, -inp.dx * 0.8 + (Math.random() - 0.5) * 0.6, -inp.dy * 0.8, p.boostTimer > 0 ? '#ffb300' : '#f5ebd6', 3.2, 0.32);
        }
      }
      p.vx = dt > 0.001 ? (p.x - oldX) / dt : 0;
      p.vy = dt > 0.001 ? (p.y - oldY) / dt : 0;

      // Afterimage trail when boosted
      if (p.boostTimer > 0 || canSprint) {
        if (Math.random() < 0.45) {
          p.trail.push({ x: p.x, y: p.y });
          if (p.trail.length > 5) p.trail.shift();
        }
      } else if (p.trail.length) {
        p.trail.shift();
      }

      // Jump Pad trigger!
      if (tile === T.PAD && p.padCd <= 0) {
        p.padCd = 1.6;
        const dirLen = Math.hypot(p.facingX, p.facingY) || 1;
        p.dashVx = (p.facingX / dirLen) * 11.2;
        p.dashVy = (p.facingY / dirLen) * 11.2;
        p.dashTimer = 0.23;
        this.playSfxAndSync('bounce');
        this.emitRing(p.x, p.y, 0.2, 1.4, '#ffca28', 0.35);
        this.emitCallout(p.x, p.y - 0.4, '🚀 BOING!', '#ffd54f');
      }

      // Banana Trap collision!
      for (let i = st.traps.length - 1; i >= 0; i--) {
        const tr = st.traps[i];
        if (tr.arm > 0 && tr.owner === p.index) continue;
        if (Math.hypot(p.x - tr.x, p.y - tr.y) < 0.56) {
          st.traps.splice(i, 1);
          p.stunTimer = 1.25;
          this.playSfxAndSync('slip');
          this.emitBurst(p.x, p.y, '#ffee58', 14);
          this.emitCallout(p.x, p.y - 0.5, '🍌 TRƯỢT CHÂN!', '#ffee58');
          break;
        }
      }

      // Power-up Item pickup!
      for (let i = st.items.length - 1; i >= 0; i--) {
        const it = st.items[i];
        if (Math.hypot(p.x - (it.x + 0.5), p.y - (it.y + 0.5)) < 0.62) {
          st.items.splice(i, 1);
          st.itemsPicked++;
          this.applyItem(p, it.type);
          break;
        }
      }
    }

    moveWithSlide(p, stepX, stepY) {
      const grid = this.state.map.grid;
      const r = CFG.PLAYER_RADIUS;
      const isFree = (cx, cy) => {
        const x = Math.floor(cx), y = Math.floor(cy);
        return x >= 0 && y >= 0 && x < CFG.COLS && y < CFG.ROWS && grid[y][x] !== T.WALL;
      };
      const blocked = (nx, ny) => (
        !isFree(nx - r, ny - r) ||
        !isFree(nx + r, ny - r) ||
        !isFree(nx - r, ny + r) ||
        !isFree(nx + r, ny + r)
      );

      let moved = false;
      if (stepX) {
        if (!blocked(p.x + stepX, p.y)) { p.x += stepX; moved = true; }
      }
      if (stepY) {
        if (!blocked(p.x, p.y + stepY)) { p.y += stepY; moved = true; }
      }

      // Automatic corner assist for silky-smooth juking!
      if (!moved) {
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

      p.x = RN.clamp(p.x, 1.35, CFG.COLS - 1.35);
      p.y = RN.clamp(p.y, 1.35, CFG.ROWS - 1.35);
    }

    activateSkill(p, inp) {
      const def = RN.CHAR_BY_ID[p.charId] || RN.CHARS[0];
      const st = this.state;
      p.skillCd = def.cooldown;

      switch (def.id) {
        case 'ti': {
          p.boostTimer = Math.max(p.boostTimer, 1.65);
          p.stamina = Math.min(CFG.STAMINA_MAX, p.stamina + 35);
          p.fatigued = false;
          this.playSfxAndSync('dash');
          this.emitBurst(p.x, p.y, '#ffca28', 14);
          this.emitCallout(p.x, p.y - 0.5, '⚡ NƯỚC RÚT!', '#ffca28');
          break;
        }
        case 'bong': {
          const dx = inp.dx || p.facingX || 1;
          const dy = inp.dy || p.facingY || 0;
          const l = Math.hypot(dx, dy) || 1;
          p.dashVx = (dx / l) * 11.4;
          p.dashVy = (dy / l) * 11.4;
          p.dashTimer = 0.22;
          this.playSfxAndSync('dash');
          this.emitBurst(p.x, p.y, '#f06292', 14);
          this.emitCallout(p.x, p.y - 0.5, '💨 NHẢY LÒ CÒ!', '#f48fb1');
          break;
        }
        case 'teo': {
          const bx = RN.clamp(p.x - p.facingX * 0.55, 1.4, CFG.COLS - 1.4);
          const by = RN.clamp(p.y - p.facingY * 0.55, 1.4, CFG.ROWS - 1.4);
          st.traps.push({ x: bx, y: by, owner: p.index, arm: 0.45, life: 13 });
          this.playSfxAndSync('pickup');
          this.emitCallout(p.x, p.y - 0.5, '🍌 CẨN THẬN NHÉ!', '#ffee58');
          break;
        }
        case 'meo': {
          p.stealthTimer = 2.5;
          this.playSfxAndSync('stealth');
          this.emitBurst(p.x, p.y, '#ffccbc', 16);
          this.emitCallout(p.x, p.y - 0.5, '🐾 TÀNG HÌNH!', '#ffab91');
          break;
        }
        case 'ut': {
          this.playSfxAndSync('shockwave');
          this.emitRing(p.x, p.y, 0.3, 3.1, '#4fc3f7', 0.42);
          this.emitCallout(p.x, p.y - 0.5, '🌀 XUNG ĐẨY!', '#80deea');
          this.emitShake(6);
          for (const o of st.players) {
            if (o === p) continue;
            const d = Math.hypot(o.x - p.x, o.y - p.y);
            if (d < 3.1) {
              const ux = (o.x - p.x) / (d || 1), uy = (o.y - p.y) / (d || 1);
              o.dashVx = ux * 10.5;
              o.dashVy = uy * 10.5;
              o.dashTimer = 0.24;
              o.slowTimer = Math.max(o.slowTimer, 0.9);
              this.syncForceClientPos(o);
            }
          }
          break;
        }
        case 'vang': {
          this.playSfxAndSync('bark');
          this.emitRing(p.x, p.y, 0.4, 7.2, '#ffd54f', 0.55);
          this.emitCallout(p.x, p.y - 0.5, '🔊 GÂU GÂU!', '#ffd54f');
          for (const o of st.players) {
            if (o === p) continue;
            o.revealedTimer = 3.8;
            if (Math.hypot(o.x - p.x, o.y - p.y) < 5.8) {
              o.slowTimer = Math.max(o.slowTimer, 1.8);
              this.emitCallout(o.x, o.y - 0.5, '😱 GIẬT MÌNH!', '#ff8a80');
            }
          }
          break;
        }
      }
    }

    applyItem(p, type) {
      const st = this.state;
      switch (type) {
        case 'dep':
          p.boostTimer = 3.5;
          p.stamina = CFG.STAMINA_MAX;
          p.fatigued = false;
          this.playSfxAndSync('pickup');
          this.emitBurst(p.x, p.y, '#ffca28', 16);
          this.emitCallout(p.x, p.y - 0.5, '⚡ TĂNG TỐC + ĐẦY PIN!', '#ffca28');
          break;
        case 'chuoi':
          st.traps.push({
            x: RN.clamp(p.x - p.facingX * 0.5, 1.4, CFG.COLS - 1.4),
            y: RN.clamp(p.y - p.facingY * 0.5, 1.4, CFG.ROWS - 1.4),
            owner: p.index,
            arm: 0.45,
            life: 14
          });
          this.playSfxAndSync('pickup');
          this.emitCallout(p.x, p.y - 0.5, '⚠️ ĐẶT BẪY CHOÁNG!', '#ffee58');
          break;
        case 'khoi':
          st.smokes.push({ x: p.x, y: p.y, life: 4.2 });
          this.playSfxAndSync('smoke');
          this.emitCallout(p.x, p.y - 0.5, '🌫️ TẠO KHÓI MÙ!', '#eceff1');
          break;
        case 'khien':
          if (!p.isChaser) {
            p.shield = true;
            this.playSfxAndSync('shield');
            this.emitBurst(p.x, p.y, '#69f0ae', 16);
            this.emitCallout(p.x, p.y - 0.5, '🛡️ KHIÊN CHẶN BẮT!', '#69f0ae');
          } else {
            p.boostTimer = 2.8;
            p.stamina = CFG.STAMINA_MAX;
            this.playSfxAndSync('shield');
            this.emitBurst(p.x, p.y, '#ff5252', 16);
            this.emitCallout(p.x, p.y - 0.5, '🔥 TĂNG TỐC CUỒNG NỘ!', '#ff5252');
          }
          break;
        case 'tra':
          p.stamina = CFG.STAMINA_MAX;
          p.fatigued = false;
          p.skillCd *= 0.35;
          this.playSfxAndSync('pickup');
          this.emitBurst(p.x, p.y, '#26c6da', 16);
          this.emitCallout(p.x, p.y - 0.5, '🔋 HỒI THỂ LỰC + CHIÊU!', '#4dd0e1');
          break;
        case 'cong': {
          const open = [];
          for (let y = 1; y < CFG.ROWS - 1; y++) {
            for (let x = 1; x < CFG.COLS - 1; x++) {
              if (st.map.grid[y][x] !== T.WALL) open.push([x + 0.5, y + 0.5]);
            }
          }
          const enemies = st.players.filter(o => o !== p);
          let best = open[Math.floor(Math.random() * open.length)] || [p.x, p.y];
          let bestScore = -1e9;
          for (let k = 0; k < 24 && open.length; k++) {
            const cand = open[Math.floor(Math.random() * open.length)];
            const minD = enemies.reduce((m, e) => Math.min(m, Math.hypot(cand[0] - e.x, cand[1] - e.y)), 99);
            const score = p.isChaser ? -Math.abs(minD - 5.2) : minD;
            if (score > bestScore) { bestScore = score; best = cand; }
          }
          this.emitBurst(p.x, p.y, '#ce93d8', 18);
          p.x = best[0]; p.y = best[1];
          this.syncForceClientPos(p);
          this.playSfxAndSync('teleport');
          this.emitBurst(p.x, p.y, '#ab47bc', 22);
          this.emitRing(p.x, p.y, 0.2, 1.8, '#ce93d8', 0.4);
          this.emitCallout(p.x, p.y - 0.5, '🌀 DỊCH CHUYỂN!', '#e1bee7');
          break;
        }
      }
    }

    checkTagsAndNearMisses() {
      const st = this.state;
      const chasers = st.players.filter(p => p.isChaser);
      const runners = st.players.filter(p => !p.isChaser);

      for (const r of runners) {
        let closestDist = 99;
        let closestChaser = null;
        for (const c of chasers) {
          const d = Math.hypot(r.x - c.x, r.y - c.y);
          if (d < closestDist) { closestDist = d; closestChaser = c; }
        }

        // Near-miss adrenaline bonus!
        if (closestDist < CFG.NEAR_MISS_DIST && r.immuneTimer <= 0 && r.nearMissCd <= 0) {
          r.nearMissArmed = true;
        } else if (r.nearMissArmed && closestDist > 2.35) {
          r.nearMissArmed = false;
          r.nearMissCd = 4.5;
          r.stamina = Math.min(CFG.STAMINA_MAX, r.stamina + 25);
          r.fatigued = false;
          st.nearMissCount++;
          this.playSfxAndSync('nearmiss');
          this.emitBurst(r.x, r.y, '#69f0ae', 12);
          this.emitCallout(r.x, r.y - 0.55, '✨ LÁCH ĐỈNH! +25 PIN', '#69f0ae');
        }

        // Tag Contact!
        const tagRad = this.playType === 'online' ? CFG.TAG_RADIUS + 0.12 : CFG.TAG_RADIUS;
        if (closestChaser && closestDist < tagRad && r.immuneTimer <= 0) {
          const ended = this.resolveTag(closestChaser, r, closestDist);
          if (ended) return;
        }
      }
    }

    resolveTag(closestChaser, r, closestDist) {
      const st = this.state;
      // Shield saves the runner!
      if (r.shield) {
        r.shield = false;
        r.immuneTimer = 1.0;
        const ux = (closestChaser.x - r.x) / (closestDist || 1);
        const uy = (closestChaser.y - r.y) / (closestDist || 1);
        closestChaser.dashVx = ux * 10.5;
        closestChaser.dashVy = uy * 10.5;
        closestChaser.dashTimer = 0.25;
        closestChaser.stunTimer = 0.55;
        this.syncForceClientPos(closestChaser);
        this.playSfxAndSync('shieldBreak');
        this.emitRing(r.x, r.y, 0.3, 2.4, '#69f0ae', 0.4);
        this.emitBurst(r.x, r.y, '#69f0ae', 20);
        this.emitCallout(r.x, r.y - 0.55, '🛡️ KHIÊN ĐỠ CỰC GẮT!', '#69f0ae');
        this.emitShake(8);
        return false;
      }

      if (st.mode === 'tagswap') {
        closestChaser.isChaser = false;
        closestChaser.immuneTimer = CFG.TAG_SWAP_IMMUNITY;
        r.isChaser = true;
        const ux = (closestChaser.x - r.x) / (closestDist || 1);
        const uy = (closestChaser.y - r.y) / (closestDist || 1);
        closestChaser.dashVx = ux * 9.5;
        closestChaser.dashVy = uy * 9.5;
        closestChaser.dashTimer = 0.2;
        this.syncForceClientPos(closestChaser);
        st.hitStop = 0.14;
        this.playSfxAndSync('tag');
        this.emitRing(r.x, r.y, 0.2, 2.6, '#ff5252', 0.45);
        this.emitBurst(r.x, r.y, '#ffca28', 24);
        this.emitCallout(r.x, r.y - 0.6, '🔥 ĐỔI VAI! CHẠY MAU!', '#ff5252');
        this.emitShake(10);
        return false;
      }

      // Classic / Survival Tag -> Round Ends!
      st.hitStop = 0.22;
      this.playSfxAndSync('tag');
      this.emitRing(r.x, r.y, 0.2, 3.0, '#ff1744', 0.5);
      this.emitBurst(r.x, r.y, '#ffca28', 32);
      this.emitCallout(r.x, r.y - 0.6, '💥 BẮT ĐƯỢC RỒI!', '#ffeb3b');
      this.emitShake(12);
      const winnerIdx = st.mode === 'survival' ? 1 : closestChaser.index;
      const msg = st.mode === 'survival'
        ? `${closestChaser.name} đã tóm gọn bạn sau ${(CFG.ROUND_TIME_SURVIVAL - st.time).toFixed(1)}s!`
        : `${closestChaser.name} tóm gọn ${r.name} chỉ sau ${(CFG.ROUND_TIME_CLASSIC - st.time).toFixed(1)}s!`;
      this.finishRound(winnerIdx, msg);
      return true;
    }

    performMapShift() {
      const st = this.state;
      const keep = st.players.map(p => [Math.floor(p.x), Math.floor(p.y)]);
      let usedCachedNext = false;
      const carved = [];

      if (st.nextMap) {
        let needsCarve = false;
        for (const p of st.players) {
          const cx = RN.clamp(Math.floor(p.x), 1, CFG.COLS - 2);
          const cy = RN.clamp(Math.floor(p.y), 1, CFG.ROWS - 2);
          if (st.nextMap.grid[cy][cx] === T.WALL) {
            st.nextMap.grid[cy][cx] = T.FLOOR;
            carved.push([cx, cy]);
            needsCarve = true;
          }
        }
        let regenerated = false;
        if (needsCarve) {
          const p0 = st.players[0];
          const p0x = RN.clamp(Math.floor(p0.x), 1, CFG.COLS - 2);
          const p0y = RN.clamp(Math.floor(p0.y), 1, CFG.ROWS - 2);
          const r = RN.Maps.bfs(st.nextMap.grid, p0x, p0y);
          const allReach = r.cells.length >= 120 && st.players.every(op => {
            const ox = RN.clamp(Math.floor(op.x), 1, CFG.COLS - 2);
            const oy = RN.clamp(Math.floor(op.y), 1, CFG.ROWS - 2);
            return r.dist[oy][ox] < 999;
          });
          if (!allReach) {
            const newSeed = (Math.random() * 1e9) | 0;
            st.nextMap = RN.Maps.generateMapData(st.nextMap.biomeIdx, newSeed, keep);
            st.nextMap._keep = keep;
            regenerated = true;
          }
        }
        st.map = st.nextMap;
        usedCachedNext = !regenerated;
      } else {
        const nextBiome = (st.map.biomeIdx + 1) % RN.Maps.BIOMES.length;
        const newSeed = (Math.random() * 1e9) | 0;
        st.map = RN.Maps.generateMapData(nextBiome, newSeed, keep);
        st.map._keep = keep;
      }
      st.nextMap = null;
      st.shiftTimer = st.shiftInterval;
      st.lastShiftWarnInt = 4;
      st.morphProgress = 0;
      st.morphFlash = 1;
      st.mapsVisited++;
      st.shake = 7;

      // Center any player sitting too close to a wall edge
      for (const p of st.players) {
        const cx = RN.clamp(Math.floor(p.x), 1, CFG.COLS - 2);
        const cy = RN.clamp(Math.floor(p.y), 1, CFG.ROWS - 2);
        if (st.map.grid[cy][cx] === T.WALL) {
          st.map.grid[cy][cx] = T.FLOOR;
          carved.push([cx, cy]);
        }
        p.x = cx + 0.5;
        p.y = cy + 0.5;
        if (p._ai) p._ai.timer = 0;
      }

      // Drop items that ended up inside a wall
      st.items = st.items.filter(it => st.map.grid[it.y][it.x] !== T.WALL);

      // 42% chance of exciting Mini-Event on map shift!
      st.event = Math.random() < 0.42 ? RN.EVENTS[Math.floor(Math.random() * RN.EVENTS.length)] : null;
      st.eventBannerTimer = st.event ? 3.2 : 0;
      if (st.event && st.event.id === 'slippers') {
        for (let k = 0; k < 3; k++) this.spawnRandomItem('dep');
      } else if (st.items.length < 2) {
        this.spawnRandomItem();
      }

      RN.Audio.play('shift');
      this.spawnBurst(CFG.COLS / 2, CFG.ROWS / 2, st.map.biome.particle, 28);

      if (this.playType === 'online' && this.netRole === 'host') {
        const p1 = st.players[1];
        if (p1) p1.posSeq++;
        RN.Net.send({
          t: 'mapShift',
          useNext: usedCachedNext ? 1 : 0,
          carved: usedCachedNext && carved.length ? carved : undefined,
          map: usedCachedNext ? undefined : { b: st.map.biomeIdx, s: st.map.seed, k: st.map._keep || keep },
          event: st.event,
          p1: p1 ? { x: +p1.x.toFixed(3), y: +p1.y.toFixed(3), seq: p1.posSeq } : null
        });
      }
    }

    spawnRandomItem(forcedType) {
      const st = this.state;
      const open = [];
      for (let y = 1; y < CFG.ROWS - 1; y++) {
        for (let x = 1; x < CFG.COLS - 1; x++) {
          if (st.map.grid[y][x] === T.FLOOR || st.map.grid[y][x] === T.BUSH) {
            if (!st.items.some(it => it.x === x && it.y === y)) {
              const nearPlayer = st.players.some(p => Math.hypot(p.x - (x + 0.5), p.y - (y + 0.5)) < 2.0);
              if (!nearPlayer) open.push([x, y]);
            }
          }
        }
      }
      if (!open.length) return;
      const [ix, iy] = open[Math.floor(Math.random() * open.length)];
      const type = forcedType || RN.ITEM_POOL[Math.floor(Math.random() * RN.ITEM_POOL.length)];
      st.items.push({ x: ix, y: iy, type });
    }

    finishRound(winnerSlot, reasonText) {
      const st = this.state;
      st.phase = 'over';
      st.scores[winnerSlot] = (st.scores[winnerSlot] || 0) + 1;

      const isClassic = st.mode === 'classic';
      const matchOver = !isClassic || st.scores[winnerSlot] >= st.boTarget;
      const winnerName = st.mode === 'survival'
        ? (winnerSlot === 0 ? st.players[0].name : 'Đội Bot Xóm Làng')
        : st.players[winnerSlot].name;

      const title = matchOver
        ? `🏆 CHUNG CUỘC: ${winnerName.toUpperCase()} THẮNG!`
        : `🎉 ${winnerName} Thắng Hiệp ${st.round}!`;

      const mySlot = (this.playType === 'online' && this.netRole === 'client') ? 1 : 0;
      RN.Audio.play(winnerSlot === mySlot ? 'win' : 'lose');

      if (this.playType === 'online' && this.netRole === 'host') {
        RN.Net.send({
          t: 'roundOver',
          winnerIdx: winnerSlot,
          title,
          sub: reasonText,
          scores: st.scores,
          matchOver,
          stats: { maps: st.mapsVisited, dodges: st.nearMissCount, items: st.itemsPicked }
        });
      }

      // Brief celebratory pause so players see the tag impact & confetti before modal appears!
      const finishedState = st;
      setTimeout(() => {
        if (this.inGame && this.state === finishedState && finishedState.phase === 'over') {
          this.showModalResult(title, reasonText, matchOver, false);
        }
      }, 550);
    }

    showModalResult(title, sub, matchOver, isOnlineClient) {
      const st = this.state;
      $('res-title').textContent = title;
      $('res-sub').textContent = sub;
      $('stat-lbl-1').textContent = 'Map đã qua';
      $('stat-lbl-2').textContent = 'Pha Lách Đỉnh';
      $('stat-lbl-3').textContent = 'Vật phẩm nhặt';
      $('stat-maps').textContent = st ? st.mapsVisited : 1;
      $('stat-dodges').textContent = st ? st.nearMissCount : 0;
      $('stat-items').textContent = st ? st.itemsPicked : 0;

      const nextBtn = $('btn-next-round');
      if (isOnlineClient) {
        nextBtn.textContent = matchOver ? '🔄 Xin Đấu Lại Với Chủ Phòng' : '🔄 Sẵn Sàng Hiệp Tiếp';
      } else {
        nextBtn.textContent = matchOver ? '🎮 Đấu Trận Mới!' : '🔄 Đổi Vai & Chơi Hiệp Tiếp!';
      }
      $('modal-result').classList.remove('hidden');
    }

    showRitualResult(summary, isOnlineClient) {
      $('res-title').textContent = summary.title;
      $('res-sub').textContent = summary.sub;
      $('stat-lbl-1').textContent = 'Tế Đàn xong';
      $('stat-lbl-2').textContent = 'Người thoát';
      $('stat-lbl-3').textContent = 'Choáng / Cứu';
      $('stat-maps').textContent = `${summary.ritualsDone}/${RN.RitualData.CFG.RITUAL_TARGET}`;
      $('stat-dodges').textContent = `${summary.escapedCount}/${summary.runnerCount || 4}`;
      $('stat-items').textContent = `${summary.stuns} / ${summary.revives}`;

      const nextBtn = $('btn-next-round');
      nextBtn.textContent = isOnlineClient
        ? '🔄 Xin Chơi Ván Mới'
        : '🎲 Chơi Ván Mới (Chọn Phe Ngẫu Nhiên)';
      $('modal-result').classList.remove('hidden');
    }

    handleNextRoundClick() {
      RN.Audio.play('click');
      if (this.playType === 'online' && this.netRole === 'client') {
        RN.Net.send({ t: 'rematchReq' });
        $('btn-next-round').textContent = '⏳ Đang chờ Chủ phòng bắt đầu...';
        return;
      }
      if (this.isRitualActive()) {
        this.startRitualMatch();
        return;
      }
      if (!this.state) return;
      const st = this.state;
      const isClassic = st.mode === 'classic';
      const matchOver = !isClassic || Math.max(st.scores[0], st.scores[1]) >= st.boTarget;
      if (matchOver) {
        this.beginRound(1, [0, 0], 1 - st.chaserIdx);
      } else {
        this.beginRound(st.round + 1, st.scores, 1 - st.chaserIdx);
      }
    }

    // ==================== VFX, AUDIO TENSION & SNAPSHOTS ====================
    tickVisualEffects(dt, viewerIdx) {
      const st = this.state;
      if (st.morphProgress < 1) st.morphProgress = Math.min(1, st.morphProgress + dt * 2.8);
      if (st.morphFlash > 0) st.morphFlash = Math.max(0, st.morphFlash - dt * 2.6);
      if (st.eventBannerTimer > 0) st.eventBannerTimer = Math.max(0, st.eventBannerTimer - dt);
      if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 28);

      for (let i = st.rings.length - 1; i >= 0; i--) {
        st.rings[i].life -= dt;
        if (st.rings[i].life <= 0) st.rings.splice(i, 1);
      }
      for (let i = st.particles.length - 1; i >= 0; i--) {
        const pt = st.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) st.particles.splice(i, 1);
      }
      for (let i = st.callouts.length - 1; i >= 0; i--) {
        st.callouts[i].life -= dt;
        if (st.callouts[i].life <= 0) st.callouts.splice(i, 1);
      }

      // Compute proximity tension for heartbeat audio & red vignette!
      let targetTension = 0;
      if (st.phase === 'play') {
        const viewer = st.players[viewerIdx] || st.players[0];
        if (viewer && !viewer.isChaser) {
          let minD = 99;
          for (const o of st.players) {
            if (o.isChaser) minD = Math.min(minD, Math.hypot(o.x - viewer.x, o.y - viewer.y));
          }
          if (minD < 5.0) targetTension = RN.clamp((5.0 - minD) / 4.0, 0, 1);
        } else if (viewer && viewer.isChaser) {
          // Subtle thrill pulse when about to catch someone!
          let minD = 99;
          for (const o of st.players) {
            if (!o.isChaser) minD = Math.min(minD, Math.hypot(o.x - viewer.x, o.y - viewer.y));
          }
          if (minD < 2.8) targetTension = RN.clamp((2.8 - minD) / 2.8 * 0.45, 0, 0.45);
        }
      }
      st.tension = RN.lerp(st.tension, targetTension, Math.min(1, dt * 8));
      RN.Audio.updateHeartbeat(dt, st.tension);
      const urgency = st.phase === 'play' ? Math.max(st.tension, st.time < 12 ? 0.85 : 0) : 0;
      RN.Audio.updateBgm(dt, st.phase === 'play', urgency);
    }

    syncForceClientPos(p) {
      if (this.playType !== 'online' || this.netRole !== 'host' || !p || p.index !== 1) return;
      p.posSeq++;
      RN.Net.send({
        t: 'forcePos',
        seq: p.posSeq,
        x: +p.x.toFixed(3),
        y: +p.y.toFixed(3),
        dashVx: +p.dashVx.toFixed(2),
        dashVy: +p.dashVy.toFixed(2),
        dashTimer: +p.dashTimer.toFixed(2),
        stunTimer: +p.stunTimer.toFixed(2)
      });
    }

    maybeBroadcastSnapshot(dt) {
      if (this.playType !== 'online' || this.netRole !== 'host' || !RN.Net.connected) return;
      this.snapAccum += dt;
      const fastNet = RN.Net.p2pReady || RN.Net.isFastServer;
      const interval = fastNet ? 0.042 : 0.072; // ~24Hz on VN/SG Server or P2P, ~14Hz on Public Relay
      if (this.snapAccum < interval) return;
      this.snapAccum = 0;
      const st = this.state;
      const p1 = st.players[1];
      RN.Net.send({
        t: 'snap',
        ph: st.phase,
        tm: +st.time.toFixed(2),
        st: +st.shiftTimer.toFixed(2),
        cd: +st.countdownTimer.toFixed(2),
        sc: st.scores,
        p1seq: p1 ? p1.posSeq : 0,
        pls: st.players.map(p => [
          +p.x.toFixed(3), +p.y.toFixed(3), +p.facingX.toFixed(2), +p.facingY.toFixed(2),
          p.moving ? 1 : 0, p.isChaser ? 1 : 0, Math.round(p.stamina), p.fatigued ? 1 : 0,
          +p.skillCd.toFixed(1), +p.boostTimer.toFixed(1), +p.stunTimer.toFixed(1),
          +p.stealthTimer.toFixed(1), +p.revealedTimer.toFixed(1), +p.immuneTimer.toFixed(1),
          p.shield ? 1 : 0, +p.escapeTime.toFixed(1), +p.vx.toFixed(2), +p.vy.toFixed(2), +p.slowTimer.toFixed(1)
        ]),
        its: st.items,
        trs: st.traps.map(tr => ({ x: +tr.x.toFixed(2), y: +tr.y.toFixed(2) })),
        sms: st.smokes.map(sm => ({ x: +sm.x.toFixed(2), y: +sm.y.toFixed(2), life: +sm.life.toFixed(2) }))
      });
    }

    spawnParticle(x, y, vx, vy, color, size, life) {
      if (!this.state) return;
      this.state.particles.push({ x, y, vx, vy, color, size, life, maxLife: life });
    }

    spawnBurst(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 1.2 + Math.random() * 4.2;
        this.spawnParticle(x, y, Math.cos(a) * sp, Math.sin(a) * sp, color, 2.5 + Math.random() * 3, 0.35 + Math.random() * 0.35);
      }
    }

    addCallout(x, y, text, color) {
      if (!this.state) return;
      this.state.callouts.push({ x, y, text, color, life: 1.15, maxLife: 1.15 });
    }

    playSfxAndSync(sfx) {
      RN.Audio.play(sfx);
      if (this.playType === 'online' && this.netRole === 'host') RN.Net.send({ t: 'fx', sfx });
    }
    emitCallout(x, y, text, color) {
      this.addCallout(x, y, text, color);
      if (this.playType === 'online' && this.netRole === 'host') RN.Net.send({ t: 'fx', callout: { x, y, text, color } });
    }
    emitRing(x, y, r0, r1, color, life) {
      const ring = { x, y, r0, r1, color, life, maxLife: life };
      this.state.rings.push(ring);
      if (this.playType === 'online' && this.netRole === 'host') RN.Net.send({ t: 'fx', ring });
    }
    emitBurst(x, y, color, n) {
      this.spawnBurst(x, y, color, n);
      if (this.playType === 'online' && this.netRole === 'host') RN.Net.send({ t: 'fx', burst: { x, y, color, n } });
    }
    emitShake(val) {
      this.state.shake = Math.max(this.state.shake, val);
      if (this.playType === 'online' && this.netRole === 'host') RN.Net.send({ t: 'fx', shake: val });
    }

    // ==================== HUD UPDATE ====================
    updateHUD() {
      const st = this.state;
      if (!st) return;

      const p0 = st.players[0];
      const p1 = st.players[1];

      const renderSlot = (slotElId, nameId, roleId, skillId, scoreId, player, scoreVal, keyLabel, isBotSquad) => {
        const el = $(slotElId);
        if (!player) return;
        el.classList.toggle('chaser', player.isChaser);
        $(nameId).textContent = isBotSquad ? `Đội ${st.players.length - 1} Bot Đuổi` : player.name;
        $(roleId).textContent = player.isChaser ? '🔥 ĐUỔI' : '🏃 CHẠY';

        const cdef = RN.CHAR_BY_ID[player.charId] || RN.CHARS[0];
        const skEl = $(skillId);
        if (!st.skillsEnabled) {
          skEl.textContent = 'Chế độ thuần kỹ năng';
          skEl.className = 'hud-skill-pill';
        } else if (isBotSquad) {
          skEl.textContent = `Độ khó: ${this.settings.difficulty.toUpperCase()}`;
          skEl.className = 'hud-skill-pill';
        } else if (player.skillCd <= 0.05) {
          skEl.textContent = `${cdef.skillIcon} ${keyLabel} ${cdef.skillName} (Sẵn sàng!)`;
          skEl.className = 'hud-skill-pill ready';
        } else {
          skEl.textContent = `${cdef.skillIcon} Hồi chiêu: ${player.skillCd.toFixed(1)}s`;
          skEl.className = 'hud-skill-pill';
        }

        $(scoreId).textContent = st.mode === 'tagswap'
          ? `${player.escapeTime.toFixed(0)}s`
          : String(scoreVal);
      };

      const isOnlineClient = this.playType === 'online' && this.netRole === 'client';
      const key0 = this.playType === 'local' ? '[E]' : (isOnlineClient ? '' : '[Space/E]');
      const key1 = this.playType === 'local' ? '[M]' : (isOnlineClient ? '[Space/E]' : '');
      renderSlot('hud-p0', 'hud-p0-name', 'hud-p0-role', 'hud-p0-skill', 'hud-p0-score', p0, st.scores[0], key0, false);
      renderSlot('hud-p1', 'hud-p1-name', 'hud-p1-role', 'hud-p1-skill', 'hud-p1-score', p1, st.scores[1], key1, st.mode === 'survival');

      $('hud-map-name').textContent = `${st.map.biome.icon} ${st.map.biome.name}`;
      $('hud-timer').textContent = `${Math.max(0, Math.ceil(st.time))}s`;
      $('hud-round').textContent = st.mode === 'classic'
        ? `Hiệp ${st.round} • Chạm ${st.boTarget}`
        : (st.mode === 'tagswap' ? 'Chuyền Lửa' : 'Sinh Tồn');

      const pct = RN.clamp((st.shiftTimer / st.shiftInterval) * 100, 0, 100);
      $('hud-shift-bar').style.width = `${pct.toFixed(1)}%`;
    }

    updateRitualHUD() {
      const st = this.ritualEngine.state;
      if (!st) return;
      const objEl = $('hud-r-obj');
      const subEl = $('hud-r-sub');
      const mapEl = $('hud-r-map');
      const timerEl = $('hud-r-timer');
      const phaseEl = $('hud-r-phase');
      const squadEl = $('hud-r-squad');

      const rc = st.runnerCount || 4;
      if (st.endgame) {
        objEl.textContent = '🔌 CỔNG THOÁT ĐÃ MỞ KHÓA MẠCH! (Nối điểm để thoát!)';
        objEl.className = 'hud-ritual-obj-main endgame';
        subEl.textContent = `🏃 Đã thoát: ${st.escapedCount}/${rc} • 💀 Phong ấn: ${st.deadCount}/${rc} • Boss Cấp ${st.completedAltars}/5!`;
        phaseEl.textContent = '🔥 KẾT THÚC';
      } else {
        objEl.textContent = `🕯️ Tế Đàn Hoàn Thành: ${st.completedAltars} / ${RN.RitualData.CFG.RITUAL_TARGET}`;
        objEl.className = 'hud-ritual-obj-main';
        const shiftHint = st.mapShifted ? '🌀 Map đã đổi!' : '🌀 Nửa trận đổi map';
        subEl.textContent = `🏃 Còn sống: ${Math.max(0, rc - st.deadCount - st.escapedCount)}/${rc} • Boss Lv.${st.completedAltars} • ${shiftHint}`;
        phaseEl.textContent = st.phase === 'reveal' ? '🎲 Chọn Phe' : '🕯️ Nghi Thức';
      }

      const viewer = st.players[st.spectateSlot] || st.players[st.mySlot] || st.players[0];
      const floorBadge = (viewer && viewer.floor === 1) ? '🏚️ TẦNG 2' : '🏠 TẦNG 1';
      mapEl.textContent = `${st.map.theme.icon} ${st.map.theme.name} • ${floorBadge}`;
      const sec = Math.max(0, Math.ceil(st.time));
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      timerEl.textContent = `${mm}:${ss}`;

      // 5-player live status badges
      squadEl.innerHTML = st.players.map(p => {
        let cls = 'squad-pill';
        let icon = '❤️';
        if (p.isWarden) { cls += ' warden'; icon = '👻'; }
        else if (p.status === 'captured') { cls += ' captured'; icon = '⛓️'; }
        else if (p.status === 'downed') { cls += ' downed'; icon = '🆘'; }
        else if (p.status === 'escaped') { cls += ' escaped'; icon = '🚪'; }
        else if (p.status === 'dead') { cls += ' dead'; icon = '💀'; }
        const you = p.index === st.mySlot ? '★' : '';
        const strike = (!p.isWarden && p.captureCount === 1 && p.status !== 'dead' && p.status !== 'escaped') ? ' ⚠️' : '';
        return `<span class="${cls}">${icon}${you} ${p.name.slice(0, 9)}${strike}</span>`;
      }).join('');

      // Dynamically label mobile touch buttons based on context (Gate Puzzle / Skill Check / Chest / Hiding Spot / Stairs / Held Gear)!
      const self = st.players[st.mySlot];
      if (self) {
        const bi = $('btn-touch-interact');
        const bk = $('btn-touch-skill');
        const bs = $('btn-touch-sub');
        const bl = $('btn-touch-light');
        const D = RN.RitualData;
        if (bl) {
          bl.classList.toggle('hidden', self.isWarden);
          bl.innerHTML = self.flashlightOn !== false ? '🔦<br>Đèn Bật' : '🌑<br>Đèn Tắt';
        }
        if (bk) {
          if (self.isWarden) {
            const wd = D.WARDEN_BY_ID[self.wardenId] || D.WARDENS[0];
            bk.innerHTML = `${wd.skill1Icon}<br>Chiêu 1`;
          } else {
            const g1 = self.gear ? D.GEAR_ITEMS[self.gear] : null;
            bk.innerHTML = g1 ? `${g1.icon}<br>${g1.shortLabel || g1.name}` : '🎒<br>Ô 1';
          }
        }
        if (this.ritualEngine.skillCheck.active) {
          if (bi) bi.innerHTML = '🟢<br>Ấn Vòng!';
          if (bs) bs.innerHTML = '🟢<br>Ấn Vòng!';
        } else if (!self.isWarden && self.inCloset >= 0) {
          const clCur = st.map.closets && st.map.closets[self.inCloset];
          const ic = (clCur && clCur.icon) || '🚪';
          if (bi) bi.innerHTML = `${ic}<br>Bước Ra`;
          if (bs) bs.innerHTML = `${ic}<br>Bước Ra`;
        } else {
          const nearGate = !self.isWarden && this.ritualEngine.findNearGate(self);
          const nearChest = !self.isWarden && this.ritualEngine.findNearChest(self);
          const nearStair = this.ritualEngine.findNearStair(self);
          const nearCloset = this.ritualEngine.findNearCloset(self, !self.isWarden);
          if (bi) {
            if (nearGate) bi.innerHTML = '🔌<br>Nối Mạch';
            else if (nearChest) bi.innerHTML = '📦<br>Mở Rương';
            else if (nearStair) bi.innerHTML = self.floor === 0 ? '🪜<br>Lên T2' : '🪜<br>Xuống T1';
            else if (nearCloset) bi.innerHTML = `${nearCloset.icon || '🚪'}<br>${self.isWarden ? 'Kiểm Tra' : 'Ẩn Thân'}`;
            else bi.innerHTML = self.isWarden ? '🩸<br>Đánh/Bắt' : '🕯️<br>Mở/Cứu';
          }
          if (bs) {
            if (self.isWarden) {
              const wd = D.WARDEN_BY_ID[self.wardenId] || D.WARDENS[0];
              bs.innerHTML = `${wd.skill2Icon}<br>Chiêu 2`;
            } else {
              const g2 = self.gear2 ? D.GEAR_ITEMS[self.gear2] : null;
              bs.innerHTML = g2 ? `${g2.icon}<br>${g2.shortLabel || g2.name}` : '🎒<br>Ô 2';
            }
          }
        }
      }
    }
  }

  global.addEventListener('DOMContentLoaded', () => {
    RN.App = new RunNowApp();
  });
})(window);
