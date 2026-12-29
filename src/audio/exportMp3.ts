import { Mp3Encoder } from '@breezystack/lamejs';
import type { AudioSettings, TrackPreset } from '../types/card';
import {
  createAmbienceBuffer,
  createReverbImpulse,
  midiToFreq,
} from './slowedReverbEngine';

export interface ParsedAudioMeta {
  title: string;
  artist?: string;
}

/**
 * Extracts a clean song title and optional artist from an uploaded audio filename.
 * Example: "kumo - drifting_june.mp3" -> { artist: "kumo", title: "drifting june" }
 */
export function parseAudioFilename(filename: string): ParsedAudioMeta {
  const withoutExt = filename.replace(/\.[^/.]+$/, '').trim();
  const normalized = withoutExt.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();

  if (normalized.includes(' - ')) {
    const [rawArtist, ...rest] = normalized.split(' - ');
    const artist = rawArtist?.trim();
    const title = rest.join(' - ').trim();
    if (artist && title) {
      return { artist, title };
    }
  }

  return { title: normalized || 'Untitled Track' };
}

function floatTo16BitPCM(input: Float32Array): Int16Array {
  const out = new Int16Array(input.length);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i] ?? 0));
    out[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
  }
  return out;
}

function triggerOfflineVoice(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  freq: number,
  startTime: number,
  duration: number,
  type: OscillatorType,
  peakGain: number,
  attackSec: number
) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  osc.detune.setValueAtTime((Math.random() - 0.5) * 7, startTime);

  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.exponentialRampToValueAtTime(Math.max(0.001, peakGain), startTime + attackSec);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(env);
  env.connect(dest);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.06);
}

export interface ExportMp3Options {
  songTitle: string;
  settings: AudioSettings;
  customBuffer: AudioBuffer | null;
  trackPreset: TrackPreset;
  builtInDurationSec?: number;
  kbps?: number;
  onProgress?: (ratio: number, stage: 'rendering' | 'encoding') => void;
}

/**
 * Renders the current slowed & reverb audio offline and encodes it directly
 * to a real downloadable stereo .mp3 file in the browser.
 */
