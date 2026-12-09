// Unified Web-Portal Platform Adapter: CrazyGames SDK v3 · Poki SDK v2 · itch.io / Standalone
// Strictly obeys portal QA rules:
// - Incognito-safe storage (never throws if localStorage is blocked)
// - Non-repeating gameplayStart / gameplayStop sequence
// - Respects ?muteAudio=true and CrazyGames sdk.game.settings.muteAudio
// - AdBlock-safe commercialBreak / rewardedBreak fallbacks
// - Zero external network calls on its own

const memoryStore = new Map();

export const safeStorage = {
  get(key, fallback = null) {
    try {
      const val = window.localStorage.getItem(key);
      return val === null ? fallback : val;
    } catch {
      return memoryStore.has(key) ? memoryStore.get(key) : fallback;
    }
  },
  set(key, value) {
    try {
      window.localStorage.setItem(key, String(value));
    } catch {
      memoryStore.set(key, String(value));
    }
  }
};

class PlatformBridge {
  constructor() {
    this.provider = 'standalone';
    this.isGameplayActive = false;
    this.forcedMute = false;
    this.initialized = false;
    this.muteListeners = new Set();
    this.telemetry = {
      startedAt: Date.now(),
      firstInputAt: null,
      firstFusionAt: null,
      fusionsCount: 0,
      parriesCount: 0,
      killsCount: 0,
      bestWave: 1,
      bossDefeated: false,
      restarts: 0,
      gagClicks: 0,
      events: []
    };
  }

