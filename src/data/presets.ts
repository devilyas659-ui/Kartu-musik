import animeCloudDream from '../assets/images/anime_face_cloud_dream_1798419005047.jpg';
import animeGoldenDusk from '../assets/images/anime_face_golden_dusk_1798419005000.jpg';
import animeMidnightRain from '../assets/images/anime_face_midnight_rain_1798419004063.jpg';
import cloudsSilverOvercast from '../assets/images/clouds_silver_overcast_1798419007392.jpg';
import cloudsSoftDawn from '../assets/images/clouds_soft_dawn_1798419005364.jpg';
import cloudsTwilightHaze from '../assets/images/clouds_twilight_haze_1798419007536.jpg';
import type {
  AudioMoodPreset,
  AudioSettings,
  CardConfig,
  CharacterPreset,
  CloudPreset,
  ColorGrade,
  ScenePreset,
  TrackPreset,
} from '../types/card';

export const COLOR_GRADE_OPTIONS: {
  id: ColorGrade;
  label: string;
  cssFilter: string;
}[] = [
  { id: 'none', label: 'Original', cssFilter: 'none' },
  { id: 'cool', label: 'Cool Mist', cssFilter: 'saturate(0.84) hue-rotate(8deg) brightness(0.98)' },
  { id: 'warm', label: 'Warm Dusk', cssFilter: 'sepia(0.18) saturate(1.06) brightness(0.99)' },
  { id: 'twilight', label: 'Twilight', cssFilter: 'saturate(0.9) hue-rotate(-14deg) contrast(1.05) brightness(0.93)' },
  { id: 'mono', label: 'Noir Mono', cssFilter: 'grayscale(0.92) contrast(1.08) brightness(0.96)' },
];

export const AUDIO_MOOD_PRESETS: AudioMoodPreset[] = [
  {
    id: 'classic-slowed',
    label: 'Classic',
    hint: '0.82× · Balanced reverb',
    audio: { speed: 0.82, reverb: 72, warmth: 64, rainTexture: 22, bassBoost: 3, echo: 18 },
  },
  {
    id: 'deep-cathedral',
    label: 'Cathedral',
    hint: '0.72× · Deep space',
    audio: { speed: 0.72, reverb: 94, warmth: 74, rainTexture: 26, bassBoost: 6, echo: 42 },
  },
  {
    id: 'rainy-lofi',
    label: 'Rainy Tape',
    hint: '0.86× · Soft rain & warmth',
    audio: { speed: 0.86, reverb: 58, warmth: 84, rainTexture: 64, bassBoost: 4, echo: 24 },
  },
  {
    id: 'nightcore',
    label: 'Sped Up',
    hint: '1.18× · Bright & fast',
    audio: { speed: 1.18, reverb: 24, warmth: 18, rainTexture: 0, bassBoost: 2, echo: 8 },
  },
];

export const CHARACTER_PRESETS: CharacterPreset[] = [
  {
    id: 'cloud-dream',
    name: 'Sora — Afternoon Gaze',
    mood: 'Calm blue daylight',
    src: animeCloudDream,
    focalPosition: 'center 22%',
  },
  {
    id: 'midnight-rain',
    name: 'Yuki — Late Headphones',
    mood: 'Quiet lavender dusk',
    src: animeMidnightRain,
    focalPosition: 'center 20%',
  },
  {
    id: 'golden-dusk',
    name: 'Haru — Evening Horizon',
    mood: 'Warm sunset glow',
    src: animeGoldenDusk,
    focalPosition: 'center 25%',
  },
];

