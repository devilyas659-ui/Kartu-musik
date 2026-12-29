import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Calendar,
  Link2,
  Lock,
  Maximize2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  exportSlowedReverbMp3,
  parseAudioFilename,
} from './audio/exportMp3';
import { SlowedReverbEngine } from './audio/slowedReverbEngine';
import { AdminModal } from './components/AdminModal';
import { ExportView } from './components/ExportView';
import { GalleryView } from './components/GalleryView';
import { InspectorPanel, type InspectorTab } from './components/InspectorPanel';
import { MusicCardStage } from './components/MusicCardStage';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PreReleaseScreen } from './components/PreReleaseScreen';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ShareModal } from './components/ShareModal';
import { TopBar } from './components/TopBar';
import { WeatherView } from './components/WeatherView';
import {
  CHARACTER_PRESETS,
  CLOUD_PRESETS,
  DEFAULT_AUDIO_SETTINGS,
  DEFAULT_CARD_CONFIG,
  TRACK_PRESETS,
} from './data/presets';
import {
  buildCardWeatherLine,
  fetchFullWeatherSnapshot,
  getVibePresetForWeather,
} from './services/weatherService';
import {
  DEFAULT_ADMIN_SETTINGS,
  loadAdminSettings,
  saveAdminSettings,
  type AdminSettings,
} from './types/admin';
import type {
  AudioSettings,
  CardConfig,
  SavedCardItem,
  ScenePreset,
  StudioView,
  UploadedQueueItem,
} from './types/card';
import type {
  FullWeatherSnapshot,
  WeatherLocation,
  WeatherUnits,
} from './types/weather';
import { exportCardAsPng, recordCardVideoClip } from './utils/exportCardCanvas';
import { readShareFromLocation } from './utils/shareLink';

const STORAGE_KEY = 'kumo-tape-studio-v1';
const SAVED_CARDS_KEY = 'kumo-tape-saved-cards-v1';
const WEATHER_LOCATIONS_KEY = 'kumo-tape-weather-locations-v1';
const WEATHER_UNITS_KEY = 'kumo-tape-weather-units-v1';

interface PersistedState {
  config: CardConfig;
  audio: AudioSettings;
  trackId: string;
}

function loadSavedState(): Partial<PersistedState> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<PersistedState>;
  } catch {
    return {};
  }
}