  async init() {
    if (this.initialized) return;
    this.initialized = true;

    // Check CrazyGames QA query params (?muteAudio=true)
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('muteAudio') === 'true') {
        this.setForcedMute(true);
      }
    } catch {
      // ignore invalid URL environments
    }

    // 1. CrazyGames SDK v3
    if (window.CrazyGames && window.CrazyGames.SDK) {
      this.provider = 'crazygames';
      try {
        await window.CrazyGames.SDK.init();
        const settings = window.CrazyGames.SDK.game?.settings;
        if (settings && settings.muteAudio) {
          this.setForcedMute(true);
        }
        window.CrazyGames.SDK.game?.addSettingsChangeListener?.((newSettings) => {
          if (typeof newSettings?.muteAudio === 'boolean') {
            this.setForcedMute(newSettings.muteAudio);
          }
        });
      } catch {
        // Adblock or local harness fallback — keep playable
      }
      return;
    }

    // 2. Poki SDK v2
    if (window.PokiSDK) {
      this.provider = 'poki';
      try {
        await window.PokiSDK.init();
      } catch {
        // Proceed anyway per Poki QA guidelines
      }
      return;
    }

    this.provider = 'standalone';
  }

  loadingFinished() {
    try {
      if (this.provider === 'poki' && window.PokiSDK?.gameLoadingFinished) {
        window.PokiSDK.gameLoadingFinished();
      }
    } catch {
      // ignore
    }
  }

  getSdkLocale() {
    try {
      if (this.provider === 'crazygames') {
        return window.CrazyGames?.SDK?.user?.systemInfo?.countryCode === 'ES' ? 'es' : null;
      }
    } catch {
      // ignore
    }
    return null;
  }

  setForcedMute(flag) {
    this.forcedMute = !!flag;
    for (const fn of this.muteListeners) {
      try { fn(this.forcedMute); } catch { /* ignore */ }
    }
  }

  onForcedMuteChange(fn) {
    this.muteListeners.add(fn);
    return () => this.muteListeners.delete(fn);
  }

  gameplayStart() {
    if (this.isGameplayActive) return;
    this.isGameplayActive = true;
    if (!this.telemetry.firstInputAt) {
      this.telemetry.firstInputAt = Date.now();
    }
    try {
      if (this.provider === 'crazygames') {
        window.CrazyGames?.SDK?.game?.gameplayStart?.();
      } else if (this.provider === 'poki') {
        window.PokiSDK?.gameplayStart?.();
      }
    } catch {
      // ignore
    }
  }

  gameplayStop() {
    if (!this.isGameplayActive) return;
    this.isGameplayActive = false;
    try {
      if (this.provider === 'crazygames') {
        window.CrazyGames?.SDK?.game?.gameplayStop?.();
      } else if (this.provider === 'poki') {
        window.PokiSDK?.gameplayStop?.();
      }
    } catch {
      // ignore
    }
  }

  happytime() {
    try {
      if (this.provider === 'crazygames') {
        window.CrazyGames?.SDK?.game?.happytime?.();
      }
    } catch {
      // ignore
    }
  }

  async commercialBreak(onPauseAudio, onResumeAudio) {
    this.gameplayStop();
    onPauseAudio?.();
    try {
      if (this.provider === 'crazygames' && window.CrazyGames?.SDK?.ad?.requestAd) {
        await new Promise((resolve) => {
          window.CrazyGames.SDK.ad.requestAd('midgame', {
            adFinished: () => resolve(),
            adError: () => resolve()
          });
        });
      } else if (this.provider === 'poki' && window.PokiSDK?.commercialBreak) {
        await window.PokiSDK.commercialBreak();
      }
    } catch {
      // AdBlock or local fallback
    } finally {
      onResumeAudio?.();
    }
  }

  async rewardedBreak(onPauseAudio, onResumeAudio) {
    this.gameplayStop();
    onPauseAudio?.();
    let rewarded = true;
    try {
      if (this.provider === 'crazygames' && window.CrazyGames?.SDK?.ad?.requestAd) {
        rewarded = await new Promise((resolve) => {
          window.CrazyGames.SDK.ad.requestAd('rewarded', {
            adFinished: () => resolve(true),
            adError: () => resolve(false)
          });
        });
      } else if (this.provider === 'poki' && window.PokiSDK?.rewardedBreak) {
        rewarded = await window.PokiSDK.rewardedBreak();
      }
    } catch {
      rewarded = false;
    } finally {
      onResumeAudio?.();
    }
    return rewarded;
  }

  track(name, data = {}) {
    const elapsedSec = Math.round((Date.now() - this.telemetry.startedAt) / 1000);
    this.telemetry.events.push({ t: elapsedSec, name, ...data });
    if (this.telemetry.events.length > 120) this.telemetry.events.shift();

    if (name === 'fusion') {
      this.telemetry.fusionsCount += 1;
      if (this.telemetry.firstFusionAt === null) {
        this.telemetry.firstFusionAt = elapsedSec;
      }
    } else if (name === 'parry') {
      this.telemetry.parriesCount += 1;
    } else if (name === 'kill') {
      this.telemetry.killsCount += 1;
    } else if (name === 'wave') {
      this.telemetry.bestWave = Math.max(this.telemetry.bestWave, data.wave || 1);
    } else if (name === 'boss_defeat') {
      this.telemetry.bossDefeated = true;
    } else if (name === 'restart') {
      this.telemetry.restarts += 1;
    } else if (name === 'gag') {
      this.telemetry.gagClicks += 1;
    }

    window.__BLOOM_TELEMETRY__ = this.getSummary();
  }

  getSummary() {
    const durationSec = Math.max(1, Math.round((Date.now() - this.telemetry.startedAt) / 1000));
    return {
      provider: this.provider,
      durationSec,
      bestWave: this.telemetry.bestWave,
      fusionsCount: this.telemetry.fusionsCount,
      firstFusionSec: this.telemetry.firstFusionAt,
      parriesCount: this.telemetry.parriesCount,
      killsCount: this.telemetry.killsCount,
      bossDefeated: this.telemetry.bossDefeated,
      restarts: this.telemetry.restarts,
      gagClicks: this.telemetry.gagClicks
    };
  }
}

export const platform = new PlatformBridge();
