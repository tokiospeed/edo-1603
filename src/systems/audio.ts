/* ------------------------------------------------------------------
   EDO 1603 — original soundscape
   Everything is synthesised: filtered noise for wind, water and
   footsteps, resonant wooden knocks for gates and carts, struck
   partials for the temple bell, and simple FM chirps for birds.
   No samples, no music, no autoplay.
-------------------------------------------------------------------*/

export type SoundProfile = 'overview' | 'castle' | 'market' | 'canal' | 'temple' | 'rural';

export interface AudioSettings {
  enabled: boolean;
  muted: boolean;
  ambient: number;
  effects: number;
}

const PROFILES: Record<SoundProfile, Record<string, number>> = {
  overview: { wind: 0.5, water: 0.28, crowd: 0.35, birds: 0.4, creak: 0.3, bell: 0.08 },
  castle: { wind: 0.62, water: 0.16, crowd: 0.2, birds: 0.3, creak: 0.55, bell: 0.1 },
  market: { wind: 0.3, water: 0.2, crowd: 0.72, birds: 0.22, creak: 0.55, bell: 0.04 },
  canal: { wind: 0.34, water: 0.85, crowd: 0.35, birds: 0.3, creak: 0.6, bell: 0.05 },
  temple: { wind: 0.7, water: 0.14, crowd: 0.18, birds: 0.5, creak: 0.35, bell: 0.55 },
  rural: { wind: 0.78, water: 0.3, crowd: 0.12, birds: 0.75, creak: 0.2, bell: 0.12 },
};

