import { useRef, useState, type PointerEvent } from 'react';
import { Heart, Pause, Play, Repeat, Shuffle, SkipBack, SkipForward } from 'lucide-react';
import { COLOR_GRADE_OPTIONS } from '../data/presets';
import type { CardConfig, CharacterPreset, CloudPreset } from '../types/card';
import { formatTime } from '../utils/formatTime';
import { AudioWaveCanvas } from './AudioWaveCanvas';

interface MusicCardStageProps {
  config: CardConfig;
  character: CharacterPreset;
  cloud: CloudPreset;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  visualizerBars: number[];
  isLiked: boolean;
  isLooping: boolean;
  isShuffled?: boolean;
  audioSpeed?: number;
  weatherLine?: string | null;
  getAudioEnergy?: () => number;
  getWaveformSamples?: (count?: number) => number[];
  onTogglePlay: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onSeek: (seconds: number, autoPlay?: boolean) => void;
  onToggleLike: () => void;
  onToggleLoop: () => void;
  onToggleShuffle?: () => void;
  compact?: boolean;
}

function WhiteMusicalNoteIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M9 17.5V5.5L20 3.5V15.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <ellipse
        cx="6.5"
        cy="17.8"
        rx="2.7"
        ry="2.1"
        transform="rotate(-14 6.5 17.8)"
        fill="currentColor"
      />
      <ellipse
        cx="17.5"
        cy="15.8"
        rx="2.7"
        ry="2.1"
        transform="rotate(-14 17.5 15.8)"
        fill="currentColor"
      />
    </svg>
  );
}

