(function (global) {
  'use strict';
  const RN = (global.RunNow = global.RunNow || {});

  const MUSIC_TRACKS = {
    sanhcho: 'music/sanhcho.mp3',
    pve: 'music/PVE.mp3',
    pvp: 'music/PVP.mp3',
    '4v1': 'music/4v1.mp3'
  };

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.sfxEnabled = true;
      this.bgmEnabled = true;
      this.bgmVolume = 0.30; // Default 30% music volume
      try {
        const saved = global.localStorage && global.localStorage.getItem('rn_bgm_vol');
        if (saved !== null && !isNaN(parseFloat(saved))) {
          this.bgmVolume = Math.max(0, Math.min(1, parseFloat(saved)));
        }
      } catch (_) {}
      this.musicTracks = {};
      this.currentTrackKey = null;
      this.currentAudio = null;
      this.hbTimer = 0;
      this.bgmTimer = 0;
      this.bgmStep = 0;
      this.stepTimer = 0;
      // Playful nostalgic Vietnamese pentatonic melody (D4, E4, G4, A4, B4, D5, E5)
      this.melody = [
        293.66, 329.63, 392.00, 440.00, 392.00, 329.63, 440.00, 587.33,
        493.88, 440.00, 392.00, 329.63, 392.00, 440.00, 293.66, 0,
        392.00, 440.00, 493.88, 587.33, 493.88, 440.00, 392.00, 329.63,
        293.66, 329.63, 392.00, 329.63, 293.66, 0, 220.00, 0
      ];
      this.bass = [
        146.83, 0, 146.83, 0, 196.00, 0, 196.00, 0,
        220.00, 0, 196.00, 0, 146.83, 0, 110.00, 0
      ];
      // Eerie Vietnamese minor pentatonic ambient notes for 4v1 Ritual mode
      this.ritualMelody = [
        220.00, 0, 0, 261.63, 0, 0, 246.94, 0,
        196.00, 0, 0, 0, 164.81, 0, 220.00, 0,
        329.63, 0, 0, 293.66, 0, 261.63, 0, 0,
        220.00, 0, 196.00, 0, 164.81, 0, 0, 0
      ];
      this.ritualBass = [
        82.41, 0, 0, 0, 73.42, 0, 0, 0,
        82.41, 0, 0, 0, 65.41, 0, 0, 0
      ];
    }

    unlock() {
      if (!this.ctx) {
        const AC = global.AudioContext || global.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.bgmEnabled && this.currentAudio && this.currentAudio.paused) {
        this.currentAudio.volume = this.bgmVolume;
        const p = this.currentAudio.play();
        if (p && p.catch) p.catch(() => {});
      }
    }

    playMusic(trackKey) {
      const src = MUSIC_TRACKS[trackKey];
      if (!src || typeof global.Audio !== 'function') return;
      if (this.currentTrackKey === trackKey && this.currentAudio) {
        this.currentAudio.volume = this.bgmEnabled ? this.bgmVolume : 0;
        if (this.bgmEnabled && this.currentAudio.paused) {
          const p = this.currentAudio.play();
          if (p && p.catch) p.catch(() => {});
        }
        return;
      }
      if (this.currentAudio) {
        try {
          this.currentAudio.pause();
          this.currentAudio.currentTime = 0;
        } catch (_) {}
      }
      let aud = this.musicTracks[trackKey];
      if (!aud) {
        aud = new global.Audio(src);
        aud.loop = true;
        aud.preload = 'auto';
        this.musicTracks[trackKey] = aud;
      }
      this.currentTrackKey = trackKey;
      this.currentAudio = aud;
      aud.volume = this.bgmEnabled ? this.bgmVolume : 0;
      if (this.bgmEnabled) {
        const p = aud.play();
        if (p && p.catch) p.catch(() => {});
      }
    }

    setBgmVolume(vol01) {
      this.bgmVolume = Math.max(0, Math.min(1, Number(vol01)));
      try {
        if (global.localStorage) global.localStorage.setItem('rn_bgm_vol', String(this.bgmVolume));
      } catch (_) {}
      if (this.currentAudio) {
        this.currentAudio.volume = this.bgmEnabled ? this.bgmVolume : 0;
        if (this.bgmEnabled && this.bgmVolume > 0 && this.currentAudio.paused) {
          const p = this.currentAudio.play();
          if (p && p.catch) p.catch(() => {});
        }
      }
    }

    setSfx(on) { this.sfxEnabled = !!on; }
    setBgm(on) {
      this.bgmEnabled = !!on;
      if (this.currentAudio) {
        if (this.bgmEnabled) {
          this.currentAudio.volume = this.bgmVolume;
          const p = this.currentAudio.play();
          if (p && p.catch) p.catch(() => {});
        } else {
          try { this.currentAudio.pause(); } catch (_) {}
        }
      }
    }

    tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null, delay = 0) {
      if (!this.sfxEnabled) return;
      this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + Math.min(0.015, dur * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    noise(dur, vol = 0.08, filterFreq = 900, delay = 0) {
      if (!this.sfxEnabled) return;
      this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(filterFreq, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(flt);
      flt.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
    }

    play(name) {
      if (!this.sfxEnabled) return;
      switch (name) {
        case 'click':
          this.tone(540, 0.06, 'triangle', 0.09, 720);
          break;
        case 'countdown':
          this.tone(660, 0.11, 'triangle', 0.12, 620);
          break;
        case 'shift':
          this.noise(0.32, 0.11, 650);
          this.tone(260, 0.28, 'sine', 0.13, 620);
          this.tone(520, 0.22, 'triangle', 0.09, 880, 0.08);
          break;
        case 'pickup':
          this.tone(523.25, 0.09, 'triangle', 0.12, 659.25);
          this.tone(783.99, 0.14, 'triangle', 0.13, 1046.5, 0.07);
          break;
        case 'dash':
          this.noise(0.16, 0.10, 1400);
          this.tone(360, 0.15, 'sine', 0.10, 740);
          break;
        case 'slip':
          this.tone(680, 0.18, 'sine', 0.13, 220);
          this.tone(240, 0.16, 'triangle', 0.11, 560, 0.14);
          break;
        case 'smoke':
          this.noise(0.35, 0.12, 420);
          this.tone(180, 0.22, 'sine', 0.08, 90);
          break;
        case 'shield':
          this.tone(440, 0.12, 'sine', 0.11, 660);
          this.tone(660, 0.18, 'triangle', 0.10, 880, 0.08);
          break;
        case 'shieldBreak':
          this.noise(0.24, 0.15, 2200);
          this.tone(720, 0.22, 'sawtooth', 0.08, 160);
          break;
        case 'bounce':
          this.tone(210, 0.22, 'sine', 0.15, 640);
          this.tone(320, 0.18, 'triangle', 0.10, 820, 0.04);
          break;
        case 'teleport':
          this.tone(380, 0.14, 'sine', 0.11, 980);
          this.tone(980, 0.18, 'triangle', 0.11, 480, 0.1);
          break;
        case 'bark':
          this.tone(320, 0.08, 'sawtooth', 0.09, 520);
          this.tone(460, 0.10, 'sawtooth', 0.09, 260, 0.09);
          break;
        case 'shockwave':
          this.noise(0.22, 0.13, 750);
          this.tone(320, 0.26, 'sine', 0.14, 95);
          break;
        case 'stealth':
          this.tone(640, 0.18, 'sine', 0.08, 340);
          this.noise(0.18, 0.05, 1800);
          break;
        case 'nearmiss':
          this.tone(587.33, 0.08, 'triangle', 0.11, 880);
          this.tone(880, 0.13, 'sine', 0.11, 1174.66, 0.06);
          break;
        case 'tag':
          this.noise(0.14, 0.16, 1100);
          this.tone(180, 0.22, 'sawtooth', 0.12, 85);
          this.tone(520, 0.16, 'triangle', 0.13, 780, 0.06);
          break;
        case 'win':
          [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
            this.tone(f, 0.20, 'triangle', 0.12, null, idx * 0.09);
          });
          break;
        case 'lose':
          [440, 392, 349.23, 293.66].forEach((f, idx) => {
            this.tone(f, 0.22, 'triangle', 0.11, null, idx * 0.11);
          });
          break;
        case 'emote':
          this.tone(620, 0.07, 'sine', 0.08, 860);
          break;
        case 'step':
          this.noise(0.035, 0.028, 700 + Math.random() * 400);
          break;
        // ---- 4v1 Ritual Horror SFX ----
        case 'ritual_tick':
          this.tone(330, 0.16, 'sine', 0.09, 310);
          this.tone(660, 0.14, 'triangle', 0.06, 620, 0.04);
          break;
        case 'ritual_done':
          this.tone(130.8, 0.75, 'sine', 0.18, 98);
          this.tone(261.6, 0.55, 'triangle', 0.12, 246.9, 0.05);
          this.tone(392.0, 0.45, 'sine', 0.08, 370, 0.10);
          break;
        case 'chest_open':
          this.noise(0.14, 0.08, 600);
          this.tone(392, 0.11, 'triangle', 0.11, 523.25);
          this.tone(659.25, 0.14, 'triangle', 0.10, 783.99, 0.08);
          break;
        case 'slash':
          this.noise(0.14, 0.15, 1600);
          this.tone(260, 0.14, 'sawtooth', 0.11, 95);
          break;
        case 'hurt':
          this.noise(0.16, 0.16, 900);
          this.tone(210, 0.22, 'sawtooth', 0.13, 72);
          break;
        case 'downed':
          this.tone(240, 0.28, 'sawtooth', 0.13, 110);
          this.tone(140, 0.36, 'sine', 0.15, 62, 0.12);
          break;
        case 'revive':
          this.tone(440, 0.12, 'sine', 0.11, 554.37);
          this.tone(554.37, 0.15, 'triangle', 0.11, 659.25, 0.08);
          this.tone(659.25, 0.20, 'sine', 0.12, 880, 0.16);
          break;
        case 'trap_snap':
          this.noise(0.12, 0.18, 2400);
          this.tone(480, 0.14, 'square', 0.10, 120);
          break;
        case 'firecracker':
          this.noise(0.20, 0.20, 1900);
          this.noise(0.16, 0.16, 2600, 0.09);
          this.tone(180, 0.18, 'sawtooth', 0.12, 55);
          break;
        case 'talisman':
          this.tone(720, 0.14, 'sine', 0.10, 1180);
          this.noise(0.10, 0.06, 2200);
          break;
        case 'ghost_scream':
          this.tone(740, 0.48, 'sawtooth', 0.095, 230);
          this.tone(540, 0.54, 'sine', 0.12, 980, 0.04);
          this.tone(290, 0.45, 'sawtooth', 0.08, 120, 0.12);
          this.noise(0.42, 0.13, 1500);
          break;
        case 'closet_scare':
          this.noise(0.32, 0.22, 1900, 0);
          this.tone(130, 0.42, 'sawtooth', 0.16, 55, 0);
          this.tone(622.25, 0.44, 'sawtooth', 0.12, 311, 0.02);
          this.tone(659.25, 0.44, 'square', 0.08, 293, 0.03);
          break;
        case 'horror_sting':
          this.tone(92.5, 0.72, 'sawtooth', 0.11, 61.7, 0);
          this.tone(98.0, 0.72, 'sine', 0.12, 65.4, 0.02);
          this.noise(0.45, 0.10, 520, 0.05);
          break;
        case 'thunder':
          this.noise(0.65, 0.15, 220, 0.05);
          this.tone(72, 0.55, 'sine', 0.13, 38, 0.06);
          this.noise(0.48, 0.10, 140, 0.35);
          break;
        case 'gate_open':
          this.tone(110, 0.85, 'sine', 0.18, 82.4);
          this.tone(220, 0.65, 'triangle', 0.12, 196, 0.08);
          this.noise(0.50, 0.12, 420, 0.06);
          break;
        case 'escaped':
          [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
            this.tone(f, 0.18, 'sine', 0.12, null, idx * 0.07);
          });
          break;
        case 'banish':
          this.tone(160, 0.45, 'sawtooth', 0.13, 55);
          this.noise(0.30, 0.14, 500);
          break;
        case 'skill_great':
          this.tone(880, 0.08, 'sine', 0.13, 1046.5);
          this.tone(1318.5, 0.16, 'triangle', 0.14, 1568, 0.06);
          break;
        case 'skill_good':
          this.tone(659.25, 0.09, 'triangle', 0.11, 880);
          this.tone(987.77, 0.12, 'sine', 0.10, 1046.5, 0.05);
          break;
        case 'skill_miss':
          this.noise(0.18, 0.18, 1200);
          this.tone(175, 0.24, 'sawtooth', 0.14, 68);
          this.tone(135, 0.20, 'square', 0.09, 58, 0.06);
          break;
        case 'stairs':
          this.noise(0.06, 0.10, 520, 0);
          this.tone(160, 0.06, 'triangle', 0.09, 130, 0);
          this.noise(0.06, 0.10, 620, 0.08);
          this.tone(195, 0.06, 'triangle', 0.09, 165, 0.08);
          this.noise(0.07, 0.11, 740, 0.16);
          this.tone(240, 0.08, 'triangle', 0.10, 210, 0.16);
          break;
        case 'closet_door':
          this.tone(240, 0.14, 'sawtooth', 0.06, 390, 0);
          this.noise(0.07, 0.14, 480, 0.11);
          this.tone(125, 0.08, 'sine', 0.13, 68, 0.11);
          break;
        case 'flashlight':
          this.noise(0.03, 0.09, 2600, 0);
          this.tone(920, 0.035, 'square', 0.06, 1340, 0);
          break;
        case 'lifesteal':
          this.tone(180, 0.16, 'sine', 0.09, 340, 0);
          this.tone(260, 0.18, 'triangle', 0.08, 420, 0.05);
          break;
      }
    }

    updateHeartbeat(dt, proximity) {
      if (!this.sfxEnabled || proximity <= 0.08) {
        this.hbTimer = 0;
        return;
      }
      this.hbTimer -= dt;
      if (this.hbTimer <= 0) {
        const interval = RN.lerp(0.76, 0.28, proximity);
        this.hbTimer = interval;
        const vol = RN.lerp(0.04, 0.20, proximity);
        this.tone(68, 0.09, 'sine', vol, 44, 0);
        this.tone(58, 0.11, 'sine', vol * 0.78, 38, 0.11);
      }
    }

    updateBgm(dt, active, urgency = 0, theme = 'classic') {
      // Real MP3 music takes priority over fallback procedural synth BGM!
      if (this.currentAudio) return;
      if (!this.bgmEnabled || !active || !this.ctx || this.ctx.state !== 'running') return;
      this.bgmTimer -= dt;
      if (this.bgmTimer > 0) return;

      const isRitual = theme === 'ritual';
      const stepDur = isRitual ? RN.lerp(0.34, 0.21, urgency) : RN.lerp(0.21, 0.155, urgency);
      this.bgmTimer = stepDur;

      const melArr = isRitual ? this.ritualMelody : this.melody;
      const bassArr = isRitual ? this.ritualBass : this.bass;
      const note = melArr[this.bgmStep % melArr.length];
      const bassNote = bassArr[this.bgmStep % bassArr.length];
      this.bgmStep++;

      const now = this.ctx.currentTime;
      if (note > 0) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = isRitual ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(note, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(isRitual ? 0.028 : 0.036, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + stepDur * (isRitual ? 1.4 : 0.85));
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + stepDur * (isRitual ? 1.5 : 1.0));
      }
      if (bassNote > 0) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(bassNote, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(isRitual ? 0.042 : 0.032, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + stepDur * (isRitual ? 2.4 : 1.4));
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + stepDur * (isRitual ? 2.5 : 1.45));
      }
    }
  }

  RN.Audio = new SoundEngine();
})(window);