export async function exportSlowedReverbMp3(
  options: ExportMp3Options
): Promise<{ filename: string; sizeBytes: number; durationSec: number }> {
  const {
    songTitle,
    settings,
    customBuffer,
    trackPreset,
    builtInDurationSec = 30,
    kbps = 192,
    onProgress,
  } = options;

  const sampleRate = 44100;
  const speed = Math.max(0.55, Math.min(1.35, settings.speed));
  const tailPadSec = settings.reverb > 5 || (settings.echo ?? 0) > 10 ? 3.5 : 0.8;

  // Cap single-file browser render to 8 minutes max so memory stays safe
  const coreDurationSec = customBuffer
    ? Math.min(480, customBuffer.duration / speed)
    : Math.min(180, Math.max(10, builtInDurationSec));
  const totalDurationSec = coreDurationSec + tailPadSec;
  const totalFrames = Math.ceil(totalDurationSec * sampleRate);

  onProgress?.(0.08, 'rendering');

  const offlineCtx = new OfflineAudioContext(2, totalFrames, sampleRate);

  const bassFilter = offlineCtx.createBiquadFilter();
  bassFilter.type = 'lowshelf';
  bassFilter.frequency.value = 140;
  bassFilter.gain.value = Math.max(0, Math.min(12, settings.bassBoost ?? 0));

  const warmthFilter = offlineCtx.createBiquadFilter();
  warmthFilter.type = 'lowpass';
  warmthFilter.Q.value = 0.65;
  const warmthNorm = Math.max(0, Math.min(1, settings.warmth / 100));
  warmthFilter.frequency.value = Math.max(900, 14500 * Math.pow(0.08, warmthNorm));

  const dryGain = offlineCtx.createGain();
  const wetGain = offlineCtx.createGain();
  const reverbRatio = Math.max(0, Math.min(1, settings.reverb / 100));
  dryGain.gain.value = 1 - reverbRatio * 0.52;
  wetGain.gain.value = reverbRatio * 1.15;

  const convolver = offlineCtx.createConvolver();
  convolver.buffer = createReverbImpulse(offlineCtx, 3.8, 2.5);

  const echoDelay = offlineCtx.createDelay(1.5);
  echoDelay.delayTime.value = Math.max(0.22, Math.min(0.65, 0.32 / Math.max(0.65, speed)));
  const echoFeedback = offlineCtx.createGain();
  const echoNorm = Math.max(0, Math.min(1, (settings.echo ?? 0) / 100));
  echoFeedback.gain.value = 0.18 + echoNorm * 0.34;
  const echoWetGain = offlineCtx.createGain();
  echoWetGain.gain.value = echoNorm * 0.44;
  echoDelay.connect(echoFeedback);
  echoFeedback.connect(echoDelay);
  echoDelay.connect(echoWetGain);

  const masterGain = offlineCtx.createGain();
  const vol = Math.max(0.1, Math.min(1, settings.volume / 100 || 0.85));
  masterGain.gain.value = vol * 0.92;

  // Smooth fade-out at the very end of the reverb tail
  masterGain.gain.setValueAtTime(masterGain.gain.value, Math.max(0, totalDurationSec - 2.0));
  masterGain.gain.linearRampToValueAtTime(0.0001, totalDurationSec);

  bassFilter.connect(warmthFilter);
  warmthFilter.connect(dryGain);
  warmthFilter.connect(convolver);
  warmthFilter.connect(echoDelay);
  convolver.connect(wetGain);
  dryGain.connect(masterGain);
  wetGain.connect(masterGain);
  echoWetGain.connect(masterGain);
  masterGain.connect(offlineCtx.destination);

  // Subtle rain/vinyl air layer
  if (settings.rainTexture > 0) {
    const ambienceGain = offlineCtx.createGain();
    ambienceGain.gain.value = (settings.rainTexture / 100) * 0.22;
    ambienceGain.connect(masterGain);

    const ambienceSrc = offlineCtx.createBufferSource();
    ambienceSrc.buffer = createAmbienceBuffer(offlineCtx, 4.5);
    ambienceSrc.loop = true;
    ambienceSrc.connect(ambienceGain);
    ambienceSrc.start(0);
    ambienceSrc.stop(totalDurationSec);
  }

  if (customBuffer) {
    const src = offlineCtx.createBufferSource();
    src.buffer = customBuffer;
    src.playbackRate.value = speed;
    src.connect(bassFilter);
    src.start(0);
    src.stop(coreDurationSec);
  } else {
    const effectiveBpm = trackPreset.bpm * speed;
    const beatSec = 60 / effectiveBpm;
    const measureSec = beatSec * 4;
    let time = 0;
    let chordIdx = 0;

    while (time < coreDurationSec - 0.1) {
      const chord = trackPreset.chords[chordIdx % trackPreset.chords.length];
      chordIdx += 1;

      triggerOfflineVoice(
        offlineCtx,
        bassFilter,
        midiToFreq(chord.bass) * speed,
        time,
        measureSec * 0.96,
        'sine',
        0.24,
        0.14
      );

      chord.notes.forEach((midi, idx) => {
        const freq = midiToFreq(midi) * speed;
        const offset = idx * 0.045;
        triggerOfflineVoice(
          offlineCtx,
          bassFilter,
          freq,
          time + offset,
          measureSec * 0.92,
          'triangle',
          0.095,
          0.18
        );
        triggerOfflineVoice(
          offlineCtx,
          bassFilter,
          freq * 2,
          time + offset + 0.02,
          measureSec * 0.65,
          'sine',
          0.02,
          0.24
        );
      });

      chord.melody.forEach((midi, step) => {
        triggerOfflineVoice(
          offlineCtx,
          bassFilter,
          midiToFreq(midi) * speed,
          time + step * beatSec + 0.08,
          beatSec * 1.45,
          'sine',
          0.068,
          0.03
        );
      });

      time += measureSec;
    }
  }

  const renderedBuffer = await offlineCtx.startRendering();
  onProgress?.(0.32, 'encoding');

  // Encode stereo PCM to MP3 in chunks so UI stays responsive
  const leftPcm = floatTo16BitPCM(renderedBuffer.getChannelData(0));
  const rightPcm = floatTo16BitPCM(
    renderedBuffer.numberOfChannels > 1
      ? renderedBuffer.getChannelData(1)
      : renderedBuffer.getChannelData(0)
  );

  const encoder = new Mp3Encoder(2, sampleRate, kbps);
  const blockSize = 1152;
  const mp3Parts: Uint8Array[] = [];
  const totalSamples = leftPcm.length;
  const yieldEvery = 48;

  for (let i = 0, step = 0; i < totalSamples; i += blockSize, step++) {
    const leftChunk = leftPcm.subarray(i, i + blockSize);
    const rightChunk = rightPcm.subarray(i, i + blockSize);
    const encoded = encoder.encodeBuffer(leftChunk, rightChunk);
    if (encoded.length > 0) {
      mp3Parts.push(new Uint8Array(encoded));
    }

    if (step % yieldEvery === 0) {
      const encodeRatio = i / totalSamples;
      onProgress?.(0.32 + encodeRatio * 0.64, 'encoding');
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  const finalChunk = encoder.flush();
  if (finalChunk.length > 0) {
    mp3Parts.push(new Uint8Array(finalChunk));
  }

  const blobParts: BlobPart[] = mp3Parts.map((part) => {
    const copy = new Uint8Array(part.byteLength);
    copy.set(part);
    return copy.buffer;
  });
  const mp3Blob = new Blob(blobParts, { type: 'audio/mpeg' });
  const safeBase = (songTitle || 'kumo-tape')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const filename = `${safeBase || 'kumo-tape'}-slowed-reverb.mp3`;

  const url = URL.createObjectURL(mp3Blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 4000);

  onProgress?.(1, 'encoding');

  return {
    filename,
    sizeBytes: mp3Blob.size,
    durationSec: totalDurationSec,
  };
}
