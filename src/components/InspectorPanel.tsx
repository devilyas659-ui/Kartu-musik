import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { CloudSun, Download, Music, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import {
  AUDIO_MOOD_PRESETS,
  CHARACTER_PRESETS,
  CLOUD_PRESETS,
  COLOR_GRADE_OPTIONS,
  TRACK_PRESETS,
} from '../data/presets';
import type {
  AudioSettings,
  CardConfig,
  CardFrameStyle,
  OverlayPlacement,
  TitleFontStyle,
  UploadedQueueItem,
  WaveStyle,
} from '../types/card';
import { formatTime } from '../utils/formatTime';

export type InspectorTab = 'card' | 'clouds' | 'sound';

interface InspectorPanelProps {
  activeTab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  config: CardConfig;
  onUpdateConfig: (patch: Partial<CardConfig>) => void;
  audioSettings: AudioSettings;
  onUpdateAudio: (patch: Partial<AudioSettings>) => void;
  activeTrackId: string;
  onSelectTrack: (trackId: string) => void;
  customAudioName: string | null;
  customOriginalDuration: number | null;
  uploadedQueue: UploadedQueueItem[];
  activeQueueId: string | null;
  onSelectQueueItem: (itemId: string) => void;
  onRemoveQueueItem: (itemId: string) => void;
  isExportingMp3: boolean;
  mp3Progress: number;
  onUploadAudio: (file: File) => void;
  onUploadMultipleAudio: (files: File[]) => void;
  onClearCustomAudio: () => void;
  onExportMp3: (builtInDurationSec?: number) => void;
  onResetAll: () => void;
  weatherSummary?: string | null;
  onOpenWeatherView?: () => void;
  onSyncWeatherVibe?: () => void;
}

const FRAME_STYLES: { id: CardFrameStyle; label: string }[] = [
  { id: 'obsidian', label: 'Obsidian' },
  { id: 'minimal-white', label: 'Minimal White' },
  { id: 'borderless', label: 'Borderless' },
];

const OVERLAY_PLACEMENTS: { id: OverlayPlacement; label: string }[] = [
  { id: 'unified-card', label: 'Unified Card' },
  { id: 'split-caption', label: 'Split Dock' },
];

const FONT_STYLES: { id: TitleFontStyle; label: string }[] = [
  { id: 'sans', label: 'Clean Sans' },
  { id: 'editorial', label: 'Editorial Serif' },
];

const WAVE_STYLES: { id: WaveStyle; label: string }[] = [
  { id: 'ribbon', label: 'Ribbon' },
  { id: 'bars', label: 'Bars' },
  { id: 'horizon', label: 'Horizon' },
  { id: 'off', label: 'Off' },
];

export function InspectorPanel({
  activeTab,
  onTabChange,
  config,
  onUpdateConfig,
  audioSettings,
  onUpdateAudio,
  activeTrackId,
  onSelectTrack,
  customAudioName,
  customOriginalDuration,
  uploadedQueue,
  activeQueueId,
  onSelectQueueItem,
  onRemoveQueueItem,
  isExportingMp3,
  mp3Progress,
  onUploadAudio,
  onUploadMultipleAudio,
  onClearCustomAudio,
  onExportMp3,
  onResetAll,
  weatherSummary = null,
  onOpenWeatherView,
  onSyncWeatherVibe,
}: InspectorPanelProps) {
  const [isDragOverAudio, setIsDragOverAudio] = useState(false);
  const charUploadRef = useRef<HTMLInputElement | null>(null);
  const cloudUploadRef = useRef<HTMLInputElement | null>(null);
  const audioUploadRef = useRef<HTMLInputElement | null>(null);

  const handleImageUpload = (
    e: ChangeEvent<HTMLInputElement>,
    target: 'character' | 'cloud'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (target === 'character') {
          onUpdateConfig({ customCharacterUrl: reader.result });
        } else {
          onUpdateConfig({ customCloudUrl: reader.result });
        }
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAudioFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length > 1) {
      onUploadMultipleAudio(files);
    } else if (files[0]) {
      onUploadAudio(files[0]);
    }
    e.target.value = '';
  };

  const handleAudioDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOverAudio(false);
    const files = Array.from(e.dataTransfer.files ?? []).filter(
      (f) => f.type.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|flac)$/i.test(f.name)
    );
    if (files.length > 1) {
      onUploadMultipleAudio(files);
    } else if (files[0]) {
      onUploadAudio(files[0]);
    }
  };

  return (
    <aside className="flex flex-col border border-white/[0.08] bg-[#111114] rounded-2xl">
      {/* Segmented Inspector Tabs */}
      <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-5 py-4">
        <div
          role="tablist"
          aria-label="Card design controls"
          className="flex items-center gap-1 rounded-lg bg-white/[0.05] p-1"
        >
          {(
            [
              { id: 'card', label: 'Card & Type' },
              { id: 'clouds', label: 'Clouds & Mood' },
              { id: 'sound', label: 'Slowed Reverb' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={activeTab === tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-white ${
                activeTab === tab.id
                  ? 'bg-white text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onResetAll}
          title="Reset studio defaults"
          aria-label="Reset studio defaults"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline-2 focus-visible:outline-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="space-y-6 p-5">
        {/* TAB 1: CARD & TYPOGRAPHY */}
        {activeTab === 'card' && (
          <>
            {/* Character Portrait Selection */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-zinc-100">
                  Anime Character Face
                </h3>
                <button
                  type="button"
                  onClick={() => charUploadRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 transition-colors hover:text-white whitespace-nowrap shrink-0"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Upload Photo
                </button>
                <input
                  ref={charUploadRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageUpload(e, 'character')}
                  className="hidden"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {CHARACTER_PRESETS.map((char) => {
                  const selected =
                    !config.customCharacterUrl && config.characterId === char.id;
                  return (
                    <button
                      key={char.id}
                      type="button"
                      onClick={() =>
                        onUpdateConfig({
                          characterId: char.id,
                          customCharacterUrl: null,
                        })
                      }
                      className={`group relative aspect-[3/4] overflow-hidden rounded-xl bg-zinc-900 text-left transition-all focus-visible:outline-2 focus-visible:outline-white ${
                        selected
                          ? 'ring-2 ring-white'
                          : 'ring-1 ring-white/10 hover:ring-white/30'
                      }`}
                    >
                      <img
                        src={char.src}
                        alt={char.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        style={{ objectPosition: char.focalPosition }}
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-2.5 pt-6 pb-2">
                        <span className="block truncate text-[11px] font-medium text-white">
                          {char.name.split(' — ')[0]}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {config.customCharacterUrl && (
                <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-zinc-300">
                  <span className="truncate">Custom portrait active</span>
                  <button
                    type="button"
                    onClick={() => onUpdateConfig({ customCharacterUrl: null })}
                    className="ml-2 inline-flex items-center gap-1 text-zinc-400 hover:text-white whitespace-nowrap shrink-0"
                  >
                    <X className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              )}
            </section>

            <hr className="border-white/[0.07]" />

            {/* Song Title & Text Overlays */}
            <section className="space-y-3.5">
              <h3 className="text-sm font-medium text-zinc-100">
                Song Title Overlay
              </h3>

              <div className="space-y-1.5">
                <label
                  htmlFor="song-title-input"
                  className="block text-xs text-zinc-400"
                >
                  Song Title
                </label>
                <input
                  id="song-title-input"
                  type="text"
                  value={config.songTitle}
                  onChange={(e) => onUpdateConfig({ songTitle: e.target.value })}
                  placeholder="Drifting Above June"
                  className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="artist-input"
                    className="block text-xs text-zinc-400"
                  >
                    Artist
                  </label>
                  <input
                    id="artist-input"
                    type="text"
                    value={config.artistName}
                    onChange={(e) =>
                      onUpdateConfig({ artistName: e.target.value })
                    }
                    placeholder="kumo archive"
                    className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="version-input"
                    className="block text-xs text-zinc-400"
                  >
                    Edition Label
                  </label>
                  <input
                    id="version-input"
                    type="text"
                    value={config.versionLabel}
                    onChange={(e) =>
                      onUpdateConfig({ versionLabel: e.target.value })
                    }
                    placeholder="slowed + reverb"
                    className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="top-caption-input"
                    className="text-xs text-zinc-400"
                  >
                    Top Sky Caption
                  </label>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={config.showTopCaption}
                    onClick={() =>
                      onUpdateConfig({ showTopCaption: !config.showTopCaption })
                    }
                    className={`relative h-5 w-9 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                      config.showTopCaption ? 'bg-white' : 'bg-white/15'
                    }`}
                  >
                    <span
                      className={`block h-3.5 w-3.5 rounded-full transition-transform ${
                        config.showTopCaption
                          ? 'translate-x-[19px] bg-zinc-950'
                          : 'translate-x-[3px] bg-zinc-300'
                      }`}
                    />
                  </button>
                </div>
                {config.showTopCaption && (
                  <input
                    id="top-caption-input"
                    type="text"
                    value={config.topCaptionText}
                    onChange={(e) =>
                      onUpdateConfig({ topCaptionText: e.target.value })
                    }
                    placeholder="slowed & reverb"
                    className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none"
                  />
                )}
              </div>
            </section>

            <hr className="border-white/[0.07]" />

            {/* Frame, Layout, Typography */}
            <section className="space-y-4">
              <div className="space-y-2">
                <span className="block text-xs text-zinc-400">Card Frame</span>
                <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-white/[0.04] p-1">
                  {FRAME_STYLES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onUpdateConfig({ frameStyle: item.id })}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        config.frameStyle === item.id
                          ? 'bg-white text-zinc-950'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <span className="block text-xs text-zinc-400">
                    Player Base
                  </span>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-white/[0.04] p-1">
                    {OVERLAY_PLACEMENTS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          onUpdateConfig({ overlayPlacement: item.id })
                        }
                        className={`rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                          config.overlayPlacement === item.id
                            ? 'bg-white text-zinc-950'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-xs text-zinc-400">
                    Title Typography
                  </span>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-white/[0.04] p-1">
                    {FONT_STYLES.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onUpdateConfig({ titleFont: item.id })}
                        className={`rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                          config.titleFont === item.id
                            ? 'bg-white text-zinc-950'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <span className="block text-xs text-zinc-400">
                  Wave Animation
                </span>
                <div className="grid grid-cols-4 gap-1 rounded-lg bg-white/[0.04] p-1">
                  {WAVE_STYLES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onUpdateConfig({ waveStyle: item.id })}
                      className={`rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                        config.waveStyle === item.id
                          ? 'bg-white text-zinc-950'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {config.waveStyle !== 'off' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="wave-intensity" className="text-zinc-300">
                      Wave Flow Intensity
                    </label>
                    <span className="font-mono tabular-nums text-zinc-400">
                      {config.waveIntensity}%
                    </span>
                  </div>
                  <input
                    id="wave-intensity"
                    type="range"
                    min={15}
                    max={100}
                    value={config.waveIntensity}
                    onChange={(e) =>
                      onUpdateConfig({ waveIntensity: Number(e.target.value) })
                    }
                    className="kumo-slider"
                  />
                </div>
              )}

              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="lyric-text-input"
                    className="text-xs text-zinc-300"
                  >
                    Lyric / Quote Line on Portrait
                  </label>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={config.showLyric}
                    onClick={() =>
                      onUpdateConfig({ showLyric: !config.showLyric })
                    }
                    className={`relative h-5 w-9 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                      config.showLyric ? 'bg-white' : 'bg-white/15'
                    }`}
                  >
                    <span
                      className={`block h-3.5 w-3.5 rounded-full transition-transform ${
                        config.showLyric
                          ? 'translate-x-[19px] bg-zinc-950'
                          : 'translate-x-[3px] bg-zinc-300'
                      }`}
                    />
                  </button>
                </div>
                {config.showLyric && (
                  <input
                    id="lyric-text-input"
                    type="text"
                    value={config.lyricText}
                    onChange={(e) =>
                      onUpdateConfig({ lyricText: e.target.value })
                    }
                    placeholder="drifting somewhere between clouds and memory"
                    className="w-full rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none"
                  />
                )}
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-zinc-300">
                  Live Audio Bars in Player
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.showVisualizer}
                  onClick={() =>
                    onUpdateConfig({ showVisualizer: !config.showVisualizer })
                  }
                  className={`relative h-5 w-9 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                    config.showVisualizer ? 'bg-white' : 'bg-white/15'
                  }`}
                >
                  <span
                    className={`block h-3.5 w-3.5 rounded-full transition-transform ${
                      config.showVisualizer
                        ? 'translate-x-[19px] bg-zinc-950'
                        : 'translate-x-[3px] bg-zinc-300'
                    }`}
                  />
                </button>
              </div>
            </section>
          </>
        )}

        {/* TAB 2: SOFT CLOUDS & ATMOSPHERE */}
        {activeTab === 'clouds' && (
          <>
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-zinc-100">
                  Soft Clouds Backdrop
                </h3>
                <button
                  type="button"
                  onClick={() => cloudUploadRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 transition-colors hover:text-white whitespace-nowrap shrink-0"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Upload Sky
                </button>
                <input
                  ref={cloudUploadRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageUpload(e, 'cloud')}
                  className="hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {CLOUD_PRESETS.map((cloud) => {
                  const selected =
                    !config.customCloudUrl && config.cloudId === cloud.id;
                  return (
                    <button
                      key={cloud.id}
                      type="button"
                      onClick={() =>
                        onUpdateConfig({
                          cloudId: cloud.id,
                          customCloudUrl: null,
                        })
                      }
                      className={`group relative aspect-[4/3] overflow-hidden rounded-xl text-left transition-all focus-visible:outline-2 focus-visible:outline-white ${
                        selected
                          ? 'ring-2 ring-white'
                          : 'ring-1 ring-white/10 hover:ring-white/30'
                      }`}
                      style={{ background: cloud.gradientFallback }}
                    >
                      {cloud.src && (
                        <img
                          src={cloud.src}
                          alt={cloud.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      )}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-3 pt-6 pb-2.5">
                        <span className="block truncate text-xs font-medium text-white">
                          {cloud.name}
                        </span>
                        <span className="block truncate text-[10px] text-zinc-300">
                          {cloud.tone}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {config.customCloudUrl && (
                <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-zinc-300">
                  <span className="truncate">Custom cloud backdrop active</span>
                  <button
                    type="button"
                    onClick={() => onUpdateConfig({ customCloudUrl: null })}
                    className="ml-2 inline-flex items-center gap-1 text-zinc-400 hover:text-white whitespace-nowrap shrink-0"
                  >
                    <X className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              )}
            </section>

            <hr className="border-white/[0.07]" />

            <section className="space-y-4">
              <div className="space-y-2">
                <h3 className="text-sm font-medium text-zinc-100">
                  Color Grade Mood
                </h3>
                <div className="grid grid-cols-5 gap-1 rounded-lg bg-white/[0.04] p-1">
                  {COLOR_GRADE_OPTIONS.map((grade) => (
                    <button
                      key={grade.id}
                      type="button"
                      onClick={() => onUpdateConfig({ colorGrade: grade.id })}
                      className={`rounded-md px-1.5 py-1.5 text-[10px] font-medium transition-colors whitespace-nowrap truncate ${
                        config.colorGrade === grade.id
                          ? 'bg-white text-zinc-950'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {grade.label.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>

              <h3 className="text-sm font-medium text-zinc-100 pt-1">
                Atmospheric Polish
              </h3>

              <div className="flex items-center justify-between">
                <div>
                  <span className="block text-xs font-medium text-zinc-200">
                    Slow Cloud Drift
                  </span>
                  <span className="block text-[11px] text-zinc-500">
                    Gentle motion behind the floating card
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.cloudMotion}
                  onClick={() =>
                    onUpdateConfig({ cloudMotion: !config.cloudMotion })
                  }
                  className={`relative h-5 w-9 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                    config.cloudMotion ? 'bg-white' : 'bg-white/15'
                  }`}
                >
                  <span
                    className={`block h-3.5 w-3.5 rounded-full transition-transform ${
                      config.cloudMotion
                        ? 'translate-x-[19px] bg-zinc-950'
                        : 'translate-x-[3px] bg-zinc-300'
                    }`}
                  />
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="cloud-softness" className="text-zinc-300">
                    Cloud Softness
                  </label>
                  <span className="font-mono tabular-nums text-zinc-400">
                    {config.cloudSoftness}%
                  </span>
                </div>
                <input
                  id="cloud-softness"
                  type="range"
                  min={0}
                  max={100}
                  value={config.cloudSoftness}
                  onChange={(e) =>
                    onUpdateConfig({ cloudSoftness: Number(e.target.value) })
                  }
                  className="kumo-slider"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="film-grain" className="text-zinc-300">
                    Analog Film Grain
                  </label>
                  <span className="font-mono tabular-nums text-zinc-400">
                    {config.filmGrain}%
                  </span>
                </div>
                <input
                  id="film-grain"
                  type="range"
                  min={0}
                  max={100}
                  value={config.filmGrain}
                  onChange={(e) =>
                    onUpdateConfig({ filmGrain: Number(e.target.value) })
                  }
                  className="kumo-slider"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="card-scale" className="text-zinc-300">
                    Card Framing Scale
                  </label>
                  <span className="font-mono tabular-nums text-zinc-400">
                    {config.cardScale}%
                  </span>
                </div>
                <input
                  id="card-scale"
                  type="range"
                  min={88}
                  max={106}
                  value={config.cardScale}
                  onChange={(e) =>
                    onUpdateConfig({ cardScale: Number(e.target.value) })
                  }
                  className="kumo-slider"
                />
              </div>

              <div className="border-t border-white/[0.07] pt-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
                    <CloudSun className="h-3.5 w-3.5 text-zinc-300" />
                    Cuaca Real-Time di Kartu
                  </div>
                  {onOpenWeatherView && (
                    <button
                      type="button"
                      onClick={onOpenWeatherView}
                      className="text-[11px] font-medium text-zinc-400 transition-colors hover:text-white whitespace-nowrap shrink-0"
                    >
                      Buka Cuaca →
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <span className="truncate text-[11px] text-zinc-400">
                    {weatherSummary || 'Pilih lokasi di tab Cuaca untuk data live'}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={config.showWeatherOverlay}
                    onClick={() =>
                      onUpdateConfig({
                        showWeatherOverlay: !config.showWeatherOverlay,
                      })
                    }
                    className={`ml-2 relative h-5 w-9 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                      config.showWeatherOverlay ? 'bg-white' : 'bg-white/15'
                    }`}
                  >
                    <span
                      className={`block h-3.5 w-3.5 rounded-full transition-transform ${
                        config.showWeatherOverlay
                          ? 'translate-x-[19px] bg-zinc-950'
                          : 'translate-x-[3px] bg-zinc-300'
                      }`}
                    />
                  </button>
                </div>

                {weatherSummary && onSyncWeatherVibe && (
                  <button
                    type="button"
                    onClick={onSyncWeatherVibe}
                    className="w-full rounded-lg border border-white/12 bg-white/[0.04] px-3 py-2 text-xs font-medium text-zinc-100 transition-colors hover:bg-white/[0.09]"
                  >
                    Sync Awan &amp; Hujan ke Cuaca Sekarang
                  </button>
                )}
              </div>
            </section>
          </>
        )}

        {/* TAB 3: SLOWED & REVERB AUDIO ENGINE */}
        {activeTab === 'sound' && (
          <>
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-zinc-100">
                  MP3 / Audio Track
                </h3>
                <button
                  type="button"
                  onClick={() => audioUploadRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 transition-colors hover:text-white whitespace-nowrap shrink-0"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {customAudioName ? 'Replace MP3' : 'Upload MP3'}
                </button>
                <input
                  ref={audioUploadRef}
                  type="file"
                  multiple
                  accept="audio/*,.mp3,.wav,.m4a,.ogg"
                  onChange={handleAudioFileChange}
                  className="hidden"
                />
              </div>

              {/* Multi-MP3 Drop Zone */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => audioUploadRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    audioUploadRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOverAudio(true);
                }}
                onDragLeave={() => setIsDragOverAudio(false)}
                onDrop={handleAudioDrop}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border border-dashed px-3.5 py-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                  isDragOverAudio
                    ? 'border-white bg-white/[0.08]'
                    : 'border-white/20 bg-white/[0.02] hover:border-white/40 hover:bg-white/[0.04]'
                }`}
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.08] text-white">
                  <Music className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-white">
                    Drop 1 or more MP3 files here
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Builds a local slowed &amp; reverb playlist queue
                  </p>
                </div>
              </div>

              {/* Uploaded MP3 Playlist Queue */}
              {uploadedQueue.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-[11px] text-zinc-400">
                    <span>Your MP3 Queue ({uploadedQueue.length})</span>
                    <button
                      type="button"
                      onClick={onClearCustomAudio}
                      className="text-zinc-400 hover:text-white"
                    >
                      Use Built-In
                    </button>
                  </div>
                  <div className="max-h-40 space-y-1 overflow-y-auto pr-0.5">
                    {uploadedQueue.map((item) => {
                      const active = item.id === activeQueueId && Boolean(customAudioName);
                      return (
                        <div
                          key={item.id}
                          className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 transition-colors ${
                            active
                              ? 'bg-white text-zinc-950'
                              : 'bg-white/[0.04] text-zinc-200 hover:bg-white/[0.08]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onSelectQueueItem(item.id)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <span className="block truncate text-xs font-semibold">
                              {item.title}
                            </span>
                            <span
                              className={`block truncate font-mono text-[10px] tabular-nums ${
                                active ? 'text-zinc-600' : 'text-zinc-400'
                              }`}
                            >
                              {formatTime(item.durationSec)} →{' '}
                              {formatTime(item.durationSec / Math.max(0.5, audioSettings.speed))}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveQueueItem(item.id)}
                            aria-label={`Remove ${item.title}`}
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition-colors ${
                              active
                                ? 'text-zinc-700 hover:bg-black/10'
                                : 'text-zinc-500 hover:bg-white/10 hover:text-white'
                            }`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {!customAudioName && (
                <div className="space-y-1.5 pt-1">
                  <span className="block text-[11px] text-zinc-500">
                    Built-in tracks
                  </span>
                  {TRACK_PRESETS.map((track) => {
                    const active = track.id === activeTrackId;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => onSelectTrack(track.id)}
                        className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                          active
                            ? 'bg-white text-zinc-950'
                            : 'bg-white/[0.03] text-zinc-200 hover:bg-white/[0.07]'
                        }`}
                      >
                        <div className="min-w-0 pr-3">
                          <span className="block truncate text-xs font-semibold">
                            {track.title}
                          </span>
                          <span
                            className={`block truncate text-[11px] ${
                              active ? 'text-zinc-600' : 'text-zinc-400'
                            }`}
                          >
                            {track.artist}
                          </span>
                        </div>
                        <span
                          className={`font-mono text-[11px] tabular-nums shrink-0 ${
                            active ? 'text-zinc-700' : 'text-zinc-500'
                          }`}
                        >
                          {track.bpm} bpm
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              {customAudioName && customOriginalDuration && uploadedQueue.length === 0 && (
                <p className="font-mono text-[11px] tabular-nums text-zinc-400">
                  {formatTime(customOriginalDuration)} →{' '}
                  {formatTime(customOriginalDuration / Math.max(0.5, audioSettings.speed))}
                </p>
              )}
            </section>

            <hr className="border-white/[0.07]" />

            <section className="space-y-4">
              <div className="space-y-2">
                <h3 className="text-sm font-medium text-zinc-100">
                  Audio Mood Presets
                </h3>
                <div className="grid grid-cols-4 gap-1 rounded-lg bg-white/[0.04] p-1">
                  {AUDIO_MOOD_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      title={preset.hint}
                      onClick={() => onUpdateAudio(preset.audio)}
                      className="rounded-md px-1.5 py-1.5 text-[11px] font-medium text-zinc-300 transition-colors hover:bg-white hover:text-zinc-950 whitespace-nowrap"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="speed-slider" className="text-zinc-300">
                    Tape Speed &amp; Pitch
                  </label>
                  <span className="font-mono tabular-nums text-white">
                    {audioSettings.speed.toFixed(2)}×
                  </span>
                </div>
                <input
                  id="speed-slider"
                  type="range"
                  min={0.6}
                  max={1.3}
                  step={0.01}
                  value={audioSettings.speed}
                  onChange={(e) =>
                    onUpdateAudio({ speed: Number(e.target.value) })
                  }
                  className="kumo-slider"
                />
                <div className="flex justify-between text-[10px] text-zinc-500">
                  <span>0.60× Slowed</span>
                  <span>1.00× Normal</span>
                  <span>1.30× Sped Up</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="bass-slider" className="text-zinc-300">
                    Bass Boost
                  </label>
                  <span className="font-mono tabular-nums text-zinc-300">
                    +{audioSettings.bassBoost} dB
                  </span>
                </div>
                <input
                  id="bass-slider"
                  type="range"
                  min={0}
                  max={12}
                  step={1}
                  value={audioSettings.bassBoost}
                  onChange={(e) =>
                    onUpdateAudio({ bassBoost: Number(e.target.value) })
                  }
                  className="kumo-slider"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="echo-slider" className="text-zinc-300">
                    Tape Echo / Delay
                  </label>
                  <span className="font-mono tabular-nums text-zinc-300">
                    {audioSettings.echo}%
                  </span>
                </div>
                <input
                  id="echo-slider"
                  type="range"
                  min={0}
                  max={100}
                  value={audioSettings.echo}
                  onChange={(e) =>
                    onUpdateAudio({ echo: Number(e.target.value) })
                  }
                  className="kumo-slider"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="reverb-slider" className="text-zinc-300">
                    Hall Reverb Depth
                  </label>
                  <span className="font-mono tabular-nums text-zinc-300">
                    {audioSettings.reverb}%
                  </span>
                </div>
                <input
                  id="reverb-slider"
                  type="range"
                  min={0}
                  max={100}
                  value={audioSettings.reverb}
                  onChange={(e) =>
                    onUpdateAudio({ reverb: Number(e.target.value) })
                  }
                  className="kumo-slider"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="warmth-slider" className="text-zinc-300">
                    Low-Pass Tape Warmth
                  </label>
                  <span className="font-mono tabular-nums text-zinc-300">
                    {audioSettings.warmth}%
                  </span>
                </div>
                <input
                  id="warmth-slider"
                  type="range"
                  min={0}
                  max={100}
                  value={audioSettings.warmth}
                  onChange={(e) =>
                    onUpdateAudio({ warmth: Number(e.target.value) })
                  }
                  className="kumo-slider"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="rain-slider" className="text-zinc-300">
                    Soft Rain &amp; Vinyl Air
                  </label>
                  <span className="font-mono tabular-nums text-zinc-300">
                    {audioSettings.rainTexture}%
                  </span>
                </div>
                <input
                  id="rain-slider"
                  type="range"
                  min={0}
                  max={100}
                  value={audioSettings.rainTexture}
                  onChange={(e) =>
                    onUpdateAudio({ rainTexture: Number(e.target.value) })
                  }
                  className="kumo-slider"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="volume-slider" className="text-zinc-300">
                    Master Volume
                  </label>
                  <span className="font-mono tabular-nums text-zinc-300">
                    {audioSettings.volume}%
                  </span>
                </div>
                <input
                  id="volume-slider"
                  type="range"
                  min={0}
                  max={100}
                  value={audioSettings.volume}
                  onChange={(e) =>
                    onUpdateAudio({ volume: Number(e.target.value) })
                  }
                  className="kumo-slider"
                />
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  disabled={isExportingMp3}
                  onClick={() => onExportMp3(customAudioName ? undefined : 30)}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5" />
                  {isExportingMp3
                    ? `Encoding MP3 ${Math.round(mp3Progress * 100)}%`
                    : customAudioName
                      ? 'Download Slowed MP3'
                      : 'Download 30s Slowed MP3'}
                </button>
                {isExportingMp3 && (
                  <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-white transition-[width] duration-150"
                      style={{ width: `${Math.round(mp3Progress * 100)}%` }}
                    />
                  </div>
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </aside>
  );
}
