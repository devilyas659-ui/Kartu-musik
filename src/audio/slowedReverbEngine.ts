import type { AudioSettings, TrackPreset } from '../types/card';

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Generates a smooth stereo hall/cathedral impulse response buffer
 * for authentic slowed & reverb spacious decay.
 */
export function createReverbImpulse(
  ctx: BaseAudioContext,
  durationSec = 3.8,
  decay = 2.6
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const impulse = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const channelData = impulse.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const env = Math.pow(1 - t, decay);
      // Gentle one-pole lowpass smoothing so reverb tail sounds lush, never harsh
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28;
      // Soft attack envelope over first 25ms
      const attack = Math.min(1, i / (sampleRate * 0.025));
      channelData[i] = last * env * attack * 0.9;
    }
  }
  return impulse;
}

/**
 * Generates a subtle vinyl/soft rain ambience noise buffer.
 */
export function createAmbienceBuffer(ctx: BaseAudioContext, durationSec = 4): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      // Occasional soft micro-crackle
      const crackle = Math.random() > 0.99965 ? (Math.random() * 2 - 1) * 0.14 : 0;
      data[i] = (b0 + b1 + b2) * 0.35 + crackle;
    }
  }
  return buffer;
}

export class SlowedReverbEngine {
  private ctx: AudioContext | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private warmthFilter: BiquadFilterNode | null = null;
  private bassFilter: BiquadFilterNode | null = null;
  private echoDelay: DelayNode | null = null;
  private echoFeedback: GainNode | null = null;
  private echoWetGain: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private mediaDest: MediaStreamAudioDestinationNode | null = null;

  private ambienceGain: GainNode | null = null;
  private ambienceSource: AudioBufferSourceNode | null = null;
  private ambienceBuffer: AudioBuffer | null = null;

  private customBuffer: AudioBuffer | null = null;
  private customSource: AudioBufferSourceNode | null = null;
  private customOffset = 0;
  private customStartCtxTime = 0;
  private loopEnabled = true;
  private onTrackEnded: (() => void) | null = null;

  private activeTrack: TrackPreset | null = null;
  private settings: AudioSettings;
  private isPlaying = false;
  private currentTimeSec = 0;
  private lastTickMs = 0;

