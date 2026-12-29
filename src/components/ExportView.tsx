import { useState } from 'react';
import { Check, Copy, Download, Film, Link2, Music } from 'lucide-react';
import type {
  AudioSettings,
  CardConfig,
  CharacterPreset,
  CloudPreset,
} from '../types/card';
import { formatTime } from '../utils/formatTime';
import { MusicCardStage } from './MusicCardStage';

interface ExportViewProps {
  config: CardConfig;
  character: CharacterPreset;
  cloud: CloudPreset;
  audioSettings: AudioSettings;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  visualizerBars: number[];
  isLiked: boolean;
  isLooping: boolean;
  weatherLine?: string | null;
  getAudioEnergy?: () => number;
  getWaveformSamples?: (count?: number) => number[];
  isExportingPng: boolean;
  isRecordingVideo: boolean;
  recordingProgress: number;
  customAudioName: string | null;
  customOriginalDuration: number | null;
  isExportingMp3: boolean;
  mp3Progress: number;
  mp3Stage: 'rendering' | 'encoding';
  onTogglePlay: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onSeek: (seconds: number) => void;
  onToggleLike: () => void;
  onToggleLoop: () => void;
  onExportPng: () => void;
  onRecordVideo: (durationSec: number) => void;
  onExportMp3: (builtInDurationSec?: number) => void;
  onOpenShareModal: () => void;
}

