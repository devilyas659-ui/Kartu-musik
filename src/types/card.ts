export type CardFrameStyle = 'obsidian' | 'minimal-white' | 'borderless';
export type TitleFontStyle = 'sans' | 'editorial';
export type OverlayPlacement = 'unified-card' | 'split-caption';
export type StudioView = 'studio' | 'gallery' | 'audio' | 'weather' | 'export';
export type WaveStyle = 'ribbon' | 'bars' | 'horizon' | 'off';
export type ColorGrade = 'none' | 'cool' | 'warm' | 'twilight' | 'mono';
export type WeatherOverlayStyle = 'minimal' | 'detailed';

export interface CharacterPreset {
  id: string;
  name: string;
  mood: string;
  src: string;
  focalPosition: string;
}

export interface CloudPreset {
  id: string;
  name: string;
  tone: string;
  src: string | null;
  gradientFallback: string;
  scrimTint: string;
}

export interface SynthChord {
  notes: number[]; // MIDI note numbers
  melody: number[]; // 4-step gentle arpeggio / melody notes
  bass: number;
}

export interface TrackPreset {
  id: string;
  title: string;
  subtitle: string;
  artist: string;
  bpm: number;
  durationSec: number;
  chords: SynthChord[];
  defaultSpeed: number;
  defaultReverb: number;
  defaultWarmth: number;
}

export interface CardConfig {
  songTitle: string;
  artistName: string;
  versionLabel: string;
  characterId: string;
  customCharacterUrl: string | null;
  cloudId: string;
  customCloudUrl: string | null;
  frameStyle: CardFrameStyle;
  titleFont: TitleFontStyle;
  overlayPlacement: OverlayPlacement;
  cloudMotion: boolean;
  filmGrain: number; // 0 to 100
  cloudSoftness: number; // 0 to 100
  cardScale: number; // 85 to 105
  showVisualizer: boolean;
  waveStyle: WaveStyle;
  waveIntensity: number; // 15 to 100
  showTopCaption: boolean;
  topCaptionText: string;
  colorGrade: ColorGrade;
  showLyric: boolean;
  lyricText: string;
  showWeatherOverlay: boolean;
  weatherOverlayStyle: WeatherOverlayStyle;
}

export interface AudioSettings {
  speed: number; // 0.60 to 1.30
  reverb: number; // 0 to 100
  warmth: number; // 0 to 100 (maps to lowpass frequency)
  rainTexture: number; // 0 to 100
  bassBoost: number; // 0 to 12 dB
  echo: number; // 0 to 100
  volume: number; // 0 to 100
}

export interface AudioMoodPreset {
  id: string;
  label: string;
  hint: string;
  audio: Partial<AudioSettings>;
}

export interface SavedCardItem {
  id: string;
  savedAt: number;
  name: string;
  trackId: string;
  config: CardConfig;
  audio: AudioSettings;
}

export interface UploadedQueueItem {
  id: string;
  fileName: string;
  title: string;
  artist?: string;
  durationSec: number;
  file: File;
}

export interface ScenePreset {
  id: string;
  name: string;
  vibeNote: string;
  trackId: string;
  card: Partial<CardConfig>;
  audio: Partial<AudioSettings>;
}