export const CLOUD_PRESETS: CloudPreset[] = [
  {
    id: 'soft-dawn',
    name: 'Soft Dawn Clouds',
    tone: 'Powder blue & warm ivory',
    src: cloudsSoftDawn,
    gradientFallback:
      'linear-gradient(180deg, #B9D4E8 0%, #DCE6EE 42%, #F1E8DF 78%, #C8D3DC 100%)',
    scrimTint: 'rgba(12, 16, 24, 0.14)',
  },
  {
    id: 'twilight-haze',
    name: 'Twilight Haze',
    tone: 'Periwinkle & pale mist',
    src: cloudsTwilightHaze,
    gradientFallback:
      'linear-gradient(180deg, #4B5B82 0%, #8A8FB5 48%, #C5BED6 78%, #EADAD2 100%)',
    scrimTint: 'rgba(10, 12, 22, 0.18)',
  },
  {
    id: 'silver-overcast',
    name: 'Silver Overcast',
    tone: 'Pearlescent cool mist',
    src: cloudsSilverOvercast,
    gradientFallback:
      'linear-gradient(180deg, #9FB2C0 0%, #CFD9E0 46%, #E8ECEE 76%, #AEB9C2 100%)',
    scrimTint: 'rgba(10, 14, 18, 0.14)',
  },
  {
    id: 'amber-veil',
    name: 'Afterglow Veil',
    tone: 'Procedural dusk mist',
    src: null,
    gradientFallback:
      'radial-gradient(circle at 22% 24%, rgba(255, 229, 204, 0.85) 0%, transparent 52%), radial-gradient(circle at 80% 42%, rgba(214, 196, 224, 0.7) 0%, transparent 55%), radial-gradient(circle at 46% 78%, rgba(246, 206, 182, 0.72) 0%, transparent 58%), linear-gradient(180deg, #566480 0%, #8E8FA8 38%, #D8B9B3 74%, #EED6C4 100%)',
    scrimTint: 'rgba(14, 12, 18, 0.16)',
  },
];

export const TRACK_PRESETS: TrackPreset[] = [
  {
    id: 'drifting-above-june',
    title: 'Drifting Above June',
    subtitle: 'slowed + reverb',
    artist: 'kumo archive',
    bpm: 78,
    durationSec: 204,
    defaultSpeed: 0.82,
    defaultReverb: 72,
    defaultWarmth: 64,
    // Fmaj7 -> Em7 -> Dm9 -> Cmaj9
    chords: [
      { bass: 41, notes: [53, 57, 60, 64, 67], melody: [72, 76, 74, 72] },
      { bass: 40, notes: [52, 55, 59, 62, 67], melody: [71, 74, 72, 67] },
      { bass: 38, notes: [50, 53, 57, 60, 64], melody: [69, 72, 71, 69] },
      { bass: 36, notes: [48, 52, 55, 59, 62], melody: [67, 71, 72, 74] },
    ],
  },
  {
    id: '2am-train-window',
    title: '2:14 AM Train Window',
    subtitle: 'slowed + reverb',
    artist: 'sora tape',
    bpm: 72,
    durationSec: 228,
    defaultSpeed: 0.78,
    defaultReverb: 80,
    defaultWarmth: 54,
    // Ebmaj7 -> Cm9 -> Abmaj7 -> Bb6
    chords: [
      { bass: 39, notes: [51, 55, 58, 62, 65], melody: [70, 74, 72, 70] },
      { bass: 36, notes: [48, 51, 55, 58, 62], melody: [67, 70, 72, 74] },
      { bass: 44, notes: [56, 60, 63, 67, 70], melody: [75, 74, 72, 70] },
      { bass: 46, notes: [53, 58, 62, 65, 67], melody: [70, 72, 69, 67] },
    ],
  },
  {
    id: 'paper-clouds',
    title: 'Paper Clouds (Outro)',
    subtitle: 'slowed + reverb',
    artist: 'mira.fm',
    bpm: 82,
    durationSec: 186,
    defaultSpeed: 0.85,
    defaultReverb: 65,
    defaultWarmth: 70,
    // Dmaj9 -> Bm7 -> Gmaj7 -> A13
    chords: [
      { bass: 38, notes: [50, 54, 57, 61, 64], melody: [73, 76, 74, 69] },
      { bass: 35, notes: [47, 50, 54, 57, 61], melody: [71, 74, 73, 69] },
      { bass: 43, notes: [55, 59, 62, 66, 69], melody: [74, 76, 73, 71] },
      { bass: 45, notes: [52, 57, 61, 64, 66], melody: [73, 71, 69, 66] },
    ],
  },
  {
    id: 'last-bus-to-shibuya',
    title: 'Last Bus After Rain',
    subtitle: 'slowed + reverb',
    artist: 'nocturne club',
    bpm: 74,
    durationSec: 215,
    defaultSpeed: 0.8,
    defaultReverb: 76,
    defaultWarmth: 58,
    // Bbmaj7 -> Am7 -> Gm9 -> Fmaj9
    chords: [
      { bass: 46, notes: [53, 58, 62, 65, 69], melody: [74, 77, 76, 72] },
      { bass: 45, notes: [52, 57, 60, 64, 67], melody: [72, 76, 74, 72] },
      { bass: 43, notes: [50, 55, 58, 62, 65], melody: [70, 74, 72, 69] },
      { bass: 41, notes: [48, 53, 57, 60, 64], melody: [69, 72, 74, 76] },
    ],
  },
];