export function ExportView({
  config,
  character,
  cloud,
  audioSettings,
  isPlaying,
  currentTime,
  duration,
  visualizerBars,
  isLiked,
  isLooping,
  weatherLine = null,
  getAudioEnergy,
  getWaveformSamples,
  isExportingPng,
  isRecordingVideo,
  recordingProgress,
  customAudioName,
  customOriginalDuration,
  isExportingMp3,
  mp3Progress,
  mp3Stage,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
  onSeek,
  onToggleLike,
  onToggleLoop,
  onExportPng,
  onRecordVideo,
  onExportMp3,
  onOpenShareModal,
}: ExportViewProps) {
  const [clipLength, setClipLength] = useState<number>(8);
  const [mp3Length, setMp3Length] = useState<number>(30);
  const [copiedSpec, setCopiedSpec] = useState(false);

  const handleCopySpec = async () => {
    const spec = [
      `Card design: 9:16 slowed & reverb anime music cover`,
      `Song title: ${config.songTitle} — ${config.artistName} (${config.versionLabel})`,
      `Character card: ${config.customCharacterUrl ? 'Custom uploaded portrait' : character.name}`,
      `Cloud backdrop: ${config.customCloudUrl ? 'Custom uploaded clouds' : cloud.name}`,
      `Player base: Matte black base with white musical note icon and minimal music player UI`,
      `Audio vibe: ${audioSettings.speed.toFixed(2)}x speed · ${audioSettings.reverb}% reverb · ${audioSettings.warmth}% warmth`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(spec);
      setCopiedSpec(true);
      window.setTimeout(() => setCopiedSpec(false), 2000);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  return (
    <section className="mx-auto max-w-[1160px] px-6 py-10">
      <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[360px_1fr]">
        {/* Left: Live 9:16 Export Preview */}
        <div className="mx-auto w-full max-w-[340px]">
          <MusicCardStage
            config={config}
            character={character}
            cloud={cloud}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={duration}
            visualizerBars={visualizerBars}
            isLiked={isLiked}
            isLooping={isLooping}
            audioSpeed={audioSettings.speed}
            weatherLine={weatherLine}
            getAudioEnergy={getAudioEnergy}
            getWaveformSamples={getWaveformSamples}
            onTogglePlay={onTogglePlay}
            onPrevTrack={onPrevTrack}
            onNextTrack={onNextTrack}
            onSeek={onSeek}
            onToggleLike={onToggleLike}
            onToggleLoop={onToggleLoop}
          />
        </div>

        {/* Right: Clean Export Actions */}
        <div className="space-y-8">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white [text-wrap:balance] sm:text-3xl">
              Export 9:16 Cover &amp; Reel Clip
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-zinc-400 font-mono tabular-nums">
              <span>9:16 Vertical</span>
              <span aria-hidden="true">·</span>
              <span>1080 × 1920 PNG</span>
              <span aria-hidden="true">·</span>
              <span>{audioSettings.speed.toFixed(2)}× Speed</span>
              <span aria-hidden="true">·</span>
              <span>{audioSettings.reverb}% Reverb</span>
            </div>
          </div>

          {/* 1. Static High-Res PNG */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-semibold text-white">
                  High-Resolution 9:16 Cover Image
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                  Renders the soft clouds, anime character card, matte black
                  base, white musical note icon, and song title overlay at
                  1080×1920.
                </p>
              </div>
              <button
                type="button"
                onClick={onExportPng}
                disabled={isExportingPng}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Download className="h-4 w-4" />
                {isExportingPng ? 'Rendering…' : 'Download PNG'}
              </button>
            </div>
          </div>

          {/* 2. Slowed & Reverb MP3 Audio Export */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-6 space-y-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Slowed &amp; Reverb MP3 Audio (.mp3)
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                  {customAudioName && customOriginalDuration
                    ? `Encodes your full uploaded track "${customAudioName}" (${formatTime(customOriginalDuration / Math.max(0.5, audioSettings.speed))}) with live hall reverb, warmth filter, and ${audioSettings.speed.toFixed(2)}× speed at 192 kbps.`
                    : `Renders the current track with hall reverb, low-pass warmth, and ${audioSettings.speed.toFixed(2)}× tape speed into a downloadable 192 kbps stereo MP3.`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              {customAudioName ? (
                <div className="flex items-center gap-2 font-mono text-xs tabular-nums text-zinc-400">
                  <span>192 kbps Stereo MP3</span>
                  <span aria-hidden="true">·</span>
                  <span>Full Track</span>
                </div>
              ) : (
                <div className="flex items-center gap-1 rounded-lg bg-white/[0.05] p-1">
                  {[15, 30, 60].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      disabled={isExportingMp3}
                      onClick={() => setMp3Length(sec)}
                      className={`rounded-md px-3 py-1.5 font-mono text-xs tabular-nums transition-colors whitespace-nowrap ${
                        mp3Length === sec
                          ? 'bg-white text-zinc-950 font-semibold'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() =>
                  onExportMp3(customAudioName ? undefined : mp3Length)
                }
                disabled={isExportingMp3}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/[0.06] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/[0.12] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Music className="h-4 w-4" />
                {isExportingMp3
                  ? `${mp3Stage === 'rendering' ? 'Rendering' : 'Encoding'} ${Math.round(mp3Progress * 100)}%`
                  : 'Download MP3'}
              </button>
            </div>

            {isExportingMp3 && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-white transition-[width] duration-150"
                  style={{ width: `${Math.round(mp3Progress * 100)}%` }}
                />
              </div>
            )}
          </div>

          {/* 3. Live Animated 9:16 Video Clip */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-6 space-y-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Animated 9:16 Slowed &amp; Reverb Video Clip
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                  Records drifting clouds, live reactive bars, progress bar
                  motion, and your live slowed &amp; reverb audio track into a
                  ready-to-share vertical WebM clip.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-1 rounded-lg bg-white/[0.05] p-1">
                {[5, 8, 15].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    disabled={isRecordingVideo}
                    onClick={() => setClipLength(sec)}
                    className={`rounded-md px-3 py-1.5 font-mono text-xs tabular-nums transition-colors whitespace-nowrap ${
                      clipLength === sec
                        ? 'bg-white text-zinc-950 font-semibold'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {sec}s clip
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onRecordVideo(clipLength)}
                disabled={isRecordingVideo}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/[0.06] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/[0.12] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Film className="h-4 w-4" />
                {isRecordingVideo
                  ? `Recording ${Math.round(recordingProgress * 100)}%`
                  : `Record ${clipLength}s Video`}
              </button>
            </div>

            {isRecordingVideo && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-white transition-[width] duration-150"
                  style={{ width: `${Math.round(recordingProgress * 100)}%` }}
                />
              </div>
            )}
          </div>

          {/* 4. Shareable Link Card */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Shareable Link
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                  Generate a direct link to open this 9:16 card player, wave
                  style, and slowed &amp; reverb tuning on any device.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenShareModal}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/[0.06] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/[0.12] whitespace-nowrap shrink-0"
              >
                <Link2 className="h-4 w-4" />
                Create Share Link
              </button>
            </div>
          </div>

          {/* 5. Creative Spec Copy */}
          <div className="flex items-center justify-between border-t border-white/[0.08] pt-5">
            <p className="text-xs text-zinc-400">
              Need the scene prompt and audio parameters as plain text?
            </p>
            <button
              type="button"
              onClick={handleCopySpec}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-200 transition-colors hover:text-white whitespace-nowrap shrink-0"
            >
              {copiedSpec ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Spec
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
