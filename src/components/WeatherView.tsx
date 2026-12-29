import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Cloud,
  CloudRain,
  Compass,
  Droplets,
  Eye,
  Gauge,
  LocateFixed,
  Moon,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Wind,
  X,
} from 'lucide-react';
import {
  createAutocompleteSessionToken,
  formatCardinal,
  formatDayName,
  formatLocalTime,
  formatMoonPhase,
  formatTemp,
  formatTempCompact,
  formatUvCategory,
  formatVisibility,
  formatWind,
  getAqiColorCss,
  getVibePresetForWeather,
  getWeatherIconUrl,
  resolvePlacePrediction,
  searchCitiesWithPlaces,
} from '../services/weatherService';
import type { CardConfig } from '../types/card';
import type {
  FullWeatherSnapshot,
  PlaceSuggestionItem,
  WeatherLocation,
  WeatherUnits,
} from '../types/weather';

interface WeatherViewProps {
  snapshot: FullWeatherSnapshot | null;
  units: WeatherUnits;
  autoRefreshMin: number;
  isLoading: boolean;
  isLocatingGps: boolean;
  errorMessage: string | null;
  savedLocations: WeatherLocation[];
  config: CardConfig;
  onSelectLocation: (loc: WeatherLocation) => void;
  onRemoveSavedLocation: (id: string) => void;
  onRequestGps: () => void;
  onRefresh: () => void;
  onChangeUnits: (units: WeatherUnits) => void;
  onChangeAutoRefresh: (minutes: number) => void;
  onSyncWeatherVibe: () => void;
  onUpdateConfig: (patch: Partial<CardConfig>) => void;
}