export const DEFAULT_CARD_CONFIG: CardConfig = {
  songTitle: 'Drifting Above June',
  artistName: 'kumo archive',
  versionLabel: 'slowed + reverb',
  characterId: 'cloud-dream',
  customCharacterUrl: null,
  cloudId: 'soft-dawn',
  customCloudUrl: null,
  frameStyle: 'obsidian',
  titleFont: 'sans',
  overlayPlacement: 'unified-card',
  cloudMotion: false,
  filmGrain: 24,
  cloudSoftness: 12,
  cardScale: 100,
  showVisualizer: true,
  waveStyle: 'ribbon',
  waveIntensity: 68,
  showTopCaption: true,
  topCaptionText: 'slowed & reverb',
  colorGrade: 'none',
  showLyric: false,
  lyricText: 'drifting somewhere between clouds and memory',
  showWeatherOverlay: true,
  weatherOverlayStyle: 'minimal',
};

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  speed: 0.82,
  reverb: 72,
  warmth: 64,
  rainTexture: 22,
  bassBoost: 3,
  echo: 18,
  volume: 82,
};

export const SCENE_PRESETS: ScenePreset[] = [
  {
    id: 'dawn-nostalgia',
    name: 'Dawn Nostalgia',
    vibeNote: 'Soft daylight clouds · Matte black card base',
    trackId: 'drifting-above-june',
    card: {
      songTitle: 'Drifting Above June',
      artistName: 'kumo archive',
      versionLabel: 'slowed + reverb',
      characterId: 'cloud-dream',
      cloudId: 'soft-dawn',
      frameStyle: 'obsidian',
      titleFont: 'sans',
      overlayPlacement: 'unified-card',
      filmGrain: 24,
      cloudSoftness: 10,
      waveStyle: 'ribbon',
      waveIntensity: 68,
      showTopCaption: true,
      topCaptionText: 'slowed & reverb',
    },
    audio: { speed: 0.82, reverb: 72, warmth: 64, rainTexture: 22 },
  },
  {
    id: 'midnight-headphones',
    name: 'Midnight Headphones',
    vibeNote: 'Velvet twilight sky · Deep hall reverb',
    trackId: '2am-train-window',
    card: {
      songTitle: '2:14 AM Train Window',
      artistName: 'sora tape',
      versionLabel: 'slowed + reverb',
      characterId: 'midnight-rain',
      cloudId: 'twilight-haze',
      frameStyle: 'obsidian',
      titleFont: 'editorial',
      overlayPlacement: 'unified-card',
      filmGrain: 32,
      cloudSoftness: 16,
      waveStyle: 'horizon',
      waveIntensity: 78,
      showTopCaption: true,
      topCaptionText: '2:14 am edition',
    },
    audio: { speed: 0.78, reverb: 82, warmth: 52, rainTexture: 38 },
  },
  {
    id: 'golden-sky-outro',
    name: 'Golden Sky Outro',
    vibeNote: 'Afterglow clouds · Clean editorial serif',
    trackId: 'paper-clouds',
    card: {
      songTitle: 'Paper Clouds (Outro)',
      artistName: 'mira.fm',
      versionLabel: 'slowed + reverb',
      characterId: 'golden-dusk',
      cloudId: 'amber-veil',
      frameStyle: 'minimal-white',
      titleFont: 'editorial',
      overlayPlacement: 'split-caption',
      filmGrain: 20,
      cloudSoftness: 8,
      waveStyle: 'bars',
      waveIntensity: 64,
      showTopCaption: true,
      topCaptionText: 'evening tape',
    },
    audio: { speed: 0.85, reverb: 66, warmth: 72, rainTexture: 14 },
  },
  {
    id: 'silver-mist-minimal',
    name: 'Silver Mist Minimal',
    vibeNote: 'Monochrome silver sky · Borderless floating card',
    trackId: 'last-bus-to-shibuya',
    card: {
      songTitle: 'Last Bus After Rain',
      artistName: 'nocturne club',
      versionLabel: 'slowed + reverb',
      characterId: 'cloud-dream',
      cloudId: 'silver-overcast',
      frameStyle: 'borderless',
      titleFont: 'sans',
      overlayPlacement: 'unified-card',
      filmGrain: 28,
      cloudSoftness: 14,
      waveStyle: 'ribbon',
      waveIntensity: 55,
      showTopCaption: false,
      topCaptionText: 'slowed & reverb',
    },
    audio: { speed: 0.8, reverb: 76, warmth: 58, rainTexture: 30 },
  },
];