export class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambientBus: GainNode | null = null;
  private fxBus: GainNode | null = null;
  private layers: Record<string, GainNode> = {};
  private noiseBuffer: AudioBuffer | null = null;
  private started = false;
  private profile: SoundProfile = 'overview';
  private nextBird = 0;
  private nextCreak = 0;
  private nextStep = 0;
  private nextBell = 0;
  private settings: AudioSettings = { enabled: false, muted: false, ambient: 0.6, effects: 0.7 };

  get isReady() {
    return this.started;
  }

  /* read-only handles for diagnostics and automated inspection */
  get enabled() {
    return this.settings.enabled;
  }
  get muted() {
    return this.settings.muted;
  }
  get ambient() {
    return this.settings.ambient;
  }
  get effects() {
    return this.settings.effects;
  }
  get contextState() {
    return this.ctx ? this.ctx.state : null;
  }

  async enable() {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.build();
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.started = true;
    this.applySettings();
  }

  setSettings(s: Partial<AudioSettings>) {
    this.settings = { ...this.settings, ...s };
    this.applySettings();
  }

  getSettings(): AudioSettings {
    return { ...this.settings };
  }

  private build() {
    const ctx = this.ctx!;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);

    this.ambientBus = ctx.createGain();
    this.fxBus = ctx.createGain();
    this.ambientBus.connect(this.master);
    this.fxBus.connect(this.master);

    // noise source shared by the continuous layers
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      d[i] = last * 3.2 + white * 0.25;
    }
    this.noiseBuffer = buf;

    const mkNoise = (filterType: BiquadFilterType, freq: number, q: number) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = filterType;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = 0;
      src.connect(f).connect(g).connect(this.ambientBus!);
      src.start();
      return { gain: g, filter: f };
    };

    const wind = mkNoise('bandpass', 380, 0.7);
    this.layers.wind = wind.gain;
    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.06;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 170;
    windLfo.connect(windLfoGain).connect(wind.filter.frequency);
    windLfo.start();

    const water = mkNoise('bandpass', 1150, 0.85);
    this.layers.water = water.gain;
    const waterLfo = ctx.createOscillator();
    waterLfo.frequency.value = 0.19;
    const waterLfoGain = ctx.createGain();
    waterLfoGain.gain.value = 0.045;
    waterLfo.connect(waterLfoGain).connect(water.gain.gain);
    waterLfo.start();

    const crowd = mkNoise('bandpass', 620, 1.5);
    this.layers.crowd = crowd.gain;
    const crowdLfo = ctx.createOscillator();
    crowdLfo.frequency.value = 0.23;
    const crowdLfoGain = ctx.createGain();
    crowdLfoGain.gain.value = 0.04;
    crowdLfo.connect(crowdLfoGain).connect(crowd.gain.gain);
    crowdLfo.start();

    this.layers.birds = mkNoise('highpass', 2600, 0.6).gain;
    this.layers.creak = mkNoise('bandpass', 240, 6).gain;
    this.layers.bell = mkNoise('bandpass', 900, 2).gain;
  }

  setProfile(p: SoundProfile) {
    this.profile = p;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const mix = PROFILES[p];
    for (const key of Object.keys(this.layers)) {
      const g = this.layers[key];
      g.gain.cancelScheduledValues(t);
      g.gain.setTargetAtTime(mix[key] ?? 0, t, 1.6);
    }
  }

  private applySettings() {
    if (!this.ctx || !this.master || !this.ambientBus || !this.fxBus) return;
    const t = this.ctx.currentTime;
    const on = this.settings.enabled && !this.settings.muted;
    this.master.gain.setTargetAtTime(on ? 0.9 : 0, t, 0.4);
    this.ambientBus.gain.setTargetAtTime(this.settings.ambient, t, 0.3);
    this.fxBus.gain.setTargetAtTime(this.settings.effects, t, 0.3);
  }

  /* ---------------------- one-shot effects ---------------------- */

  private burst(
    freq: number,
    q: number,
    dur: number,
    gain: number,
    type: BiquadFilterType = 'bandpass',
  ) {
    if (!this.ctx || !this.fxBus || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.fxBus);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  private tone(freq: number, dur: number, gain: number, partials = 3, detune = 0) {
    if (!this.ctx || !this.fxBus) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(gain, t + 0.01);
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    out.connect(this.fxBus);
    for (let i = 0; i < partials; i++) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq * (i + 1) * (1 + detune * (i % 2 ? 1 : -1));
      const og = ctx.createGain();
      og.gain.value = 1 / (i + 1.6);
      o.connect(og).connect(out);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }

  /* -------------------------- scheduler -------------------------- */

  tick(dt: number, zoom: number) {
    if (!this.started || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const dense = Math.min(1, Math.max(0.18, zoom / 1.4));

    this.nextBird -= dt;
    if (this.nextBird <= 0) {
      this.nextBird = 1.8 + Math.random() * 5.5;
      const base = 2100 + Math.random() * 1500;
      this.tone(base, 0.16, 0.035 * (PROFILES[this.profile].birds + 0.3), 2);
      setTimeout(() => this.tone(base * 1.18, 0.12, 0.022, 2), 130);
    }

    this.nextCreak -= dt;
    if (this.nextCreak <= 0) {
      this.nextCreak = 1.6 + Math.random() * 5;
      this.burst(220 + Math.random() * 180, 9, 0.5, 0.05 * dense * (PROFILES[this.profile].creak + 0.3));
    }

    this.nextStep -= dt;
    if (this.nextStep <= 0) {
      this.nextStep = 0.34 + Math.random() * 0.9;
      this.burst(160 + Math.random() * 120, 2.4, 0.1, 0.035 * dense * (PROFILES[this.profile].crowd + 0.25));
    }

    this.nextBell -= dt;
    if (this.nextBell <= 0) {
      this.nextBell = 22 + Math.random() * 55;
      if (PROFILES[this.profile].bell > 0.2) {
        this.tone(118, 7.5, 0.05, 4, 0.006);
        this.tone(236, 5.2, 0.022, 3, 0.004);
      }
    }
    void now;
  }

  dispose() {
    this.ctx?.close();
    this.ctx = null;
    this.started = false;
  }
}