function WeatherGlyph({
  iconBaseUri,
  alt,
  className = 'h-7 w-7',
}: {
  iconBaseUri?: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = getWeatherIconUrl(iconBaseUri);

  if (!src || failed) {
    return <Cloud className={`${className} text-zinc-300`} />;
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={`${className} object-contain shrink-0`}
    />
  );
}

export function WeatherView({
  snapshot,
  units,
  autoRefreshMin,
  isLoading,
  isLocatingGps,
  errorMessage,
  savedLocations,
  config,
  onSelectLocation,
  onRemoveSavedLocation,
  onRequestGps,
  onRefresh,
  onChangeUnits,
  onChangeAutoRefresh,
  onSyncWeatherVibe,
  onUpdateConfig,
}: WeatherViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestionItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);

  // Close autocomplete dropdown when clicking outside
  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (
        searchWrapRef.current &&
        !searchWrapRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  // Debounced Places API (New) city autocomplete
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setSearchError(null);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      setSearchError(null);
      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = await createAutocompleteSessionToken();
        }
        const results = await searchCitiesWithPlaces(
          trimmed,
          sessionTokenRef.current
        );
        if (!cancelled) {
          setSuggestions(results);
          setDropdownOpen(true);
        }
      } catch (err) {
        if (!cancelled) {
          setSearchError(
            err instanceof Error
              ? err.message
              : 'Tidak bisa memuat saran lokasi.'
          );
        }
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  const handlePickSuggestion = async (item: PlaceSuggestionItem) => {
    setDropdownOpen(false);
    setSearchQuery('');
    setSuggestions([]);
    setSearchError(null);
    try {
      const loc = await resolvePlacePrediction(item);
      sessionTokenRef.current = null;
      onSelectLocation(loc);
    } catch (err) {
      setSearchError(
        err instanceof Error
          ? err.message
          : 'Gagal mengambil koordinat kota.'
      );
    }
  };

  const dailyBounds = useMemo(() => {
    if (!snapshot?.daily?.length) return { min: 0, max: 35 };
    let min = Infinity;
    let max = -Infinity;
    for (const day of snapshot.daily) {
      const lo = day.minTemperature?.degrees;
      const hi = day.maxTemperature?.degrees;
      if (lo !== undefined && lo < min) min = lo;
      if (hi !== undefined && hi > max) max = hi;
    }
    if (!Number.isFinite(min) || !Number.isFinite(max)) {
      return { min: 0, max: 35 };
    }
    return { min, max: Math.max(max, min + 1) };
  }, [snapshot]);

  const vibeSuggestion = useMemo(
    () => (snapshot?.current ? getVibePresetForWeather(snapshot.current) : null),
    [snapshot]
  );

  const current = snapshot?.current ?? null;
  const today = snapshot?.daily?.[0] ?? null;
  const primaryAqi = snapshot?.airQuality?.indexes?.[0] ?? null;
  const localAqi = snapshot?.airQuality?.indexes?.find(
    (idx) => idx.code !== primaryAqi?.code
  );
  const lastUpdatedText = snapshot
    ? formatLocalTime(new Date(snapshot.fetchedAt).toISOString())
    : null;

  return (
    <div className="mx-auto max-w-[1360px] px-6 py-8 lg:py-10 space-y-6">
      {/* Header + Search + Real-Time Controls */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-white">
            Cuaca Real-Time
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Kondisi langit, prakiraan 24 jam &amp; 7 hari, kualitas udara, dan
            sinkronisasi mood ke kartu 9:16.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Unit Switcher */}
          <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#111114] p-0.5">
            {(['METRIC', 'IMPERIAL'] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => onChangeUnits(u)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  units === u
                    ? 'bg-white text-zinc-950'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {u === 'METRIC' ? '°C' : '°F'}
              </button>
            ))}
          </div>

          {/* Auto-refresh interval */}
          <div className="inline-flex items-center rounded-lg border border-white/[0.08] bg-[#111114] p-0.5 text-xs">
            {[
              { min: 0, label: 'Manual' },
              { min: 5, label: '5m' },
              { min: 15, label: '15m' },
            ].map((opt) => (
              <button
                key={opt.min}
                type="button"
                onClick={() => onChangeAutoRefresh(opt.min)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  autoRefreshMin === opt.min
                    ? 'bg-white/15 text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onRequestGps}
            disabled={isLocatingGps}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#111114] px-3 py-1.5 text-xs font-medium text-zinc-100 transition-colors hover:bg-white/[0.07] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <LocateFixed className={`h-3.5 w-3.5 ${isLocatingGps ? 'animate-pulse' : ''}`} />
            {isLocatingGps ? 'Mencari…' : 'Lokasiku'}
          </button>

          {snapshot && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              aria-label="Muat ulang cuaca"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#111114] px-3 py-1.5 text-xs font-medium text-zinc-100 transition-colors hover:bg-white/[0.07] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          )}
        </div>
      </div>

      {/* City Search Bar (Google Places API New) */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div ref={searchWrapRef} className="relative flex-1 max-w-xl">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => {
              if (suggestions.length > 0) setDropdownOpen(true);
            }}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari kota mana saja (mis. Jakarta, Bandung, Tokyo, London)…"
            className="w-full rounded-xl border border-white/[0.1] bg-[#111114] py-2.5 pr-10 pl-10 text-sm text-white placeholder:text-zinc-500 focus:border-white/35 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSuggestions([]);
                setDropdownOpen(false);
              }}
              aria-label="Hapus pencarian"
              className="absolute top-1/2 right-3 -translate-y-1/2 text-zinc-500 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}

          {dropdownOpen && (suggestions.length > 0 || isSearching || searchError) && (
            <div className="absolute right-0 left-0 z-20 mt-2 overflow-hidden rounded-xl border border-white/[0.12] bg-[#141418] shadow-2xl">
              {isSearching && (
                <div className="px-4 py-3 text-xs text-zinc-400">
                  Mencari lokasi…
                </div>
              )}
              {searchError && (
                <div className="px-4 py-3 text-xs text-amber-300">
                  {searchError}
                </div>
              )}
              {!isSearching &&
                suggestions.map((item) => (
                  <button
                    key={item.placeId}
                    type="button"
                    onClick={() => void handlePickSuggestion(item)}
                    className="flex w-full items-start justify-between gap-3 border-b border-white/[0.06] px-4 py-2.5 text-left transition-colors last:border-b-0 hover:bg-white/[0.06]"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-white">
                        {item.primaryText}
                      </span>
                      {item.secondaryText && (
                        <span className="block truncate text-xs text-zinc-400">
                          {item.secondaryText}
                        </span>
                      )}
                    </span>
                  </button>
                ))}
            </div>
          )}
        </div>

        {/* User-saved locations strip */}
        {savedLocations.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {savedLocations.map((loc) => {
              const isActive = snapshot?.location.id === loc.id;
              return (
                <div
                  key={loc.id}
                  className={`inline-flex items-center rounded-lg border text-xs transition-colors ${
                    isActive
                      ? 'border-white/40 bg-white text-zinc-950 font-medium'
                      : 'border-white/[0.1] bg-[#111114] text-zinc-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectLocation(loc)}
                    className="px-3 py-1.5 whitespace-nowrap shrink-0"
                  >
                    {loc.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveSavedLocation(loc.id)}
                    aria-label={`Hapus ${loc.name}`}
                    className={`pr-2 pl-0.5 py-1.5 ${
                      isActive
                        ? 'text-zinc-700 hover:text-zinc-950'
                        : 'text-zinc-500 hover:text-white'
                    }`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Error Message */}
      {errorMessage && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          {errorMessage}
        </div>
      )}

      {/* Empty State before selecting location */}
      {!snapshot && !isLoading && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#111114] px-6 py-16 text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.06] text-zinc-200">
            <CloudRain className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-white">
            Pilih lokasi untuk melihat cuaca real-time
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-zinc-400">
            Izinkan akses GPS atau cari nama kota di atas untuk menampilkan
            suhu langsung, prakiraan 24 jam &amp; 7 hari, kualitas udara (AQI),
            serta peringatan cuaca aktif.
          </p>
          <button
            type="button"
            onClick={onRequestGps}
            disabled={isLocatingGps}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 disabled:opacity-60"
          >
            <LocateFixed className="h-3.5 w-3.5" />
            {isLocatingGps ? 'Mendeteksi lokasi…' : 'Gunakan Lokasi Saat Ini'}
          </button>
        </div>
      )}

      {/* Loading skeleton when fetching first snapshot */}
      {!snapshot && isLoading && (
        <div className="rounded-2xl border border-white/[0.08] bg-[#111114] px-6 py-16 text-center text-sm text-zinc-400">
          Memuat data cuaca real-time…
        </div>
      )}

      {/* Main Live Weather Dashboard */}
      {snapshot && current && (
        <div className="space-y-6">
          {/* Active Public Weather Alerts with Mandatory Attribution */}
          {snapshot.alerts.length > 0 && (
            <section className="space-y-3">
              {snapshot.alerts.map((alert) => (
                <div
                  key={alert.alertId}
                  className="rounded-2xl border border-amber-400/35 bg-amber-500/[0.08] p-4"
                >
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="text-sm font-semibold text-amber-100">
                          {alert.alertTitle?.text || alert.eventType || 'Peringatan Cuaca'}
                        </h3>
                        {alert.severity && (
                          <span className="font-mono text-[10px] uppercase tracking-wider text-amber-300">
                            {alert.severity}
                          </span>
                        )}
                      </div>
                      {alert.areaName && (
                        <p className="text-xs text-amber-200/80">
                          Area: {alert.areaName}
                        </p>
                      )}
                      {alert.description && (
                        <p className="text-xs leading-relaxed text-zinc-200/90 line-clamp-3">
                          {alert.description}
                        </p>
                      )}
                      {alert.instruction?.[0] && (
                        <p className="text-xs text-amber-100/90">
                          Arahan: {alert.instruction[0]}
                        </p>
                      )}
                      {alert.dataSource?.name && (
                        <p className="pt-1 text-[11px] text-zinc-400">
                          Sumber:{' '}
                          {alert.dataSource.authorityUri ? (
                            <a
                              href={alert.dataSource.authorityUri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline text-amber-200 hover:text-white"
                            >
                              {alert.dataSource.name}
                            </a>
                          ) : (
                            <span className="text-zinc-200">{alert.dataSource.name}</span>
                          )}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </section>
          )}

          {/* Hero Current Conditions + Card Sync Panel */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.5fr_1fr]">
            <section className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#111114] p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-semibold text-white">
                      {snapshot.location.name}
                    </h2>
                    {snapshot.location.source === 'gps' && (
                      <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                        GPS
                      </span>
                    )}
                  </div>
                  {snapshot.location.subtitle && (
                    <p className="mt-0.5 text-xs text-zinc-400">
                      {snapshot.location.subtitle}
                    </p>
                  )}
                </div>

                <div className="text-right font-mono text-[11px] tabular-nums text-zinc-400">
                  <div>
                    Waktu lokal{' '}
                    <span className="text-zinc-200">
                      {formatLocalTime(current.currentTime, snapshot.timeZoneId)}
                    </span>
                  </div>
                  {lastUpdatedText && (
                    <div className="mt-0.5 text-zinc-500">
                      Diperbarui {lastUpdatedText}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-7 flex flex-wrap items-end justify-between gap-6">
                <div className="flex items-center gap-5">
                  <WeatherGlyph
                    iconBaseUri={current.weatherCondition?.iconBaseUri}
                    alt={current.weatherCondition?.description?.text ?? 'Cuaca'}
                    className="h-16 w-16"
                  />
                  <div>
                    <div className="text-5xl font-semibold tracking-tight tabular-nums text-white sm:text-6xl">
                      {formatTemp(current.temperature?.degrees, units)}
                    </div>
                    <p className="mt-1 text-sm text-zinc-200">
                      {current.weatherCondition?.description?.text || '—'}
                    </p>
                  </div>
                </div>

                <div className="space-y-1 text-right text-xs text-zinc-400 tabular-nums">
                  <div>
                    Terasa seperti{' '}
                    <span className="font-medium text-zinc-100">
                      {formatTemp(current.feelsLikeTemperature?.degrees, units)}
                    </span>
                  </div>
                  {current.currentConditionsHistory && (
                    <div>
                      24j:{' '}
                      <span className="text-zinc-200">
                        T {formatTempCompact(current.currentConditionsHistory.maxTemperature?.degrees)}
                      </span>{' '}
                      /{' '}
                      <span className="text-zinc-400">
                        R {formatTempCompact(current.currentConditionsHistory.minTemperature?.degrees)}
                      </span>
                    </div>
                  )}
                  <div>
                    Hujan{' '}
                    <span className="text-zinc-200">
                      {current.precipitation?.probability?.percent ?? 0}%
                    </span>
                    {' · '}Awan{' '}
                    <span className="text-zinc-200">
                      {current.cloudCover ?? 0}%
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* Sync Live Weather to Kumo Tape 9:16 Card */}
            <section className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#111114] p-6">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-medium text-zinc-300">
                  <Sparkles className="h-3.5 w-3.5 text-zinc-200" />
                  Sinkron ke Kartu 9:16
                </div>
                {vibeSuggestion && (
                  <>
                    <h3 className="text-lg font-semibold text-white">
                      {vibeSuggestion.label}
                    </h3>
                    <p className="text-xs leading-relaxed text-zinc-400">
                      {vibeSuggestion.note}. Cocokkan awan, filter warna, hujan,
                      dan reverb langsung mengikuti cuaca {snapshot.location.name}.
                    </p>
                  </>
                )}
              </div>

              <div className="mt-6 space-y-4">
                <div className="flex items-center justify-between border-t border-white/[0.07] pt-4">
                  <span className="text-xs text-zinc-300">
                    Tampilkan cuaca di kartu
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
                    className={`relative h-5 w-9 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-white ${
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

                {config.showWeatherOverlay && (
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-white/[0.04] p-1">
                    {(
                      [
                        { id: 'minimal', label: 'Ringkas' },
                        { id: 'detailed', label: 'Detail + AQI' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          onUpdateConfig({ weatherOverlayStyle: opt.id })
                        }
                        className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                          config.weatherOverlayStyle === opt.id
                            ? 'bg-white text-zinc-950'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={onSyncWeatherVibe}
                  className="w-full rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 active:scale-[0.99]"
                >
                  Sync Vibe ke Kartu &amp; Audio
                </button>
              </div>
            </section>
          </div>

          {/* 24-Hour Forecast Strip */}
          {snapshot.hourly.length > 0 && (
            <section className="rounded-2xl border border-white/[0.08] bg-[#111114] p-5">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-medium text-zinc-100">
                  Prakiraan 24 Jam
                </h3>
                <span className="font-mono text-[11px] text-zinc-500">
                  Geser horizontal →
                </span>
              </div>
              <div className="flex gap-2.5 overflow-x-auto pb-2">
                {snapshot.hourly.slice(0, 24).map((hour, idx) => {
                  const hourLabel =
                    idx === 0
                      ? 'Skrg'
                      : `${String(hour.displayDateTime?.hours ?? 0).padStart(2, '0')}:00`;
                  const pop = hour.precipitation?.probability?.percent ?? 0;
                  return (
                    <div
                      key={hour.interval?.startTime ?? idx}
                      className={`flex min-w-[76px] flex-col items-center gap-2 rounded-xl border px-2.5 py-3 text-center shrink-0 ${
                        idx === 0
                          ? 'border-white/25 bg-white/[0.06]'
                          : 'border-white/[0.06] bg-white/[0.02]'
                      }`}
                    >
                      <span className="font-mono text-[11px] tabular-nums text-zinc-400">
                        {hourLabel}
                      </span>
                      <WeatherGlyph
                        iconBaseUri={hour.weatherCondition?.iconBaseUri}
                        alt={hour.weatherCondition?.description?.text ?? 'Cuaca'}
                        className="h-7 w-7"
                      />
                      <span className="text-sm font-semibold tabular-nums text-white">
                        {formatTempCompact(hour.temperature?.degrees)}
                      </span>
                      <span
                        className={`font-mono text-[10px] tabular-nums ${
                          pop > 0 ? 'text-sky-300' : 'text-zinc-600'
                        }`}
                      >
                        {pop}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Detailed Current Metrics Grid */}
          <section className="grid grid-cols-2 gap-3.5 md:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4">
              <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                <Wind className="h-3.5 w-3.5" />
                Angin
              </div>
              <div className="mt-2.5 text-lg font-semibold tabular-nums text-white">
                {formatWind(current.wind?.speed?.value, units)}
              </div>
              <div className="mt-1 flex items-center gap-1 text-[11px] text-zinc-500">
                <Compass className="h-3 w-3" />
                <span>
                  {formatCardinal(current.wind?.direction?.cardinal)}
                  {current.wind?.gust?.value
                    ? ` · Hembusan ${Math.round(current.wind.gust.value)}`
                    : ''}
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4">
              <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                <Droplets className="h-3.5 w-3.5" />
                Kelembapan
              </div>
              <div className="mt-2.5 text-lg font-semibold tabular-nums text-white">
                {current.relativeHumidity ?? '--'}%
              </div>
              <div className="mt-1 text-[11px] text-zinc-500 tabular-nums">
                Titik embun {formatTemp(current.dewPoint?.degrees, units)}
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4">
              <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                <Sun className="h-3.5 w-3.5" />
                Indeks UV
              </div>
              <div className="mt-2.5 text-lg font-semibold tabular-nums text-white">
                {current.uvIndex ?? '--'}
              </div>
              <div className="mt-1 text-[11px] text-zinc-500">
                {formatUvCategory(current.uvIndex)}
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4">
              <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                <Eye className="h-3.5 w-3.5" />
                Jarak Pandang
              </div>
              <div className="mt-2.5 text-lg font-semibold tabular-nums text-white">
                {formatVisibility(current.visibility?.distance, units)}
              </div>
              <div className="mt-1 text-[11px] text-zinc-500 tabular-nums">
                Tutupan awan {current.cloudCover ?? '--'}%
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4">
              <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                <Gauge className="h-3.5 w-3.5" />
                Tekanan
              </div>
              <div className="mt-2.5 text-lg font-semibold tabular-nums text-white">
                {current.airPressure?.meanSeaLevelMillibars
                  ? Math.round(current.airPressure.meanSeaLevelMillibars)
                  : '--'}
              </div>
              <div className="mt-1 text-[11px] text-zinc-500">hPa / mb</div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4">
              <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                <CloudRain className="h-3.5 w-3.5" />
                Curah Hujan
              </div>
              <div className="mt-2.5 text-lg font-semibold tabular-nums text-white">
                {current.precipitation?.qpf?.quantity?.toFixed(1) ?? '0.0'}{' '}
                <span className="text-xs font-normal text-zinc-400">
                  {units === 'METRIC' ? 'mm' : 'in'}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-zinc-500 tabular-nums">
                Petir {current.thunderstormProbability ?? 0}%
              </div>
            </div>
          </section>

          {/* 7-Day Forecast + Air Quality (AQI) & Sun/Moon */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.25fr_1fr]">
            {/* 7-Day Forecast */}
            <section className="rounded-2xl border border-white/[0.08] bg-[#111114] p-5">
              <h3 className="mb-4 text-sm font-medium text-zinc-100">
                Prakiraan 7 Hari
              </h3>
              <div className="divide-y divide-white/[0.06]">
                {snapshot.daily.map((day, idx) => {
                  const lo = day.minTemperature?.degrees ?? dailyBounds.min;
                  const hi = day.maxTemperature?.degrees ?? dailyBounds.max;
                  const range = dailyBounds.max - dailyBounds.min;
                  const leftPct = Math.max(
                    0,
                    Math.min(100, ((lo - dailyBounds.min) / range) * 100)
                  );
                  const widthPct = Math.max(
                    8,
                    Math.min(100 - leftPct, ((hi - lo) / range) * 100)
                  );
                  const pop = day.daytimeForecast?.precipitation?.probability?.percent ?? 0;

                  return (
                    <div
                      key={idx}
                      className="grid grid-cols-[88px_36px_42px_1fr] items-center gap-3 py-3 text-xs sm:grid-cols-[110px_40px_48px_1fr]"
                    >
                      <span className="font-medium text-zinc-200">
                        {formatDayName(day.displayDate)}
                      </span>
                      <WeatherGlyph
                        iconBaseUri={day.daytimeForecast?.weatherCondition?.iconBaseUri}
                        alt={
                          day.daytimeForecast?.weatherCondition?.description?.text ??
                          'Cuaca'
                        }
                        className="h-6 w-6"
                      />
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          pop > 0 ? 'text-sky-300' : 'text-zinc-600'
                        }`}
                      >
                        {pop}%
                      </span>
                      <div className="flex items-center gap-2.5">
                        <span className="w-7 text-right font-mono tabular-nums text-zinc-400">
                          {formatTempCompact(lo)}
                        </span>
                        <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
                          <div
                            className="absolute inset-y-0 rounded-full bg-gradient-to-r from-sky-300/80 to-zinc-100"
                            style={{
                              left: `${leftPct}%`,
                              width: `${widthPct}%`,
                            }}
                          />
                        </div>
                        <span className="w-7 font-mono tabular-nums text-white">
                          {formatTempCompact(hi)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Today's Sun & Moon Row */}
              {today && (
                <div className="mt-4 grid grid-cols-3 gap-3 border-t border-white/[0.07] pt-4 text-xs">
                  <div className="flex items-center gap-2">
                    <Sunrise className="h-4 w-4 text-zinc-400 shrink-0" />
                    <div>
                      <div className="text-[10px] text-zinc-500">Terbit</div>
                      <div className="font-mono tabular-nums text-zinc-200">
                        {formatLocalTime(
                          today.sunEvents?.sunriseTime,
                          snapshot.timeZoneId
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Sunset className="h-4 w-4 text-zinc-400 shrink-0" />
                    <div>
                      <div className="text-[10px] text-zinc-500">Terbenam</div>
                      <div className="font-mono tabular-nums text-zinc-200">
                        {formatLocalTime(
                          today.sunEvents?.sunsetTime,
                          snapshot.timeZoneId
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Moon className="h-4 w-4 text-zinc-400 shrink-0" />
                    <div>
                      <div className="text-[10px] text-zinc-500">Fase Bulan</div>
                      <div className="truncate text-zinc-200">
                        {formatMoonPhase(today.moonEvents?.moonPhase)}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* Real-Time Air Quality (AQI) Panel */}
            <section className="rounded-2xl border border-white/[0.08] bg-[#111114] p-5 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-medium text-zinc-100">
                  Kualitas Udara (AQI)
                </h3>

                {primaryAqi ? (
                  <div className="mt-4 space-y-5">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <span
                            aria-hidden="true"
                            className="h-3 w-3 rounded-full shrink-0"
                            style={{ backgroundColor: getAqiColorCss(primaryAqi.color) }}
                          />
                          <span className="text-3xl font-semibold tabular-nums text-white">
                            {primaryAqi.aqiDisplay ?? primaryAqi.aqi ?? '--'}
                          </span>
                          <span className="text-xs text-zinc-400">
                            {primaryAqi.displayName}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-zinc-200">
                          {primaryAqi.category}
                        </p>
                        {primaryAqi.dominantPollutant && (
                          <p className="mt-0.5 text-[11px] text-zinc-500 uppercase">
                            Polutan dominan: {primaryAqi.dominantPollutant}
                          </p>
                        )}
                      </div>

                      {localAqi && (
                        <div className="text-right">
                          <div className="text-xl font-semibold tabular-nums text-zinc-100">
                            {localAqi.aqiDisplay ?? localAqi.aqi ?? '--'}
                          </div>
                          <div className="text-[11px] text-zinc-500">
                            {localAqi.displayName}
                          </div>
                        </div>
                      )}
                    </div>

                    {snapshot.airQuality?.pollutants &&
                      snapshot.airQuality.pollutants.length > 0 && (
                        <div className="grid grid-cols-3 gap-2">
                          {snapshot.airQuality.pollutants
                            .slice(0, 6)
                            .map((pol) => (
                              <div
                                key={pol.code}
                                className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5"
                              >
                                <div className="text-[10px] font-medium text-zinc-400">
                                  {pol.displayName || pol.code.toUpperCase()}
                                </div>
                                <div className="mt-1 font-mono text-xs tabular-nums text-white">
                                  {pol.concentration?.value !== undefined
                                    ? pol.concentration.value.toFixed(1)
                                    : '--'}
                                </div>
                              </div>
                            ))}
                        </div>
                      )}

                    {snapshot.airQuality?.healthRecommendations
                      ?.generalPopulation && (
                      <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                        <div className="text-[11px] font-medium text-zinc-300">
                          Saran Kesehatan
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                          {
                            snapshot.airQuality.healthRecommendations
                              .generalPopulation
                          }
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="mt-4 text-xs text-zinc-500">
                    Data kualitas udara belum tersedia untuk lokasi ini.
                  </p>
                )}
              </div>

              <p className="mt-5 text-[11px] text-zinc-500">
                Data cuaca &amp; kualitas udara real-time dari Google Maps
                Platform.
              </p>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
