// Rich Web Audio Foley + Dynamic Backyard Groove Soundtrack + Decoupled Haptics
// 100% offline, zero external assets, instant startup, strict ad/tab/SDK mute compliance.

import { platform, safeStorage } from './platform.js';

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.bgmGain = null;
    this.noiseBuffer = null;
    this.userMuted = safeStorage.get('bb_muted', '0') === '1';
    this.adSuspended = false;
    this.tabHidden = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmMode = 'patio'; // 'patio' | 'boss' | 'shop'
    this.duckUntil = 0;

    platform.onForcedMuteChange(() => this.syncGain());

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        this.tabHidden = document.hidden;
        this.syncGain();
      });
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('blur', () => {
        this.tabHidden = true;
        this.syncGain();
      });
      window.addEventListener('focus', () => {
        this.tabHidden = false;
        this.syncGain();
      });
    }
  }

  get isMuted() {
    return this.userMuted || platform.forcedMute || this.adSuspended || this.tabHidden;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.bgmGain = this.ctx.createGain();

      this.sfxGain.gain.value = 0.72;
      this.bgmGain.gain.value = 0.24;

      this.sfxGain.connect(this.masterGain);
      this.bgmGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Build reusable white noise buffer for water spray, fire crackle, crunch & explosions
      const sr = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, sr * 1.2, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }

    if (this.ctx && this.ctx.state === 'suspended' && !this.isMuted) {
      this.ctx.resume().catch(() => {});
    }
    this.syncGain();
    this.startBgm();
  }

  toggleMute() {
    if (platform.forcedMute) return true;
    this.userMuted = !this.userMuted;
    safeStorage.set('bb_muted', this.userMuted ? '1' : '0');
    this.syncGain();
    if (!this.userMuted) this.unlock();
    return this.userMuted;
  }

  suspendForAd() {
    this.adSuspended = true;
    this.syncGain();
  }

  resumeAfterAd() {
    this.adSuspended = false;
    this.syncGain();
  }

  syncGain() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const target = this.isMuted ? 0 : 1;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(target, now, 0.02);
    if (this.isMuted && this.ctx.state === 'running') {
      // keep silent instantaneously
    } else if (!this.isMuted && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setBgmMode(mode) {
    this.bgmMode = mode;
  }

  duck(durationMs = 350) {
    if (!this.ctx || !this.bgmGain) return;
    const now = this.ctx.currentTime;
    this.duckUntil = now + durationMs / 1000;
    this.bgmGain.gain.cancelScheduledValues(now);
    this.bgmGain.gain.setTargetAtTime(0.06, now, 0.02);
    this.bgmGain.gain.setTargetAtTime(0.24, this.duckUntil, 0.14);
  }

  // Decoupled tactile feedback (works even when SFX muted!)
  haptic(kind) {
    if (typeof navigator === 'undefined' || !navigator.vibrate) return;
    try {
      const patterns = {
        tick: 8,
        place: 16,
        hit: 10,
        chomp: [14, 18, 22],
        parry: [24, 15, 45],
        fusion: [18, 25, 24, 25, 55],
        shatter: [20, 12, 32],
        hurt: [40, 30, 40],
        boss: [35, 30, 50, 30, 75]
      };
      navigator.vibrate(patterns[kind] || 10);
    } catch {
      // ignore unsupported browsers
    }
  }

  startBgm() {
    if (this.bgmTimer) return;
    // Playful upbeat backyard marimba + bass groove (~126 BPM patio, ~148 BPM boss)
    const patioMel = [523.25, 0, 659.25, 783.99, 0, 659.25, 587.33, 659.25, 523.25, 0, 440.0, 523.25, 659.25, 0, 587.33, 0];
    const patioBass = [130.81, 0, 0, 196.0, 146.83, 0, 0, 196.0, 110.0, 0, 0, 164.81, 174.61, 0, 196.0, 0];
    const bossMel = [329.63, 329.63, 392.0, 440.0, 466.16, 440.0, 392.0, 329.63, 293.66, 329.63, 392.0, 523.25, 493.88, 440.0, 392.0, 329.63];
    const bossBass = [110.0, 110.0, 130.81, 110.0, 146.83, 146.83, 130.81, 110.0, 98.0, 98.0, 110.0, 130.81, 123.47, 110.0, 98.0, 110.0];

    const stepTick = () => {
      if (!this.ctx || this.isMuted) {
        this.bgmTimer = setTimeout(stepTick, 240);
        return;
      }
      const isBoss = this.bgmMode === 'boss';
      const isShop = this.bgmMode === 'shop';
      const stepMs = isBoss ? 145 : (isShop ? 210 : 175);
      const idx = this.bgmStep % 16;
      const now = this.ctx.currentTime;

      const mel = isBoss ? bossMel[idx] : patioMel[idx];
      const bass = isBoss ? bossBass[idx] : patioBass[idx];

      if (mel > 0 && (!isShop || idx % 2 === 0)) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = isBoss ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(mel, now);
        g.gain.setValueAtTime(isBoss ? 0.14 : 0.19, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + (isBoss ? 0.12 : 0.17));

        if (isBoss) {
          const f = this.ctx.createBiquadFilter();
          f.type = 'lowpass';
          f.frequency.setValueAtTime(1400, now);
          osc.connect(f);
          f.connect(g);
        } else {
          osc.connect(g);
        }
        g.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.19);
      }

      if (bass > 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(bass, now);
        g.gain.setValueAtTime(isBoss ? 0.32 : 0.25, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(g);
        g.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.24);
      }

      // Soft woodblock/hat percussion on offbeats
      if (idx % 4 === 2 && !isShop) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(isBoss ? 920 : 1240, now);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.03);
        g.gain.setValueAtTime(0.08, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        osc.connect(g);
        g.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.045);
      }

      this.bgmStep++;
      this.bgmTimer = setTimeout(stepTick, stepMs);
    };
    this.bgmTimer = setTimeout(stepTick, 250);
  }

  // --- FOLEY SFX LIBRARY ---
  play(name) {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const rand = 0.94 + Math.random() * 0.12;

    const tone = (type, f0, f1, dur, vol = 0.22, delay = 0) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0 * rand, now + delay);
      if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(25, f1 * rand), now + delay + dur);
      g.gain.setValueAtTime(vol, now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.01);
    };

    const noise = (filterType, freq, dur, vol = 0.18, delay = 0) => {
      if (!this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = filterType;
      f.frequency.setValueAtTime(freq, now + delay);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      src.connect(f);
      f.connect(g);
      g.connect(this.sfxGain);
      src.start(now + delay);
      src.stop(now + delay + dur + 0.02);
    };

    switch (name) {
      case 'needle':
        tone('triangle', 980, 380, 0.065, 0.12);
        break;
      case 'acorn':
        tone('sine', 640, 1280, 0.05, 0.12);
        tone('triangle', 1100, 520, 0.055, 0.08, 0.02);
        break;
      case 'egg':
        tone('sine', 320, 680, 0.08, 0.16);
        tone('triangle', 680, 240, 0.07, 0.12, 0.04);
        break;
      case 'fire':
        noise('bandpass', 520, 0.22, 0.24);
        tone('sawtooth', 180, 65, 0.18, 0.16);
        break;
      case 'water':
        noise('bandpass', 1850, 0.12, 0.12);
        tone('sine', 420, 620, 0.09, 0.07);
        break;
      case 'frost':
        tone('sine', 1320, 1760, 0.09, 0.12);
        tone('triangle', 1980, 1480, 0.11, 0.08, 0.03);
        break;
      case 'chomp':
        tone('sawtooth', 260, 82, 0.12, 0.22);
        noise('lowpass', 900, 0.09, 0.2);
        break;
      case 'boing':
        tone('sine', 210, 560, 0.14, 0.22);
        tone('sine', 560, 320, 0.12, 0.14, 0.07);
        break;
      case 'hit':
        tone('triangle', 260, 95, 0.055, 0.11);
        break;
      case 'pop':
        tone('sine', 360, 740, 0.08, 0.16);
        break;
      case 'coin':
        tone('sine', 987.77, 987.77, 0.06, 0.14);
        tone('sine', 1318.51, 1318.51, 0.12, 0.15, 0.05);
        break;
      case 'shatter':
        this.duck(200);
        tone('triangle', 2100, 900, 0.15, 0.19);
        tone('sine', 1650, 2400, 0.12, 0.15, 0.03);
        noise('highpass', 3200, 0.18, 0.22);
        break;
      case 'steam':
        noise('bandpass', 2400, 0.24, 0.2);
        tone('sine', 320, 140, 0.15, 0.12);
        break;
      case 'parry':
        this.duck(320);
        tone('triangle', 520, 1040, 0.12, 0.28);
        tone('sine', 1560, 1180, 0.24, 0.22, 0.03);
        tone('sawtooth', 140, 55, 0.22, 0.22);
        break;
      case 'parryEmpty':
        tone('triangle', 260, 440, 0.12, 0.18);
        break;
      case 'place':
        tone('sine', 340, 580, 0.1, 0.2);
        break;
      case 'upgrade':
        tone('triangle', 523.25, 523.25, 0.09, 0.2, 0);
        tone('triangle', 659.25, 659.25, 0.09, 0.2, 0.07);
        tone('triangle', 783.99, 1046.5, 0.18, 0.24, 0.14);
        break;
      case 'fusion':
        this.duck(650);
        tone('triangle', 523.25, 523.25, 0.12, 0.25, 0);
        tone('triangle', 659.25, 659.25, 0.12, 0.25, 0.08);
        tone('triangle', 783.99, 783.99, 0.14, 0.26, 0.16);
        tone('sawtooth', 1046.5, 1174.66, 0.36, 0.22, 0.24);
        noise('highpass', 2600, 0.25, 0.14, 0.22);
        break;
      case 'hurt':
        tone('sawtooth', 175, 70, 0.22, 0.28);
        noise('lowpass', 600, 0.14, 0.18);
        break;
      case 'bossAlarm':
        this.duck(700);
        tone('sawtooth', 320, 480, 0.24, 0.22, 0);
        tone('sawtooth', 320, 520, 0.28, 0.24, 0.28);
        break;
      case 'bossEject':
        this.duck(900);
        tone('sine', 240, 1450, 0.55, 0.25, 0);
        tone('triangle', 523.25, 1046.5, 0.4, 0.25, 0.35);
        break;
      case 'gag':
        tone('sine', 480, 920, 0.1, 0.18, 0);
        tone('sine', 920, 620, 0.12, 0.16, 0.09);
        break;
      case 'waveClear':
        this.duck(450);
        tone('triangle', 523.25, 523.25, 0.1, 0.2, 0);
        tone('triangle', 659.25, 659.25, 0.1, 0.2, 0.09);
        tone('triangle', 783.99, 783.99, 0.12, 0.22, 0.18);
        tone('triangle', 1046.5, 1046.5, 0.28, 0.24, 0.28);
        break;
    }
  }
}

export const sound = new SoundEngine();
