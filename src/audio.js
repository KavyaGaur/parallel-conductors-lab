// Procedural Foley Audio Engine powered by sfx-skill exported assets.
// Unlocks cleanly on first user gesture; uses round-robin variants and smooth
// gain ramping for the 50/100 Hz step-down transformer hum loop.

const SOUND_FILES = {
  switch_press: ["public/sfx/sfx/switch_press_01.mp3", "public/sfx/sfx/switch_press_02.mp3"],
  switch_release: ["public/sfx/sfx/switch_release_01.mp3", "public/sfx/sfx/switch_release_02.mp3"],
  toggle_flip: ["public/sfx/sfx/toggle_flip_01.mp3", "public/sfx/sfx/toggle_flip_02.mp3"],
  foil_crinkle: ["public/sfx/sfx/foil_crinkle_01.mp3", "public/sfx/sfx/foil_crinkle_02.mp3"],
  transformer_hum: ["public/sfx/sfx/transformer_hum_01.wav"],
};

export class LabAudioEngine {
  constructor() {
    this.ctx = null;
    this.buffers = new Map();
    this.variantIndex = new Map();
    this.loadingPromise = null;
    this.muted = false;

    this.humSource = null;
    this.humGain = null;
    this.lastCrinkleTime = 0;
  }

  async unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      try {
        await this.ctx.resume();
      } catch {
        // Browser may still block until direct user interaction
      }
    }
    if (!this.loadingPromise) {
      this.loadingPromise = this._preloadAll();
    }
    await this.loadingPromise;
  }

  async _preloadAll() {
    const entries = Object.entries(SOUND_FILES);
    await Promise.all(
      entries.map(async ([id, paths]) => {
        const list = [];
        for (const path of paths) {
          try {
            const res = await fetch(path);
            if (!res.ok) continue;
            const buf = await res.arrayBuffer();
            const decoded = await this.ctx.decodeAudioData(buf);
            list.push(decoded);
          } catch {
            // Silently ignore missing audio file so simulation keeps running
          }
        }
        if (list.length) {
          this.buffers.set(id, list);
          this.variantIndex.set(id, 0);
        }
      }),
    );
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.humGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.humGain.gain.cancelScheduledValues(now);
      this.humGain.gain.setTargetAtTime(0, now, 0.04);
    }
  }

  _playOneShot(id, gain = 0.65, rate = 1.0) {
    if (this.muted || !this.ctx || this.ctx.state !== "running") return;
    const list = this.buffers.get(id);
    if (!list || list.length === 0) return;

    const idx = this.variantIndex.get(id) || 0;
    const buffer = list[idx % list.length];
    this.variantIndex.set(id, (idx + 1) % list.length);

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;

    const g = this.ctx.createGain();
    g.gain.value = gain;

    src.connect(g);
    g.connect(this.ctx.destination);
    src.start();
  }

  playSwitchPress() {
    this._playOneShot("switch_press", 0.72, 0.98 + Math.random() * 0.04);
  }

  playSwitchRelease() {
    this._playOneShot("switch_release", 0.58, 0.97 + Math.random() * 0.05);
  }

  playToggleFlip() {
    this._playOneShot("toggle_flip", 0.68, 0.98 + Math.random() * 0.04);
  }

  playFoilCrinkle(intensity = 0.4) {
    if (!this.ctx) return;
    const nowMs = performance.now();
    if (nowMs - this.lastCrinkleTime < 140) return;
    this.lastCrinkleTime = nowMs;

    const clamped = Math.min(Math.max(intensity, 0.12), 1.0);
    this._playOneShot("foil_crinkle", 0.16 + clamped * 0.24, 0.94 + Math.random() * 0.12);
  }

  updateTransformerHum(energized, currentLevelNorm = 0.5) {
    if (!this.ctx || this.ctx.state !== "running") return;

    if (!this.humSource && energized && !this.muted) {
      const list = this.buffers.get("transformer_hum");
      if (!list || list.length === 0) return;

      const src = this.ctx.createBufferSource();
      src.buffer = list[0];
      src.loop = true;

      const g = this.ctx.createGain();
      g.gain.value = 0.0;

      src.connect(g);
      g.connect(this.ctx.destination);
      src.start();

      this.humSource = src;
      this.humGain = g;
    }

    if (this.humGain) {
      const now = this.ctx.currentTime;
      const target = energized && !this.muted ? 0.09 + currentLevelNorm * 0.14 : 0.0;
      this.humGain.gain.cancelScheduledValues(now);
      this.humGain.gain.setTargetAtTime(target, now, energized ? 0.06 : 0.09);
    }
  }
}