function loadSavedCards(): SavedCardItem[] {
  try {
    const raw = window.localStorage.getItem(SAVED_CARDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedCardItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadSavedWeatherLocations(): WeatherLocation[] {
  try {
    const raw = window.localStorage.getItem(WEATHER_LOCATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as WeatherLocation[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadWeatherUnits(): WeatherUnits {
  try {
    const raw = window.localStorage.getItem(WEATHER_UNITS_KEY);
    return raw === 'IMPERIAL' ? 'IMPERIAL' : 'METRIC';
  } catch {
    return 'METRIC';
  }
}

export function App() {
  const shared = useMemo(() => readShareFromLocation(), []);
  const saved = useMemo(() => loadSavedState(), []);

  const [activeView, setActiveView] = useState<StudioView>('studio');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('card');
  const [adminSettings, setAdminSettings] = useState<AdminSettings>(() =>
    loadAdminSettings()
  );
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const [adminBypassStandby, setAdminBypassStandby] = useState(false);
  const isStandbyVisible =
    !shared.isPlayerView &&
    adminSettings.standbyEnabled &&
    !adminBypassStandby;
  const [isSharePlayerView, setIsSharePlayerView] = useState<boolean>(
    () => shared.isPlayerView
  );
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  const [config, setConfig] = useState<CardConfig>(() => ({
    ...DEFAULT_CARD_CONFIG,
    ...(saved.config ?? {}),
    ...(shared.payload?.c ?? {}),
  }));
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() => ({
    ...DEFAULT_AUDIO_SETTINGS,
    ...(saved.audio ?? {}),
    ...(shared.payload?.a ?? {}),
  }));
  const [activeTrackId, setActiveTrackId] = useState<string>(() => {
    const candidate = shared.payload?.t || saved.trackId || TRACK_PRESETS[0].id;
    return TRACK_PRESETS.some((t) => t.id === candidate)
      ? candidate
      : TRACK_PRESETS[0].id;
  });
  const [customAudioName, setCustomAudioName] = useState<string | null>(null);
  const [customOriginalDuration, setCustomOriginalDuration] = useState<number | null>(null);
  const [uploadedQueue, setUploadedQueue] = useState<UploadedQueueItem[]>([]);
  const [activeQueueId, setActiveQueueId] = useState<string | null>(null);
  const [savedCards, setSavedCards] = useState<SavedCardItem[]>(() =>
    loadSavedCards()
  );

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(54);
  const [duration, setDuration] = useState(
    () => TRACK_PRESETS[0].durationSec / DEFAULT_AUDIO_SETTINGS.speed
  );
  const [visualizerBars, setVisualizerBars] = useState<number[]>([
    0.22, 0.34, 0.48, 0.38, 0.52, 0.28, 0.44, 0.32, 0.58, 0.42, 0.3, 0.46,
    0.36, 0.24, 0.4, 0.26,
  ]);
  const [isLiked, setIsLiked] = useState(false);
  const [isLooping, setIsLooping] = useState(true);
  const [isShuffled, setIsShuffled] = useState(false);
  const [isFullscreenPreview, setIsFullscreenPreview] = useState(false);

  const [isExportingPng, setIsExportingPng] = useState(false);
  const [isExportingMp3, setIsExportingMp3] = useState(false);
  const [mp3Progress, setMp3Progress] = useState(0);
  const [mp3Stage, setMp3Stage] = useState<'rendering' | 'encoding'>('rendering');
  const [isRecordingVideo, setIsRecordingVideo] = useState(false);
  const [recordingProgress, setRecordingProgress] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Real-time weather state (populated purely from live Google Maps Platform APIs)
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [savedWeatherLocations, setSavedWeatherLocations] = useState<WeatherLocation[]>(
    () => loadSavedWeatherLocations()
  );
  const [weatherUnits, setWeatherUnits] = useState<WeatherUnits>(() => loadWeatherUnits());
  const [weatherAutoRefreshMin, setWeatherAutoRefreshMin] = useState<number>(0);
  const [weatherSnapshot, setWeatherSnapshot] = useState<FullWeatherSnapshot | null>(null);
  const [isLoadingWeather, setIsLoadingWeather] = useState(false);
  const [isLocatingGps, setIsLocatingGps] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const engineRef = useRef<SlowedReverbEngine | null>(null);
  const quickAudioInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const activeWeatherLocRef = useRef<WeatherLocation | null>(null);

  const activeTrack = useMemo(
    () => TRACK_PRESETS.find((t) => t.id === activeTrackId) ?? TRACK_PRESETS[0],
    [activeTrackId]
  );

  const activeCharacter = useMemo(
    () =>
      CHARACTER_PRESETS.find((c) => c.id === config.characterId) ??
      CHARACTER_PRESETS[0],
    [config.characterId]
  );

  const activeCloud = useMemo(
    () => CLOUD_PRESETS.find((c) => c.id === config.cloudId) ?? CLOUD_PRESETS[0],
    [config.cloudId]
  );

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  }, []);

  const weatherLine = useMemo(
    () => buildCardWeatherLine(weatherSnapshot, config.weatherOverlayStyle),
    [weatherSnapshot, config.weatherOverlayStyle]
  );

  // Listen for global Google Maps Platform quota events
  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Persist user-picked weather locations and unit preference
  useEffect(() => {
    try {
      window.localStorage.setItem(
        WEATHER_LOCATIONS_KEY,
        JSON.stringify(savedWeatherLocations)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [savedWeatherLocations]);

  useEffect(() => {
    try {
      window.localStorage.setItem(WEATHER_UNITS_KEY, weatherUnits);
    } catch {
      // Ignore storage quota errors
    }
  }, [weatherUnits]);

  const loadWeatherForLocation = useCallback(
    async (loc: WeatherLocation, targetUnits: WeatherUnits, silent = false) => {
      activeWeatherLocRef.current = loc;
      if (!silent) {
        setIsLoadingWeather(true);
        setWeatherError(null);
      }
      try {
        const snap = await fetchFullWeatherSnapshot(loc, targetUnits);
        setWeatherSnapshot(snap);
        if (!snap.current && snap.errors.length > 0) {
          setWeatherError(snap.errors[0]);
        } else {
          setWeatherError(null);
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Gagal memuat data cuaca real-time.';
        setWeatherError(msg);
      } finally {
        if (!silent) setIsLoadingWeather(false);
      }
    },
    []
  );

  // Auto-refresh live weather when enabled and a location is active
  useEffect(() => {
    if (weatherAutoRefreshMin <= 0 || !weatherSnapshot?.location) return;
    const intervalId = window.setInterval(() => {
      const currentLoc = activeWeatherLocRef.current;
      if (currentLoc) {
        void loadWeatherForLocation(currentLoc, weatherUnits, true);
      }
    }, weatherAutoRefreshMin * 60 * 1000);
    return () => window.clearInterval(intervalId);
  }, [
    weatherAutoRefreshMin,
    weatherSnapshot?.location,
    weatherUnits,
    loadWeatherForLocation,
  ]);

  const handleSelectWeatherLocation = useCallback(
    (loc: WeatherLocation) => {
      setSavedWeatherLocations((prev) => {
        const filtered = prev.filter((item) => item.id !== loc.id);
        return [loc, ...filtered].slice(0, 6);
      });
      void loadWeatherForLocation(loc, weatherUnits);
    },
    [loadWeatherForLocation, weatherUnits]
  );

  const handleRemoveSavedLocation = useCallback((id: string) => {
    setSavedWeatherLocations((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleRequestGps = useCallback(() => {
    if (!navigator.geolocation) {
      setWeatherError('Browser ini tidak mendukung deteksi lokasi GPS.');
      return;
    }
    setIsLocatingGps(true);
    setWeatherError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lng = Number(pos.coords.longitude.toFixed(4));
        const loc: WeatherLocation = {
          id: `gps-${lat}-${lng}`,
          name: 'Lokasi Saat Ini',
          subtitle: `${lat.toFixed(2)}, ${lng.toFixed(2)}`,
          latitude: lat,
          longitude: lng,
          source: 'gps',
        };
        setIsLocatingGps(false);
        void loadWeatherForLocation(loc, weatherUnits);
      },
      (geoErr) => {
        setIsLocatingGps(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setWeatherError(
            'Izin lokasi ditolak. Kamu bisa cari kota langsung di kolom pencarian.'
          );
        } else {
          setWeatherError(
            'Lokasi GPS tidak tersedia saat ini. Silakan cari kota di kolom pencarian.'
          );
        }
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  }, [loadWeatherForLocation, weatherUnits]);

  const handleRefreshWeather = useCallback(() => {
    const loc = activeWeatherLocRef.current ?? weatherSnapshot?.location;
    if (loc) {
      void loadWeatherForLocation(loc, weatherUnits);
    }
  }, [loadWeatherForLocation, weatherSnapshot, weatherUnits]);

  const handleChangeWeatherUnits = useCallback(
    (nextUnits: WeatherUnits) => {
      setWeatherUnits(nextUnits);
      const loc = activeWeatherLocRef.current ?? weatherSnapshot?.location;
      if (loc) {
        void loadWeatherForLocation(loc, nextUnits);
      }
    },
    [loadWeatherForLocation, weatherSnapshot]
  );

  const handleSyncWeatherVibe = useCallback(() => {
    if (!weatherSnapshot?.current) return;
    const vibe = getVibePresetForWeather(weatherSnapshot.current);
    setConfig((prev) => ({
      ...prev,
      ...vibe.card,
      customCloudUrl: null,
      showWeatherOverlay: true,
    }));
    setAudioSettings((prev) => ({
      ...prev,
      ...vibe.audio,
    }));
    setActiveView('studio');
    showToast(`Vibe disinkronkan ke ${vibe.label}`);
  }, [weatherSnapshot, showToast]);

  // Initialize Web Audio engine once
  useEffect(() => {
    const engine = new SlowedReverbEngine(audioSettings);
    engine.setTrack(activeTrack);
    engine.seek(54);
    engineRef.current = engine;
    setDuration(engine.getDuration());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist lightweight studio state (excluding large uploaded data URLs)
  useEffect(() => {
    try {
      const safeConfig: CardConfig = {
        ...config,
        customCharacterUrl: null,
        customCloudUrl: null,
      };
      const payload: PersistedState = {
        config: safeConfig,
        audio: audioSettings,
        trackId: activeTrackId,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota issues
    }
  }, [config, audioSettings, activeTrackId]);

  // Sync audio settings with engine
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.applyAudioSettings(audioSettings);
    setDuration(engine.getDuration());
  }, [audioSettings]);

  // Animation loop for playback clock & reactive bars
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;

    const loop = () => {
      const engine = engineRef.current;
      if (engine) {
        setCurrentTime(engine.getCurrentTime());
        setDuration(engine.getDuration());
        setVisualizerBars(engine.getVisualizerBars(16));
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  // Escape closes fullscreen preview lightbox
  useEffect(() => {
    if (!isFullscreenPreview) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreenPreview(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreenPreview]);

  const handleUpdateConfig = useCallback((patch: Partial<CardConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdateAudio = useCallback((patch: Partial<AudioSettings>) => {
    setAudioSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleTogglePlay = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (isPlaying) {
      engine.pause();
      setIsPlaying(false);
    } else {
      engine.play();
      setIsPlaying(true);
    }
  }, [isPlaying]);

  const handleSelectTrack = useCallback((trackId: string, autoPlay = true) => {
    const nextTrack =
      TRACK_PRESETS.find((t) => t.id === trackId) ?? TRACK_PRESETS[0];
    setActiveTrackId(nextTrack.id);
    setActiveQueueId(null);
    setCustomAudioName(null);
    setCustomOriginalDuration(null);

    const engine = engineRef.current;
    if (engine) {
      engine.clearCustomAudio();
      engine.setTrack(nextTrack);
      setCurrentTime(0);
      setDuration(engine.getDuration());
      if (autoPlay) {
        engine.play();
        setIsPlaying(true);
      }
    }

    setConfig((prev) => ({
      ...prev,
      songTitle: nextTrack.title,
      artistName: nextTrack.artist,
      versionLabel: nextTrack.subtitle,
    }));
    setAudioSettings((prev) => ({
      ...prev,
      speed: nextTrack.defaultSpeed,
      reverb: nextTrack.defaultReverb,
      warmth: nextTrack.defaultWarmth,
    }));
  }, []);

  const loadQueueItemById = useCallback(
    async (item: UploadedQueueItem) => {
      const engine = engineRef.current;
      if (!engine) return;
      try {
        const result = await engine.loadCustomAudioFile(item.file);
        setActiveQueueId(item.id);
        setCustomAudioName(item.fileName);
        setCustomOriginalDuration(result.duration);
        setCurrentTime(0);
        setDuration(engine.getDuration());
        setConfig((prev) => ({
          ...prev,
          songTitle: item.title,
          artistName: item.artist ?? prev.artistName,
        }));
        engine.play();
        setIsPlaying(true);
      } catch {
        showToast('Could not play queued audio file.');
      }
    },
    [showToast]
  );

  const handleStepTrack = useCallback(
    (direction: -1 | 1) => {
      if (customAudioName && uploadedQueue.length > 1) {
        const currentIdx = uploadedQueue.findIndex((i) => i.id === activeQueueId);
        let nextIdx: number;
        if (isShuffled) {
          nextIdx = (currentIdx + 1 + Math.floor(Math.random() * (uploadedQueue.length - 1))) % uploadedQueue.length;
        } else {
          nextIdx = (currentIdx + direction + uploadedQueue.length) % uploadedQueue.length;
        }
        const target = uploadedQueue[nextIdx];
        if (target) {
          void loadQueueItemById(target);
        }
        return;
      }

      const idx = TRACK_PRESETS.findIndex((t) => t.id === activeTrackId);
      let nextIdx: number;
      if (isShuffled) {
        nextIdx = (idx + 1 + Math.floor(Math.random() * (TRACK_PRESETS.length - 1))) % TRACK_PRESETS.length;
      } else {
        nextIdx = (idx + direction + TRACK_PRESETS.length) % TRACK_PRESETS.length;
      }
      handleSelectTrack(TRACK_PRESETS[nextIdx].id, true);
    },
    [
      activeTrackId,
      activeQueueId,
      customAudioName,
      handleSelectTrack,
      isShuffled,
      loadQueueItemById,
      uploadedQueue,
    ]
  );

  // Sync repeat/loop setting and auto-next callback with engine
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setLoop(isLooping);
    engine.setOnTrackEnded(() => {
      handleStepTrack(1);
    });
  }, [isLooping, handleStepTrack]);

  // Persist user's saved cards library
  useEffect(() => {
    try {
      window.localStorage.setItem(SAVED_CARDS_KEY, JSON.stringify(savedCards));
    } catch {
      // Ignore storage quota issues
    }
  }, [savedCards]);

  // Global keyboard shortcuts (disabled while typing inside form inputs or in standby mode)
  useEffect(() => {
    if (isStandbyVisible || isAdminModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const engine = engineRef.current;
        if (engine) {
          engine.seek(engine.getCurrentTime() + 5);
          setCurrentTime(engine.getCurrentTime());
          engine.play();
          setIsPlaying(true);
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const engine = engineRef.current;
        if (engine) {
          engine.seek(engine.getCurrentTime() - 5);
          setCurrentTime(engine.getCurrentTime());
          engine.play();
          setIsPlaying(true);
        }
      } else if (e.key === ']') {
        handleStepTrack(1);
      } else if (e.key === '[') {
        handleStepTrack(-1);
      } else if (e.key.toLowerCase() === 'm') {
        setAudioSettings((prev) => ({ ...prev, volume: prev.volume === 0 ? 82 : 0 }));
      } else if (e.key.toLowerCase() === 'f') {
        setIsFullscreenPreview((v) => !v);
      } else if (e.key.toLowerCase() === 's') {
        setIsShareModalOpen(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isStandbyVisible, isAdminModalOpen, handleTogglePlay, handleStepTrack]);

  const handleSeek = useCallback((seconds: number, autoPlay = true) => {
    const engine = engineRef.current;
    if (engine) {
      engine.seek(seconds);
      setCurrentTime(engine.getCurrentTime());
      if (autoPlay) {
        engine.play();
        setIsPlaying(true);
      }
    } else {
      setCurrentTime(seconds);
    }
  }, []);

  const handleUploadAudio = useCallback(
    async (file: File) => {
      const engine = engineRef.current;
      if (!engine) return;
      try {
        const result = await engine.loadCustomAudioFile(file);
        const parsed = parseAudioFilename(file.name);
        const itemId = `q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const newItem: UploadedQueueItem = {
          id: itemId,
          fileName: file.name,
          title: parsed.title,
          artist: parsed.artist,
          durationSec: result.duration,
          file,
        };
        setUploadedQueue((prev) => [...prev, newItem]);
        setActiveQueueId(itemId);
        setCustomAudioName(file.name);
        setCustomOriginalDuration(result.duration);
        setCurrentTime(0);
        setDuration(engine.getDuration());
        setConfig((prev) => ({
          ...prev,
          songTitle: parsed.title,
          artistName: parsed.artist ?? prev.artistName,
        }));
        engine.play();
        setIsPlaying(true);
        showToast(`Loaded "${parsed.title}" into queue`);
      } catch {
        showToast('Could not decode audio file. Try an MP3 or WAV file.');
      }
    },
    [showToast]
  );

  const handleUploadMultipleAudio = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      const [first, ...rest] = files;
      await handleUploadAudio(first);
      if (rest.length > 0) {
        const extraItems: UploadedQueueItem[] = rest.map((file, idx) => {
          const parsed = parseAudioFilename(file.name);
          return {
            id: `q-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
            fileName: file.name,
            title: parsed.title,
            artist: parsed.artist,
            durationSec: 180,
            file,
          };
        });
        setUploadedQueue((prev) => [...prev, ...extraItems]);
        showToast(`Added ${files.length} tracks to your MP3 queue`);
      }
    },
    [handleUploadAudio, showToast]
  );

  const handleSelectQueueItem = useCallback(
    (itemId: string) => {
      const target = uploadedQueue.find((q) => q.id === itemId);
      if (target) {
        void loadQueueItemById(target);
      }
    },
    [uploadedQueue, loadQueueItemById]
  );

  const handleRemoveQueueItem = useCallback(
    (itemId: string) => {
      setUploadedQueue((prev) => prev.filter((q) => q.id !== itemId));
      if (activeQueueId === itemId) {
        setActiveQueueId(null);
        setCustomAudioName(null);
        setCustomOriginalDuration(null);
        if (engineRef.current) {
          engineRef.current.clearCustomAudio();
          engineRef.current.setTrack(activeTrack);
          setCurrentTime(0);
          setDuration(engineRef.current.getDuration());
        }
      }
    },
    [activeQueueId, activeTrack]
  );

  const handleSaveCurrentCard = useCallback(() => {
    const safeConfig: CardConfig = {
      ...config,
      customCharacterUrl: null,
      customCloudUrl: null,
    };
    const item: SavedCardItem = {
      id: `card-${Date.now()}`,
      savedAt: Date.now(),
      name: config.songTitle.trim() || 'Untitled Card',
      trackId: activeTrackId,
      config: safeConfig,
      audio: { ...audioSettings },
    };
    setSavedCards((prev) => [item, ...prev].slice(0, 24));
    showToast(`Saved "${item.name}" to library`);
  }, [config, activeTrackId, audioSettings, showToast]);

  const handleLoadSavedCard = useCallback(
    (item: SavedCardItem) => {
      const track =
        TRACK_PRESETS.find((t) => t.id === item.trackId) ?? TRACK_PRESETS[0];
      setActiveTrackId(track.id);
      setCustomAudioName(null);
      setCustomOriginalDuration(null);
      setActiveQueueId(null);
      if (engineRef.current) {
        engineRef.current.clearCustomAudio();
        engineRef.current.setTrack(track);
        setCurrentTime(42);
        engineRef.current.seek(42);
        setDuration(engineRef.current.getDuration());
      }
      setConfig({ ...DEFAULT_CARD_CONFIG, ...item.config });
      setAudioSettings({ ...DEFAULT_AUDIO_SETTINGS, ...item.audio });
      setActiveView('studio');
      showToast(`Loaded "${item.name}"`);
    },
    [showToast]
  );

  const handleDeleteSavedCard = useCallback(
    (id: string) => {
      setSavedCards((prev) => prev.filter((item) => item.id !== id));
      showToast('Removed saved card');
    },
    [showToast]
  );

  const handleClearCustomAudio = useCallback(() => {
    const engine = engineRef.current;
    setCustomAudioName(null);
    setCustomOriginalDuration(null);
    setActiveQueueId(null);
    if (engine) {
      engine.clearCustomAudio();
      engine.setTrack(activeTrack);
      setCurrentTime(0);
      setDuration(engine.getDuration());
    }
  }, [activeTrack]);

  const handleExportMp3 = useCallback(
    async (builtInDurationSec?: number) => {
      if (isExportingMp3) return;
      const engine = engineRef.current;
      setIsExportingMp3(true);
      setMp3Progress(0.04);
      setMp3Stage('rendering');
      try {
        const result = await exportSlowedReverbMp3({
          songTitle: config.songTitle,
          settings: audioSettings,
          customBuffer: engine ? engine.getCustomBuffer() : null,
          trackPreset: activeTrack,
          builtInDurationSec: builtInDurationSec ?? 30,
          kbps: 192,
          onProgress: (ratio, stage) => {
            setMp3Progress(ratio);
            setMp3Stage(stage);
          },
        });
        const mb = (result.sizeBytes / (1024 * 1024)).toFixed(1);
        showToast(`Saved ${result.filename} (${mb} MB)`);
      } catch {
        showToast('MP3 export failed — please try again');
      } finally {
        setIsExportingMp3(false);
      }
    },
    [isExportingMp3, config.songTitle, audioSettings, activeTrack, showToast]
  );

  const handleApplyScene = useCallback(
    (scene: ScenePreset) => {
      const track =
        TRACK_PRESETS.find((t) => t.id === scene.trackId) ?? TRACK_PRESETS[0];
      setActiveTrackId(track.id);
      setActiveQueueId(null);
      setCustomAudioName(null);
      setCustomOriginalDuration(null);
      if (engineRef.current) {
        engineRef.current.clearCustomAudio();
        engineRef.current.setTrack(track);
        setCurrentTime(42);
        engineRef.current.seek(42);
        setDuration(engineRef.current.getDuration());
      }
      setConfig((prev) => ({
        ...prev,
        ...scene.card,
        customCharacterUrl: null,
        customCloudUrl: null,
      }));
      setAudioSettings((prev) => ({
        ...prev,
        ...scene.audio,
      }));
      setActiveView('studio');
      showToast(`Applied "${scene.name}" theme`);
    },
    [showToast]
  );

  const handleResetAll = useCallback(() => {
    setConfig(DEFAULT_CARD_CONFIG);
    setAudioSettings(DEFAULT_AUDIO_SETTINGS);
    setActiveTrackId(TRACK_PRESETS[0].id);
    setActiveQueueId(null);
    setCustomAudioName(null);
    setCustomOriginalDuration(null);
    if (engineRef.current) {
      engineRef.current.clearCustomAudio();
      engineRef.current.setTrack(TRACK_PRESETS[0]);
      engineRef.current.seek(54);
      setCurrentTime(54);
      setDuration(engineRef.current.getDuration());
    }
    showToast('Restored default 9:16 card setup');
  }, [showToast]);

  const handleExportPng = useCallback(async () => {
    if (isExportingPng) return;
    setIsExportingPng(true);
    try {
      await exportCardAsPng({
        config,
        character: activeCharacter,
        cloud: activeCloud,
        currentTime,
        duration,
        isPlaying,
        bars: visualizerBars,
        weatherLine,
      });
      showToast('Exported 1080×1920 PNG cover');
    } catch {
      showToast('Export failed — please try again');
    } finally {
      setIsExportingPng(false);
    }
  }, [
    isExportingPng,
    config,
    activeCharacter,
    activeCloud,
    currentTime,
    duration,
    isPlaying,
    visualizerBars,
    weatherLine,
    showToast,
  ]);

  const handleRecordVideo = useCallback(
    async (durationSec: number) => {
      if (isRecordingVideo) return;
      const engine = engineRef.current;
      if (engine && !isPlaying) {
        engine.play();
        setIsPlaying(true);
      }

      setIsRecordingVideo(true);
      setRecordingProgress(0);
      try {
        const audioStream = engine ? engine.getMediaStream() : null;
        const ok = await recordCardVideoClip({
          config,
          character: activeCharacter,
          cloud: activeCloud,
          durationSec,
          audioStream,
          weatherLine,
          getPlaybackState: () => ({
            currentTime: engine ? engine.getCurrentTime() : currentTime,
            duration: engine ? engine.getDuration() : duration,
            isPlaying: true,
            bars: engine ? engine.getVisualizerBars(16) : visualizerBars,
            energy: engine ? engine.getAudioEnergy() : 0.52,
            waveformSamples: engine ? engine.getWaveformSamples(48) : undefined,
          }),
          onProgress: (ratio) => setRecordingProgress(ratio),
        });
        if (ok) {
          showToast(`Saved ${durationSec}s 9:16 slowed & reverb video`);
        } else {
          showToast('Video recording is not supported in this browser');
        }
      } catch {
        showToast('Could not finish video recording');
      } finally {
        setIsRecordingVideo(false);
      }
    },
    [
      isRecordingVideo,
      isPlaying,
      config,
      activeCharacter,
      activeCloud,
      currentTime,
      duration,
      visualizerBars,
      weatherLine,
      showToast,
    ]
  );

  const getAudioEnergy = useCallback(
    () => (engineRef.current ? engineRef.current.getAudioEnergy() : 0),
    []
  );

  const getWaveformSamples = useCallback(
    (count = 48) =>
      engineRef.current
        ? engineRef.current.getWaveformSamples(count)
        : new Array(count).fill(0),
    []
  );

  const handleSelectNav = useCallback((view: StudioView) => {
    if (view === 'audio') {
      setActiveView('studio');
      setInspectorTab('sound');
      return;
    }
    setActiveView(view);
  }, []);

  const isMuted = audioSettings.volume === 0;
  const toggleMute = () => {
    handleUpdateAudio({ volume: isMuted ? 82 : 0 });
  };

  // Persist admin settings whenever changed
  useEffect(() => {
    saveAdminSettings(adminSettings);
  }, [adminSettings]);

  const handleUpdateAdminSettings = useCallback((patch: Partial<AdminSettings>) => {
    setAdminSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetAdminSettings = useCallback(() => {
    setAdminSettings(DEFAULT_ADMIN_SETTINGS);
  }, []);

  const handleEnterPreview = useCallback(() => {
    setAdminBypassStandby(true);
  }, []);

  const handleEnableStandbyMode = useCallback(() => {
    if (engineRef.current) {
      engineRef.current.pause();
    }
    setIsPlaying(false);
    setAdminBypassStandby(false);
    setAdminSettings((prev) => ({ ...prev, standbyEnabled: true }));
    showToast('Aplikasi kembali ke mode Standby / Off');
  }, [showToast]);

  const adminModalElement = (
    <AdminModal
      isOpen={isAdminModalOpen}
      isUnlocked={isAdminUnlocked}
      settings={adminSettings}
      cloudMotion={config.cloudMotion}
      weatherAutoRefreshMin={weatherAutoRefreshMin}
      onClose={() => setIsAdminModalOpen(false)}
      onUnlock={() => setIsAdminUnlocked(true)}
      onLock={() => setIsAdminUnlocked(false)}
      onUpdateSettings={handleUpdateAdminSettings}
      onResetSettings={handleResetAdminSettings}
      onToggleCloudMotion={(enabled) =>
        handleUpdateConfig({ cloudMotion: enabled })
      }
      onChangeWeatherRefresh={setWeatherAutoRefreshMin}
      onEnterStudio={() => {
        setAdminBypassStandby(true);
        setIsAdminModalOpen(false);
        showToast('Masuk Preview Studio (Mode Admin)');
      }}
      onNotify={showToast}
    />
  );

  if (isStandbyVisible) {
    return (
      <>
        <PreReleaseScreen
          settings={adminSettings}
          onEnterPreview={handleEnterPreview}
          onOpenAdmin={() => setIsAdminModalOpen(true)}
        />
        {adminModalElement}
        <OfflineIndicator />
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed left-5 bottom-5 z-50 rounded-lg border border-white/15 bg-zinc-950/95 px-4 py-2.5 text-xs font-medium text-white shadow-xl"
          >
            {toastMessage}
          </div>
        )}
      </>
    );
  }

  if (isSharePlayerView) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#09090B] px-5 py-8 text-zinc-100">
        <div className="w-full max-w-[392px]">
          <MusicCardStage
            config={config}
            character={activeCharacter}
            cloud={activeCloud}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={duration}
            visualizerBars={visualizerBars}
            isLiked={isLiked}
            isLooping={isLooping}
            isShuffled={isShuffled}
            audioSpeed={audioSettings.speed}
            weatherLine={weatherLine}
            getAudioEnergy={getAudioEnergy}
            getWaveformSamples={getWaveformSamples}
            onTogglePlay={handleTogglePlay}
            onPrevTrack={() => handleStepTrack(-1)}
            onNextTrack={() => handleStepTrack(1)}
            onSeek={handleSeek}
            onToggleLike={() => setIsLiked((v) => !v)}
            onToggleLoop={() => setIsLooping((v) => !v)}
            onToggleShuffle={() => setIsShuffled((v) => !v)}
          />

          <div className="mt-5 flex items-center justify-between gap-4 px-1">
            <span className="font-mono text-[11px] tabular-nums text-zinc-400">
              {audioSettings.speed.toFixed(2)}× · {audioSettings.reverb}% reverb
            </span>

            <div className="flex items-center gap-3">
              <PWAInstallButton
                variant="subtle"
                appName={adminSettings.appName.trim() || 'Kumo Tape'}
              />
              <button
                type="button"
                onClick={() => setIsShareModalOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 transition-colors hover:text-white whitespace-nowrap shrink-0"
              >
                <Link2 className="h-3.5 w-3.5" />
                Bagikan
              </button>
              <button
                type="button"
                onClick={() => setIsSharePlayerView(false)}
                className="rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 whitespace-nowrap shrink-0"
              >
                Edit di Studio
              </button>
            </div>
          </div>
        </div>

        <ShareModal
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          config={config}
          audioSettings={audioSettings}
          trackId={activeTrackId}
          hasLocalCustomMedia={Boolean(
            config.customCharacterUrl || config.customCloudUrl || customAudioName
          )}
          publicAppUrl={adminSettings.publicAppUrl}
          githubUrl={adminSettings.githubUrl}
          onPreviewPlayerView={() => setIsSharePlayerView(true)}
          onNotify={showToast}
        />

        <OfflineIndicator />

        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed right-5 bottom-5 z-50 rounded-lg border border-white/15 bg-zinc-950/95 px-4 py-2.5 text-xs font-medium text-white shadow-xl"
          >
            {toastMessage}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col">
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <TopBar
        brandName={adminSettings.appName}
        activeView={
          activeView === 'studio' && inspectorTab === 'sound'
            ? 'audio'
            : activeView
        }
        onSelectView={handleSelectNav}
        onQuickExportPng={handleExportPng}
        isExporting={isExportingPng}
      />

      <main className="flex-1">
        {activeView === 'studio' && (
          <div className="mx-auto max-w-[1360px] px-6 py-8 lg:py-10">
            <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[1fr_430px] xl:gap-14">
              {/* Left / Center Focal Anchor: Live 9:16 Slowed & Reverb Card Stage */}
              <div className="flex flex-col items-center">
                <div className="w-full max-w-[388px]">
                  <MusicCardStage
                    config={config}
                    character={activeCharacter}
                    cloud={activeCloud}
                    isPlaying={isPlaying}
                    currentTime={currentTime}
                    duration={duration}
                    visualizerBars={visualizerBars}
                    isLiked={isLiked}
                    isLooping={isLooping}
                    isShuffled={isShuffled}
                    audioSpeed={audioSettings.speed}
                    weatherLine={weatherLine}
                    getAudioEnergy={getAudioEnergy}
                    getWaveformSamples={getWaveformSamples}
                    onTogglePlay={handleTogglePlay}
                    onPrevTrack={() => handleStepTrack(-1)}
                    onNextTrack={() => handleStepTrack(1)}
                    onSeek={handleSeek}
                    onToggleLike={() => setIsLiked((v) => !v)}
                    onToggleLoop={() => setIsLooping((v) => !v)}
                    onToggleShuffle={() => setIsShuffled((v) => !v)}
                  />

                  {/* Quiet unboxed metadata + practical stage actions directly below 9:16 card */}
                  <div className="mt-4 flex items-center justify-between gap-2 px-1">
                    <div className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-zinc-400 whitespace-nowrap">
                      <span>9:16</span>
                      <span aria-hidden="true">·</span>
                      <span>{audioSettings.speed.toFixed(2)}×</span>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={handleEnableStandbyMode}
                        title={`Kembali ke mode off / rilis ${adminSettings.releaseDateLabel}`}
                        className="inline-flex items-center gap-1 text-zinc-400 transition-colors hover:text-white whitespace-nowrap shrink-0"
                      >
                        <Calendar className="h-3 w-3" />
                        <span>Off</span>
                      </button>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => setIsAdminModalOpen(true)}
                        title="Buka Panel Admin"
                        className="inline-flex items-center gap-1 text-zinc-400 transition-colors hover:text-white whitespace-nowrap shrink-0"
                      >
                        <Lock className="h-3 w-3" />
                        <span>Admin</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={handleSaveCurrentCard}
                        title="Save card to library"
                        className="inline-flex items-center gap-1 text-xs text-zinc-300 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-white whitespace-nowrap shrink-0"
                      >
                        <BookmarkPlus className="h-3.5 w-3.5" />
                        <span>Save</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsShareModalOpen(true)}
                        className="inline-flex items-center gap-1 text-xs text-zinc-300 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-white whitespace-nowrap shrink-0"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        <span>Share</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => quickAudioInputRef.current?.click()}
                        className="inline-flex items-center gap-1 text-xs text-zinc-400 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-white whitespace-nowrap shrink-0"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>{customAudioName ? 'MP3' : 'Add MP3'}</span>
                      </button>
                      <input
                        ref={quickAudioInputRef}
                        type="file"
                        multiple
                        accept="audio/*,.mp3,.wav,.m4a,.ogg"
                        onChange={(e) => {
                          const files = Array.from(e.target.files ?? []);
                          if (files.length > 1) {
                            void handleUploadMultipleAudio(files);
                          } else if (files[0]) {
                            void handleUploadAudio(files[0]);
                          }
                          e.target.value = '';
                        }}
                        className="hidden"
                      />

                      <button
                        type="button"
                        onClick={toggleMute}
                        aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                        className="inline-flex items-center text-xs text-zinc-400 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-white whitespace-nowrap shrink-0"
                      >
                        {isMuted ? (
                          <VolumeX className="h-3.5 w-3.5" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsFullscreenPreview(true)}
                        aria-label="Full screen preview"
                        className="inline-flex items-center text-xs text-zinc-400 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-white whitespace-nowrap shrink-0"
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Clean Minimalist Studio Inspector */}
              <div className="w-full">
                <div className="mb-5 flex items-start justify-between gap-3">
                  <div>
                    <h1 className="text-xl font-semibold tracking-tight text-white [text-wrap:balance]">
                      Slowed &amp; Reverb Card Studio
                    </h1>
                    <p className="mt-1 text-sm text-zinc-400">
                      Customize the anime portrait card, soft cloud sky, matte
                      black music player base, and live reverb audio.
                    </p>
                  </div>
                  <PWAInstallButton
                    variant="subtle"
                    appName={adminSettings.appName.trim() || 'Kumo Tape'}
                  />
                </div>

                <InspectorPanel
                  activeTab={inspectorTab}
                  onTabChange={setInspectorTab}
                  config={config}
                  onUpdateConfig={handleUpdateConfig}
                  audioSettings={audioSettings}
                  onUpdateAudio={handleUpdateAudio}
                  activeTrackId={activeTrackId}
                  onSelectTrack={handleSelectTrack}
                  customAudioName={customAudioName}
                  customOriginalDuration={customOriginalDuration}
                  uploadedQueue={uploadedQueue}
                  activeQueueId={activeQueueId}
                  onSelectQueueItem={handleSelectQueueItem}
                  onRemoveQueueItem={handleRemoveQueueItem}
                  isExportingMp3={isExportingMp3}
                  mp3Progress={mp3Progress}
                  onUploadAudio={handleUploadAudio}
                  onUploadMultipleAudio={handleUploadMultipleAudio}
                  onClearCustomAudio={handleClearCustomAudio}
                  onExportMp3={handleExportMp3}
                  onResetAll={handleResetAll}
                  weatherSummary={weatherLine}
                  onOpenWeatherView={() => setActiveView('weather')}
                  onSyncWeatherVibe={handleSyncWeatherVibe}
                />
              </div>
            </div>
          </div>
        )}

        {activeView === 'weather' && (
          <WeatherView
            snapshot={weatherSnapshot}
            units={weatherUnits}
            autoRefreshMin={weatherAutoRefreshMin}
            isLoading={isLoadingWeather}
            isLocatingGps={isLocatingGps}
            errorMessage={weatherError}
            savedLocations={savedWeatherLocations}
            config={config}
            onSelectLocation={handleSelectWeatherLocation}
            onRemoveSavedLocation={handleRemoveSavedLocation}
            onRequestGps={handleRequestGps}
            onRefresh={handleRefreshWeather}
            onChangeUnits={handleChangeWeatherUnits}
            onChangeAutoRefresh={setWeatherAutoRefreshMin}
            onSyncWeatherVibe={handleSyncWeatherVibe}
            onUpdateConfig={handleUpdateConfig}
          />
        )}

        {activeView === 'gallery' && (
          <GalleryView
            savedCards={savedCards}
            onSaveCurrentCard={handleSaveCurrentCard}
            onLoadSavedCard={handleLoadSavedCard}
            onDeleteSavedCard={handleDeleteSavedCard}
            onApplyScene={handleApplyScene}
          />
        )}

        {activeView === 'export' && (
          <ExportView
            config={config}
            character={activeCharacter}
            cloud={activeCloud}
            audioSettings={audioSettings}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={duration}
            visualizerBars={visualizerBars}
            isLiked={isLiked}
            isLooping={isLooping}
            weatherLine={weatherLine}
            getAudioEnergy={getAudioEnergy}
            getWaveformSamples={getWaveformSamples}
            isExportingPng={isExportingPng}
            isRecordingVideo={isRecordingVideo}
            recordingProgress={recordingProgress}
            customAudioName={customAudioName}
            customOriginalDuration={customOriginalDuration}
            isExportingMp3={isExportingMp3}
            mp3Progress={mp3Progress}
            mp3Stage={mp3Stage}
            onTogglePlay={handleTogglePlay}
            onPrevTrack={() => handleStepTrack(-1)}
            onNextTrack={() => handleStepTrack(1)}
            onSeek={handleSeek}
            onToggleLike={() => setIsLiked((v) => !v)}
            onToggleLoop={() => setIsLooping((v) => !v)}
            onExportPng={handleExportPng}
            onRecordVideo={handleRecordVideo}
            onExportMp3={handleExportMp3}
            onOpenShareModal={() => setIsShareModalOpen(true)}
          />
        )}
      </main>

      <ShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        config={config}
        audioSettings={audioSettings}
        trackId={activeTrackId}
        hasLocalCustomMedia={Boolean(
          config.customCharacterUrl || config.customCloudUrl || customAudioName
        )}
        publicAppUrl={adminSettings.publicAppUrl}
        githubUrl={adminSettings.githubUrl}
        onPreviewPlayerView={() => setIsSharePlayerView(true)}
        onNotify={showToast}
      />

      {/* Fullscreen 9:16 Lightbox Preview */}
      {isFullscreenPreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full screen 9:16 card preview"
          onClick={() => setIsFullscreenPreview(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-6 backdrop-blur-md"
        >
          <button
            type="button"
            onClick={() => setIsFullscreenPreview(false)}
            aria-label="Close fullscreen preview"
            className="fixed top-5 right-5 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-zinc-900/90 text-white transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-white"
          >
            <X className="h-5 w-5" />
          </button>

          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[420px]"
            style={{ maxHeight: '90vh' }}
          >
            <MusicCardStage
              config={config}
              character={activeCharacter}
              cloud={activeCloud}
              isPlaying={isPlaying}
              currentTime={currentTime}
              duration={duration}
              visualizerBars={visualizerBars}
              isLiked={isLiked}
              isLooping={isLooping}
              isShuffled={isShuffled}
              audioSpeed={audioSettings.speed}
              weatherLine={weatherLine}
              getAudioEnergy={getAudioEnergy}
              getWaveformSamples={getWaveformSamples}
              onTogglePlay={handleTogglePlay}
              onPrevTrack={() => handleStepTrack(-1)}
              onNextTrack={() => handleStepTrack(1)}
              onSeek={handleSeek}
              onToggleLike={() => setIsLiked((v) => !v)}
              onToggleLoop={() => setIsLooping((v) => !v)}
              onToggleShuffle={() => setIsShuffled((v) => !v)}
            />
          </div>
        </div>
      )}

      {adminModalElement}
      <OfflineIndicator />

      {/* Subtle plain-text feedback toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 bottom-5 z-40 rounded-lg border border-white/15 bg-zinc-950/95 px-4 py-2.5 text-xs font-medium text-white shadow-xl"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default App;