export function MusicCardStage({
  config,
  character,
  cloud,
  isPlaying,
  currentTime,
  duration,
  visualizerBars,
  isLiked,
  isLooping,
  isShuffled = false,
  audioSpeed = 0.82,
  weatherLine = null,
  getAudioEnergy,
  getWaveformSamples,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
  onSeek,
  onToggleLike,
  onToggleLoop,
  onToggleShuffle,
  compact = false,
}: MusicCardStageProps) {
  const [failedCharSrc, setFailedCharSrc] = useState<string | null>(null);
  const [failedCloudSrc, setFailedCloudSrc] = useState<string | null>(null);

  // Smooth drag-scrubbing state for progress bar
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const scrubberRef = useRef<HTMLDivElement | null>(null);

  // Smooth horizontal swipe-to-change-track state on portrait card
  const [swipeOffsetX, setSwipeOffsetX] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const swipeStartRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);

  const activeCharSrc = config.customCharacterUrl || character.src;
  const activeCloudSrc = config.customCloudUrl || cloud.src;
  const charImgFailed = activeCharSrc ? failedCharSrc === activeCharSrc : true;
  const cloudImgFailed = activeCloudSrc ? failedCloudSrc === activeCloudSrc : true;

  const displayTime = scrubTime !== null ? scrubTime : currentTime;
  const progressRatio = duration > 0 ? Math.max(0, Math.min(1, displayTime / duration)) : 0;

  const computeSeekTime = (clientX: number): number => {
    const el = scrubberRef.current;
    if (!el || duration <= 0) return 0;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return ratio * duration;
  };

  const handleScrubPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (compact) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const targetSec = computeSeekTime(e.clientX);
    setScrubTime(targetSec);
  };

  const handleScrubPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (compact || scrubTime === null) return;
    const targetSec = computeSeekTime(e.clientX);
    setScrubTime(targetSec);
  };

  const handleScrubPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (compact || scrubTime === null) return;
    const targetSec = computeSeekTime(e.clientX);
    setScrubTime(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    // Seek AND immediately auto-play right where the user slid!
    onSeek(targetSec, true);
  };

  const handleCardPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (compact) return;
    swipeStartRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    setIsSwiping(false);
    setSwipeOffsetX(0);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCardPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (compact || !swipeStartRef.current) return;
    const dx = e.clientX - swipeStartRef.current.x;
    const dy = e.clientY - swipeStartRef.current.y;
    if (!isSwiping && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
      setIsSwiping(true);
    }
    if (isSwiping || (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy))) {
      const clamped = Math.max(-110, Math.min(110, dx * 0.72));
      setSwipeOffsetX(clamped);
    }
  };

  const handleCardPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (compact || !swipeStartRef.current) return;
    const dx = e.clientX - swipeStartRef.current.x;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    swipeStartRef.current = null;
    setIsSwiping(false);
    setSwipeOffsetX(0);

    // Swipe past threshold -> switch track and auto-play immediately
    if (dx <= -52) {
      onNextTrack();
    } else if (dx >= 52) {
      onPrevTrack();
    }
  };

  const framePaddingClass =
    config.frameStyle === 'borderless'
      ? 'p-0'
      : config.frameStyle === 'minimal-white'
        ? 'bg-[#F7F7F9] p-[5px]'
        : 'bg-[#070709] p-[5px]';

  const cardSurfaceBorder =
    config.frameStyle === 'minimal-white'
      ? 'ring-1 ring-white/40'
      : 'ring-1 ring-white/15';

  const isSplit = config.overlayPlacement === 'split-caption';

  const titleTypographyClass =
    config.titleFont === 'editorial'
      ? 'font-serif text-[21px] leading-[1.1] font-semibold tracking-tight'
      : 'font-sans text-[16px] leading-[1.2] font-semibold tracking-[-0.015em]';

  const subtitleParts = [
    config.artistName.trim(),
    config.versionLabel.trim() ? `(${config.versionLabel.trim()})` : '',
  ].filter(Boolean);

  const gradeCss =
    COLOR_GRADE_OPTIONS.find((g) => g.id === config.colorGrade)?.cssFilter ?? 'none';

  const cloudFilter = [
    config.cloudSoftness > 0 ? `blur(${(config.cloudSoftness / 100) * 6}px)` : '',
    gradeCss !== 'none' ? gradeCss : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={`relative aspect-[9/16] w-full overflow-hidden select-none bg-[#12151E] ${
        compact ? 'rounded-2xl' : 'rounded-[28px] shadow-[0_32px_90px_rgba(0,0,0,0.75)] ring-1 ring-white/12'
      }`}
    >
      {/* Layer 1: Soft Clouds Background */}
      <div
        className="absolute inset-0 overflow-hidden"
        style={{ background: cloud.gradientFallback }}
      >
        {activeCloudSrc && !cloudImgFailed && (
          <img
            key={activeCloudSrc}
            src={activeCloudSrc}
            alt={`${cloud.name} soft clouds backdrop`}
            referrerPolicy="no-referrer"
            onError={() => setFailedCloudSrc(activeCloudSrc)}
            className={`h-full w-full object-cover transition-transform duration-700 ${
              config.cloudMotion && !compact ? 'animate-cloud-drift' : 'scale-105'
            }`}
            style={{
              filter: cloudFilter || undefined,
            }}
          />
        )}

        {/* Measured atmospheric contrast scrim */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background: `linear-gradient(180deg, rgba(8,10,16,0.18) 0%, ${cloud.scrimTint} 48%, rgba(6,8,14,0.34) 100%)`,
          }}
        />
      </div>

      {/* Layer 2: Subtle analog film grain */}
      {config.filmGrain > 0 && (
        <div
          aria-hidden="true"
          className="kumo-grain pointer-events-none absolute inset-0 mix-blend-overlay"
          style={{ opacity: (config.filmGrain / 100) * 0.24 }}
        />
      )}

      {/* Layer 3: Foreground 9:16 Composition */}
      <div className="relative z-10 flex h-full w-full flex-col items-center justify-center px-[10.5%] py-[9%]">
        {/* Optional subtle floating top caption & live weather line */}
        {(config.showTopCaption && config.topCaptionText.trim()) ||
        (config.showWeatherOverlay && weatherLine) ? (
          <div className={`text-center ${compact ? 'mb-2.5' : 'mb-5'}`}>
            {config.showTopCaption && config.topCaptionText.trim() && (
              <p
                className={`font-medium tracking-[0.14em] text-white/90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.35)] ${
                  compact ? 'text-[9px]' : 'text-[11px]'
                }`}
              >
                {config.topCaptionText.trim().toLowerCase()}
              </p>
            )}
            {config.showWeatherOverlay && weatherLine && (
              <p
                className={`mt-1 font-mono tracking-[0.04em] text-white/80 drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)] tabular-nums ${
                  compact ? 'text-[7px]' : 'text-[10px]'
                }`}
              >
                {weatherLine}
              </p>
            )}
          </div>
        ) : null}

        {/* Center Floating Anime Character Card + Black Music Player Base */}
        <div
          className="w-full transition-transform duration-300"
          style={{
            transform: compact ? undefined : `scale(${config.cardScale / 100})`,
          }}
        >
          <div
            className={`w-full ${
              isPlaying && config.cloudMotion && !compact ? 'animate-card-float' : ''
            }`}
          >
          <div
            className={`w-full ${
              isSplit ? 'flex flex-col gap-3' : `overflow-hidden rounded-[20px] shadow-[0_24px_60px_rgba(4,6,12,0.5)] ${cardSurfaceBorder}`
            }`}
          >
            {/* Anime Character Face Card */}
            <div
              className={`relative w-full overflow-hidden ${
                isSplit
                  ? `rounded-[20px] shadow-[0_24px_56px_rgba(4,6,12,0.46)] ${cardSurfaceBorder} ${framePaddingClass}`
                  : framePaddingClass
              }`}
            >
              <div
                onPointerDown={handleCardPointerDown}
                onPointerMove={handleCardPointerMove}
                onPointerUp={handleCardPointerEnd}
                onPointerCancel={handleCardPointerEnd}
                className={`relative aspect-[4/4.3] w-full overflow-hidden bg-[#181A22] touch-pan-y ${
                  compact ? '' : isSwiping ? 'cursor-grabbing' : 'cursor-grab'
                } ${
                  isSplit
                    ? config.frameStyle === 'borderless'
                      ? 'rounded-[20px]'
                      : 'rounded-[15px]'
                    : config.frameStyle === 'borderless'
                      ? 'rounded-none'
                      : 'rounded-t-[15px]'
                }`}
              >
                {activeCharSrc && !charImgFailed ? (
                  <img
                    key={activeCharSrc}
                    src={activeCharSrc}
                    alt={`${character.name} anime portrait`}
                    referrerPolicy="no-referrer"
                    draggable={false}
                    onError={() => setFailedCharSrc(activeCharSrc)}
                    className="h-full w-full object-cover transition-transform duration-150 ease-out"
                    style={{
                      objectPosition: character.focalPosition,
                      filter: gradeCss !== 'none' ? gradeCss : undefined,
                      transform:
                        swipeOffsetX !== 0
                          ? `translate3d(${swipeOffsetX}px, 0, 0) scale(1.06)`
                          : undefined,
                    }}
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-zinc-800 to-zinc-950 p-6 text-center">
                    <WhiteMusicalNoteIcon className="mb-3 h-8 w-8 text-white/70" />
                    <span className="text-xs text-zinc-400">
                      {config.songTitle || 'Anime Portrait'}
                    </span>
                  </div>
                )}

                {/* Gentle bottom optical blend into black base when unified */}
                {!isSplit && config.frameStyle !== 'minimal-white' && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#070709]/70 to-transparent"
                  />
                )}

                {/* Optional minimal lyric / mood quote overlay */}
                {config.showLyric && config.lyricText.trim() && (
                  <div
                    className={`pointer-events-none absolute inset-x-0 z-10 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-4 pt-6 text-center ${
                      config.waveStyle === 'horizon'
                        ? compact
                          ? 'bottom-5 pb-1'
                          : 'bottom-9 pb-2'
                        : compact
                          ? 'bottom-0 pb-1.5'
                          : 'bottom-0 pb-3'
                    }`}
                  >
                    <p
                      className={`font-serif italic leading-snug text-white/95 drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] ${
                        compact ? 'line-clamp-1 text-[8px]' : 'line-clamp-2 text-[14px]'
                      }`}
                    >
                      {config.lyricText.trim()}
                    </p>
                  </div>
                )}

                {/* Subtle directional cue while dragging horizontally to skip track */}
                {!compact && Math.abs(swipeOffsetX) > 20 && (
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-3 z-20 rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-medium text-white backdrop-blur-sm ${
                      swipeOffsetX < 0 ? 'right-3' : 'left-3'
                    }`}
                  >
                    {swipeOffsetX < 0 ? 'Next →' : '← Prev'}
                  </div>
                )}

                {/* Horizon wave animation flowing smoothly along the bottom edge of the portrait */}
                {config.waveStyle === 'horizon' && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10">
                    <AudioWaveCanvas
                      style="horizon"
                      intensity={config.waveIntensity}
                      isPlaying={isPlaying}
                      speed={audioSpeed}
                      getAudioEnergy={getAudioEnergy}
                      getWaveformSamples={getWaveformSamples}
                      compact={compact}
                      className={compact ? 'h-7' : 'h-12'}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Matte Black Base with White Musical Note Icon & Music Player UI */}
            <div
              className={`relative overflow-hidden bg-[#070709] text-white ${
                compact ? 'px-3 py-2.5' : 'px-4 pt-3.5 pb-4'
              } ${
                isSplit
                  ? 'rounded-[20px] shadow-[0_20px_50px_rgba(4,6,12,0.52)] ring-1 ring-white/14'
                  : ''
              }`}
            >
              {/* Row 1: White Musical Note Icon + Song Title Overlay + Subtle Reactive Bars */}
              <div className="flex items-center gap-3">
                <div
                  className={`flex shrink-0 items-center justify-center rounded-xl bg-white/[0.08] text-white ring-1 ring-white/[0.12] ${
                    compact ? 'h-7 w-7 rounded-lg' : 'h-10 w-10'
                  }`}
                >
                  <WhiteMusicalNoteIcon className={compact ? 'h-3.5 w-3.5' : 'h-[19px] w-[19px]'} />
                </div>

                <div className="min-w-0 flex-1">
                  <h2
                    className={`truncate text-white ${
                      compact ? 'text-[11px] font-semibold leading-tight' : titleTypographyClass
                    }`}
                  >
                    {config.songTitle.trim() || 'Untitled Track'}
                  </h2>
                  <p
                    className={`truncate text-zinc-400 ${
                      compact ? 'mt-0.5 text-[9px]' : 'mt-0.5 text-[11px]'
                    }`}
                  >
                    {subtitleParts.join(' · ') || 'slowed + reverb'}
                  </p>
                </div>

                {config.showVisualizer && !compact && (
                  <div
                    aria-hidden="true"
                    className="flex h-6 shrink-0 items-end gap-[2.5px] pb-0.5"
                  >
                    {[0, 1, 2, 3, 4].map((idx) => {
                      const val = visualizerBars[idx * 3] ?? 0.14;
                      const heightPct = Math.max(16, Math.min(100, Math.round(val * 100)));
                      return (
                        <span
                          key={idx}
                          className="w-[2.5px] rounded-full bg-white/80 transition-[height] duration-75"
                          style={{ height: `${heightPct}%` }}
                        />
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Ribbon or Equalizer Bars Wave Animation inside Matte Black Base */}
              {(config.waveStyle === 'ribbon' || config.waveStyle === 'bars') && (
                <div className={compact ? 'mt-2' : 'mt-3'}>
                  <AudioWaveCanvas
                    style={config.waveStyle}
                    intensity={config.waveIntensity}
                    isPlaying={isPlaying}
                    speed={audioSpeed}
                    getAudioEnergy={getAudioEnergy}
                    getWaveformSamples={getWaveformSamples}
                    compact={compact}
                    className={compact ? 'h-4' : 'h-7'}
                  />
                </div>
              )}

              {/* Row 2: Direct Drag-Scrub Progress Bar + Tabular Timestamps */}
              <div className={compact ? 'mt-1.5' : config.waveStyle === 'ribbon' || config.waveStyle === 'bars' ? 'mt-1.5' : 'mt-3.5'}>
                <div
                  ref={scrubberRef}
                  role="slider"
                  tabIndex={compact ? -1 : 0}
                  aria-label="Track progress"
                  aria-valuemin={0}
                  aria-valuemax={Math.round(duration)}
                  aria-valuenow={Math.round(displayTime)}
                  onPointerDown={handleScrubPointerDown}
                  onPointerMove={handleScrubPointerMove}
                  onPointerUp={handleScrubPointerEnd}
                  onPointerCancel={handleScrubPointerEnd}
                  onKeyDown={(e) => {
                    if (compact) return;
                    if (e.key === 'ArrowRight') onSeek(currentTime + 5, true);
                    if (e.key === 'ArrowLeft') onSeek(currentTime - 5, true);
                  }}
                  className={`group relative flex items-center touch-none ${
                    compact ? 'h-2' : 'h-5 cursor-pointer'
                  }`}
                >
                  <div className="h-[3px] w-full overflow-hidden rounded-full bg-white/18">
                    <div
                      className={`h-full rounded-full bg-white ${
                        scrubTime !== null ? '' : 'transition-[width] duration-75'
                      }`}
                      style={{ width: `${progressRatio * 100}%` }}
                    />
                  </div>
                  {!compact && (
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute h-3 w-3 -translate-x-1/2 rounded-full bg-white shadow-md transition-transform duration-150 ${
                        scrubTime !== null ? 'scale-125' : 'group-hover:scale-125'
                      }`}
                      style={{ left: `${progressRatio * 100}%` }}
                    />
                  )}
                </div>

                <div
                  className={`flex items-center justify-between font-mono tabular-nums ${
                    scrubTime !== null ? 'text-white' : 'text-zinc-400'
                  } ${compact ? 'text-[8px]' : 'mt-0.5 text-[10px]'}`}
                >
                  <span>{formatTime(displayTime)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>

              {/* Row 3: Minimal White Music Player Controls */}
              {!compact ? (
                <div className="mt-2.5 flex items-center justify-between px-0.5">
                  <div className="flex items-center">
                    <button
                      type="button"
                      onClick={onToggleLoop}
                      aria-label={isLooping ? 'Disable repeat' : 'Enable repeat'}
                      aria-pressed={isLooping}
                      className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                        isLooping
                          ? 'text-white'
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      <Repeat className="h-3.5 w-3.5" />
                    </button>
                    {onToggleShuffle && (
                      <button
                        type="button"
                        onClick={onToggleShuffle}
                        aria-label={isShuffled ? 'Disable shuffle' : 'Enable shuffle'}
                        aria-pressed={isShuffled}
                        className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                          isShuffled
                            ? 'text-white'
                            : 'text-zinc-500 hover:text-zinc-300'
                        }`}
                      >
                        <Shuffle className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={onPrevTrack}
                      aria-label="Previous track"
                      className="flex h-9 w-9 items-center justify-center rounded-full text-white/80 transition-colors hover:text-white active:scale-95 focus-visible:outline-2 focus-visible:outline-white"
                    >
                      <SkipBack className="h-4 w-4 fill-current" />
                    </button>

                    <button
                      type="button"
                      onClick={onTogglePlay}
                      aria-label={isPlaying ? 'Pause track' : 'Play track'}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-zinc-950 transition-transform duration-150 hover:scale-[1.04] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                    >
                      {isPlaying ? (
                        <Pause className="h-4 w-4 fill-current" />
                      ) : (
                        <Play className="ml-0.5 h-4 w-4 fill-current" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={onNextTrack}
                      aria-label="Next track"
                      className="flex h-9 w-9 items-center justify-center rounded-full text-white/80 transition-colors hover:text-white active:scale-95 focus-visible:outline-2 focus-visible:outline-white"
                    >
                      <SkipForward className="h-4 w-4 fill-current" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={onToggleLike}
                    aria-label={isLiked ? 'Remove favorite' : 'Favorite track'}
                    aria-pressed={isLiked}
                    className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                      isLiked
                        ? 'text-white'
                        : 'text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    <Heart
                      className={`h-3.5 w-3.5 ${isLiked ? 'fill-current' : ''}`}
                    />
                  </button>
                </div>
              ) : (
                <div className="mt-2 flex items-center justify-center gap-3 text-white">
                  <SkipBack className="h-2.5 w-2.5 fill-current opacity-75" />
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-zinc-950">
                    <Play className="ml-0.5 h-2.5 w-2.5 fill-current" />
                  </span>
                  <SkipForward className="h-2.5 w-2.5 fill-current opacity-75" />
                </div>
              )}
            </div>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}