  private schedulerTimer: number | null = null;
  private nextChordTime = 0;
  private chordIndex = 0;
  private freqBins: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(32));
  private timeDomainBins: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(64));

  constructor(initialSettings: AudioSettings) {
    this.settings = { ...initialSettings };
  }

  private ensureContext(): AudioContext {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    const bassFilter = ctx.createBiquadFilter();
    bassFilter.type = 'lowshelf';
    bassFilter.frequency.value = 140;
    bassFilter.gain.value = 0;

    const warmthFilter = ctx.createBiquadFilter();
    warmthFilter.type = 'lowpass';
    warmthFilter.Q.value = 0.65;

    const dryGain = ctx.createGain();
    const wetGain = ctx.createGain();

    const convolver = ctx.createConvolver();
    convolver.buffer = createReverbImpulse(ctx, 4.0, 2.5);

    const echoDelay = ctx.createDelay(1.5);
    echoDelay.delayTime.value = 0.36;
    const echoFeedback = ctx.createGain();
    echoFeedback.gain.value = 0.32;
    const echoWetGain = ctx.createGain();
    echoWetGain.gain.value = 0;
    echoDelay.connect(echoFeedback);
    echoFeedback.connect(echoDelay);
    echoDelay.connect(echoWetGain);

    const masterGain = ctx.createGain();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 64;
    analyser.smoothingTimeConstant = 0.84;

    const mediaDest = ctx.createMediaStreamDestination();

    // Signal flow: source -> bassFilter -> warmthFilter -> (dry + reverb + echo) -> masterGain -> analyser -> destination & mediaDest
    bassFilter.connect(warmthFilter);
    warmthFilter.connect(dryGain);
    warmthFilter.connect(convolver);
    warmthFilter.connect(echoDelay);
    convolver.connect(wetGain);

    dryGain.connect(masterGain);
    wetGain.connect(masterGain);
    echoWetGain.connect(masterGain);

    masterGain.connect(analyser);
    analyser.connect(ctx.destination);
    masterGain.connect(mediaDest);

    // Subtle ambience noise layer
    const ambienceGain = ctx.createGain();
    ambienceGain.gain.value = 0;
    ambienceGain.connect(masterGain);
    this.ambienceBuffer = createAmbienceBuffer(ctx, 4.5);

    this.bassFilter = bassFilter;
    this.warmthFilter = warmthFilter;
    this.dryGain = dryGain;
    this.wetGain = wetGain;
    this.convolver = convolver;
    this.echoDelay = echoDelay;
    this.echoFeedback = echoFeedback;
    this.echoWetGain = echoWetGain;
    this.masterGain = masterGain;
    this.analyser = analyser;
    this.mediaDest = mediaDest;
    this.ambienceGain = ambienceGain;
    this.freqBins = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    this.timeDomainBins = new Uint8Array(new ArrayBuffer(analyser.fftSize));

    this.applyAudioSettings(this.settings);
    return ctx;
  }

  public setLoop(enabled: boolean) {
    this.loopEnabled = enabled;
    if (this.customSource) {
      this.customSource.loop = enabled;
    }
  }

  public setOnTrackEnded(cb: (() => void) | null) {
    this.onTrackEnded = cb;
  }

  public getMediaStream(): MediaStream | null {
    const ctx = this.ensureContext();
    void ctx;
    return this.mediaDest ? this.mediaDest.stream : null;
  }

  public setTrack(track: TrackPreset) {
    this.activeTrack = track;
    if (!this.customBuffer) {
      this.currentTimeSec = 0;
      this.chordIndex = 0;
    }
  }

  public async loadCustomAudioFile(file: File): Promise<{ duration: number }> {
    const ctx = this.ensureContext();
    const arrayBuffer = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    this.stopCustomSource();
    this.customBuffer = decoded;
    this.customOffset = 0;
    this.currentTimeSec = 0;
    if (this.isPlaying) {
      this.startCustomSource(0);
    }
    return { duration: decoded.duration };
  }

  public clearCustomAudio() {
    this.stopCustomSource();
    this.customBuffer = null;
    this.customOffset = 0;
    this.currentTimeSec = 0;
    this.chordIndex = 0;
    if (this.isPlaying && this.ctx) {
      this.lastTickMs = performance.now();
      this.nextChordTime = this.ctx.currentTime + 0.05;
      this.startSynthScheduler();
    }
  }

  public hasCustomAudio(): boolean {
    return this.customBuffer !== null;
  }

  public getCustomBuffer(): AudioBuffer | null {
    return this.customBuffer;
  }

  public getCustomOriginalDuration(): number | null {
    return this.customBuffer ? this.customBuffer.duration : null;
  }

  public getDuration(): number {
    if (this.customBuffer) {
      return this.customBuffer.duration / Math.max(0.5, this.settings.speed);
    }
    if (this.activeTrack) {
      return this.activeTrack.durationSec / Math.max(0.5, this.settings.speed);
    }
    return 180;
  }

  public getCurrentTime(): number {
    if (!this.isPlaying) return this.currentTimeSec;
    if (this.customBuffer && this.ctx) {
      const elapsedBufferSec =
        (this.ctx.currentTime - this.customStartCtxTime) * this.settings.speed;
      const bufPos = (this.customOffset + elapsedBufferSec) % this.customBuffer.duration;
      this.currentTimeSec = bufPos / Math.max(0.5, this.settings.speed);
      return this.currentTimeSec;
    }
    const now = performance.now();
    const delta = (now - this.lastTickMs) / 1000;
    this.lastTickMs = now;
    const total = this.getDuration();
    this.currentTimeSec = (this.currentTimeSec + delta) % Math.max(1, total);
    return this.currentTimeSec;
  }

  public seek(displaySeconds: number) {
    const duration = this.getDuration();
    const clamped = Math.max(0, Math.min(duration, displaySeconds));
    this.currentTimeSec = clamped;
    this.lastTickMs = performance.now();

    if (this.customBuffer) {
      const bufferOffset = clamped * this.settings.speed;
      this.customOffset = Math.min(this.customBuffer.duration - 0.05, Math.max(0, bufferOffset));
      if (this.isPlaying) {
        this.startCustomSource(this.customOffset);
      }
    }
  }

  public applyAudioSettings(next: AudioSettings) {
    const prevSpeed = this.settings.speed;
    this.settings = { ...next };

    if (!this.ctx || !this.dryGain || !this.wetGain || !this.warmthFilter || !this.masterGain || !this.ambienceGain) {
      return;
    }

    const now = this.ctx.currentTime;
    const reverbRatio = Math.max(0, Math.min(1, next.reverb / 100));
    this.dryGain.gain.setTargetAtTime(1 - reverbRatio * 0.52, now, 0.04);
    this.wetGain.gain.setTargetAtTime(reverbRatio * 1.15, now, 0.04);

    // Bass Boost lowshelf filter (0 to +12 dB)
    if (this.bassFilter) {
      const bassDb = Math.max(0, Math.min(12, next.bassBoost ?? 0));
      this.bassFilter.gain.setTargetAtTime(bassDb, now, 0.04);
    }

    // Damped Tape Echo
    if (this.echoWetGain && this.echoDelay && this.echoFeedback) {
      const echoNorm = Math.max(0, Math.min(1, (next.echo ?? 0) / 100));
      this.echoWetGain.gain.setTargetAtTime(echoNorm * 0.44, now, 0.05);
      this.echoFeedback.gain.setTargetAtTime(0.18 + echoNorm * 0.34, now, 0.05);
      const delaySec = Math.max(0.22, Math.min(0.65, 0.32 / Math.max(0.65, next.speed)));
      this.echoDelay.delayTime.setTargetAtTime(delaySec, now, 0.08);
    }

    // Map warmth (0..100) inversely to lowpass cutoff (14500Hz down to 1050Hz)
    const warmthNorm = Math.max(0, Math.min(1, next.warmth / 100));
    const cutoff = 14500 * Math.pow(0.08, warmthNorm);
    this.warmthFilter.frequency.setTargetAtTime(Math.max(900, cutoff), now, 0.05);

    const vol = Math.max(0, Math.min(1, next.volume / 100));
    this.masterGain.gain.setTargetAtTime(vol * 0.85, now, 0.04);

    const rain = Math.max(0, Math.min(1, next.rainTexture / 100));
    this.ambienceGain.gain.setTargetAtTime(this.isPlaying ? rain * 0.24 : 0, now, 0.08);

    // Update live playbackRate on custom audio source smoothly
    if (this.customSource && this.customBuffer) {
      // Preserve offset accurately before rate changes
      const elapsed = (now - this.customStartCtxTime) * prevSpeed;
      this.customOffset = (this.customOffset + elapsed) % this.customBuffer.duration;
      this.customStartCtxTime = now;
      this.customSource.playbackRate.setTargetAtTime(next.speed, now, 0.04);
    }
  }

  public play() {
    const ctx = this.ensureContext();
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.lastTickMs = performance.now();

    this.startAmbienceLoop();
    this.applyAudioSettings(this.settings);

    if (this.customBuffer) {
      this.startCustomSource(this.customOffset);
    } else {
      this.nextChordTime = ctx.currentTime + 0.05;
      this.startSynthScheduler();
    }
  }

  public pause() {
    if (!this.isPlaying) return;
    this.getCurrentTime();
    this.isPlaying = false;

    if (this.customBuffer && this.ctx) {
      const elapsed = (this.ctx.currentTime - this.customStartCtxTime) * this.settings.speed;
      this.customOffset = (this.customOffset + elapsed) % this.customBuffer.duration;
    }

    this.stopCustomSource();
    this.stopSynthScheduler();
    this.stopAmbienceLoop();
  }

  public getVisualizerBars(barCount = 16): number[] {
    if (!this.analyser || !this.isPlaying) {
      return new Array(barCount).fill(0.08);
    }
    this.analyser.getByteFrequencyData(this.freqBins);
    const bars: number[] = [];
    const usable = Math.min(20, this.freqBins.length);
    for (let i = 0; i < barCount; i++) {
      const binIdx = Math.floor((i / barCount) * usable);
      const val = (this.freqBins[binIdx] ?? 0) / 255;
      bars.push(Math.max(0.08, Math.min(1, val * 1.15)));
    }
    return bars;
  }

  public getAudioEnergy(): number {
    if (!this.analyser || !this.isPlaying) return 0;
    this.analyser.getByteFrequencyData(this.freqBins);
    let sum = 0;
    const count = Math.min(18, this.freqBins.length);
    for (let i = 0; i < count; i++) {
      sum += this.freqBins[i] ?? 0;
    }
    return count > 0 ? Math.min(1, sum / (count * 255) * 1.55) : 0;
  }

  public getWaveformSamples(sampleCount = 48): number[] {
    if (!this.analyser || !this.isPlaying) {
      return new Array(sampleCount).fill(0);
    }
    this.analyser.getByteTimeDomainData(this.timeDomainBins);
    const out: number[] = [];
    for (let i = 0; i < sampleCount; i++) {
      const idx = Math.floor((i / sampleCount) * this.timeDomainBins.length);
      const raw = ((this.timeDomainBins[idx] ?? 128) - 128) / 128;
      out.push(Math.max(-1, Math.min(1, raw * 1.8)));
    }
    return out;
  }

  private startAmbienceLoop() {
    if (!this.ctx || !this.ambienceBuffer || !this.ambienceGain) return;
    this.stopAmbienceLoop();
    const src = this.ctx.createBufferSource();
    src.buffer = this.ambienceBuffer;
    src.loop = true;
    src.connect(this.ambienceGain);
    src.start();
    this.ambienceSource = src;
  }

  private stopAmbienceLoop() {
    if (this.ambienceSource) {
      try {
        this.ambienceSource.stop();
        this.ambienceSource.disconnect();
      } catch {
        // Ignore already stopped source
      }
      this.ambienceSource = null;
    }
  }

  private startCustomSource(offsetSec: number) {
    const dest = this.bassFilter ?? this.warmthFilter;
    if (!this.ctx || !this.customBuffer || !dest) return;
    this.stopCustomSource();
    const src = this.ctx.createBufferSource();
    src.buffer = this.customBuffer;
    src.loop = this.loopEnabled;
    src.playbackRate.value = this.settings.speed;
    src.connect(dest);
    const safeOffset = Math.max(0, offsetSec % this.customBuffer.duration);
    src.onended = () => {
      if (this.customSource === src && this.isPlaying && !this.loopEnabled) {
        this.onTrackEnded?.();
      }
    };
    src.start(0, safeOffset);
    this.customOffset = safeOffset;
    this.customStartCtxTime = this.ctx.currentTime;
    this.customSource = src;
  }

  private stopCustomSource() {
    if (this.customSource) {
      const old = this.customSource;
      this.customSource = null;
      old.onended = null;
      try {
        old.stop();
        old.disconnect();
      } catch {
        // Ignore already stopped source
      }
    }
  }

  private startSynthScheduler() {
    this.stopSynthScheduler();
    this.schedulerTimer = window.setInterval(() => {
      if (!this.isPlaying || !this.ctx || this.customBuffer || !this.activeTrack) return;
      const lookahead = 0.25;
      while (this.nextChordTime < this.ctx.currentTime + lookahead) {
        this.scheduleChordMeasure(this.nextChordTime);
        const effectiveBpm = this.activeTrack.bpm * Math.max(0.55, this.settings.speed);
        const measureDuration = (60 / effectiveBpm) * 4;
        this.nextChordTime += measureDuration;
      }
    }, 90);
  }

  private stopSynthScheduler() {
    if (this.schedulerTimer !== null) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  private scheduleChordMeasure(startTime: number) {
    if (!this.ctx || !this.warmthFilter || !this.activeTrack) return;
    const chords = this.activeTrack.chords;
    const chord = chords[this.chordIndex % chords.length];
    this.chordIndex = (this.chordIndex + 1) % chords.length;

    const speed = Math.max(0.55, this.settings.speed);
    // Tape-style pitch shift matching slowed speed!
    const pitchRatio = speed;
    const effectiveBpm = this.activeTrack.bpm * speed;
    const beatSec = 60 / effectiveBpm;
    const measureSec = beatSec * 4;

    // 1. Warm sub-bass note
    this.triggerVoice(
      midiToFreq(chord.bass) * pitchRatio,
      startTime,
      measureSec * 0.96,
      'sine',
      0.24,
      0.14
    );

    // 2. Rhodes-like dreamy chord voicing (gentle staggered strum)
    chord.notes.forEach((midi, idx) => {
      const freq = midiToFreq(midi) * pitchRatio;
      const strumOffset = idx * 0.045;
      this.triggerVoice(
        freq,
        startTime + strumOffset,
        measureSec * 0.92,
        'triangle',
        0.095,
        0.18
      );
      // Soft sine harmonic shimmer one octave up at whisper level
      this.triggerVoice(
        freq * 2,
        startTime + strumOffset + 0.02,
        measureSec * 0.65,
        'sine',
        0.02,
        0.24
      );
    });

    // 3. Delicate sparse bell-piano melody
    chord.melody.forEach((midi, step) => {
      const noteStart = startTime + step * beatSec + 0.08;
      const freq = midiToFreq(midi) * pitchRatio;
      this.triggerVoice(freq, noteStart, beatSec * 1.45, 'sine', 0.068, 0.03);
    });
  }

  private triggerVoice(
    freq: number,
    startTime: number,
    duration: number,
    type: OscillatorType,
    peakGain: number,
    attackSec: number
  ) {
    const dest = this.bassFilter ?? this.warmthFilter;
    if (!this.ctx || !dest) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    osc.type = type;
    // Slight tape-wow detune for nostalgic lo-fi warmth
    const detuneCents = (Math.random() - 0.5) * 7;
    osc.frequency.setValueAtTime(freq, startTime);
    osc.detune.setValueAtTime(detuneCents, startTime);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.exponentialRampToValueAtTime(Math.max(0.001, peakGain), startTime + attackSec);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(env);
    env.connect(dest);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.06);
  }

  public dispose() {
    this.pause();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
