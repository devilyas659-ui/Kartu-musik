import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import type { AudioSettings, CardConfig } from '../types/card';
import type {
  AirQualityResponse,
  CurrentWeatherResponse,
  DailyForecastItem,
  FullWeatherSnapshot,
  HourlyForecastItem,
  PlaceSuggestionItem,
  WeatherAlertItem,
  WeatherLocation,
  WeatherUnits,
} from '../types/weather';

const ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';
const WEATHER_BASE = 'https://weather.googleapis.com/v1';
const AIR_QUALITY_BASE = 'https://airquality.googleapis.com/v1';

let loaderConfigured = false;
let placesLibPromise: Promise<google.maps.PlacesLibrary> | null = null;

export function getMapsApiKey(): string {
  return (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? '';
}

function dispatchQuotaExceeded() {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
}

async function safeFetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  const errStatus =
    data && typeof data === 'object' && 'error' in data
      ? (data as { error?: { status?: string; message?: string } }).error?.status
      : undefined;

  if (res.status === 429 || errStatus === 'RESOURCE_EXHAUSTED') {
    dispatchQuotaExceeded();
    throw new Error('Quota reached for weather data.');
  }

  if (!res.ok) {
    const errMsg =
      data && typeof data === 'object' && 'error' in data
        ? (data as { error?: { message?: string } }).error?.message
        : undefined;
    throw new Error(errMsg || `Request failed (${res.status})`);
  }

  return data as T;
}

async function getPlacesLibrary(): Promise<google.maps.PlacesLibrary> {
  const apiKey = getMapsApiKey();
  if (!apiKey) {
    throw new Error('Google Maps API key is not configured yet.');
  }

  if (!loaderConfigured) {
    setOptions({
      key: apiKey,
      v: 'weekly',
      language: 'id',
      region: 'ID',
    });
    loaderConfigured = true;
  }

  if (!placesLibPromise) {
    placesLibPromise = importLibrary('places');
  }

  return placesLibPromise;
}

export async function createAutocompleteSessionToken(): Promise<google.maps.places.AutocompleteSessionToken | null> {
  try {
    const lib = await getPlacesLibrary();
    return new lib.AutocompleteSessionToken();
  } catch {
    return null;
  }
}

export async function searchCitiesWithPlaces(
  query: string,
  sessionToken?: google.maps.places.AutocompleteSessionToken | null
): Promise<PlaceSuggestionItem[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const lib = await getPlacesLibrary();
  const request: google.maps.places.AutocompleteRequest = {
    input: trimmed,
    includedPrimaryTypes: ['(cities)'],
    language: 'id',
  };
  if (sessionToken) {
    request.sessionToken = sessionToken;
  }

  try {
    const { suggestions } =
      await lib.AutocompleteSuggestion.fetchAutocompleteSuggestions(request);

    return suggestions
      .map((s) => s.placePrediction)
      .filter((p): p is google.maps.places.PlacePrediction => Boolean(p))
      .slice(0, 6)
      .map((prediction) => ({
        placeId: prediction.placeId,
        primaryText: prediction.mainText?.text || prediction.text.text,
        secondaryText: prediction.secondaryText?.text || '',
        fullText: prediction.text.text,
        prediction,
      }));
  } catch (err) {
    const message = String(err);
    if (message.includes('RESOURCE_EXHAUSTED') || message.includes('OVER_QUERY_LIMIT') || message.includes('429')) {
      dispatchQuotaExceeded();
    }
    throw err;
  }
}

export async function resolvePlacePrediction(
  item: PlaceSuggestionItem
): Promise<WeatherLocation> {
  const place = item.prediction.toPlace();
  await place.fetchFields({
    fields: ['location', 'displayName', 'formattedAddress'],
  });

  if (!place.location) {
    throw new Error('Could not resolve coordinates for this location.');
  }

  return {
    id: `place-${item.placeId}`,
    name: place.displayName || item.primaryText,
    subtitle: item.secondaryText || place.formattedAddress || undefined,
    latitude: place.location.lat(),
    longitude: place.location.lng(),
    placeId: item.placeId,
    source: 'search',
  };
}

export async function fetchFullWeatherSnapshot(
  location: WeatherLocation,
  units: WeatherUnits
): Promise<FullWeatherSnapshot> {
  const apiKey = getMapsApiKey();
  if (!apiKey) {
    throw new Error('Google Maps API key belum tersedia.');
  }

  const headers: Record<string, string> = {
    'X-Goog-Maps-Solution-ID': ATTRIBUTION_ID,
  };

  const lat = String(location.latitude);
  const lng = String(location.longitude);

  const currentUrl = new URL(`${WEATHER_BASE}/currentConditions:lookup`);
  currentUrl.searchParams.set('key', apiKey);
  currentUrl.searchParams.set('location.latitude', lat);
  currentUrl.searchParams.set('location.longitude', lng);
  currentUrl.searchParams.set('unitsSystem', units);

  const hourlyUrl = new URL(`${WEATHER_BASE}/forecast/hours:lookup`);
  hourlyUrl.searchParams.set('key', apiKey);
  hourlyUrl.searchParams.set('location.latitude', lat);
  hourlyUrl.searchParams.set('location.longitude', lng);
  hourlyUrl.searchParams.set('hours', '24');
  hourlyUrl.searchParams.set('pageSize', '24');
  hourlyUrl.searchParams.set('unitsSystem', units);

  const dailyUrl = new URL(`${WEATHER_BASE}/forecast/days:lookup`);
  dailyUrl.searchParams.set('key', apiKey);
  dailyUrl.searchParams.set('location.latitude', lat);
  dailyUrl.searchParams.set('location.longitude', lng);
  dailyUrl.searchParams.set('days', '7');
  dailyUrl.searchParams.set('pageSize', '7');
  dailyUrl.searchParams.set('unitsSystem', units);

  const alertsUrl = new URL(`${WEATHER_BASE}/publicAlerts:lookup`);
  alertsUrl.searchParams.set('key', apiKey);
  alertsUrl.searchParams.set('location.latitude', lat);
  alertsUrl.searchParams.set('location.longitude', lng);
  alertsUrl.searchParams.set('languageCode', 'id');

  const aqUrl = `${AIR_QUALITY_BASE}/currentConditions:lookup?key=${encodeURIComponent(apiKey)}`;

  const [currentRes, hourlyRes, dailyRes, alertsRes, aqRes] =
    await Promise.allSettled([
      safeFetchJson<CurrentWeatherResponse>(currentUrl.toString(), {
        method: 'GET',
        headers,
      }),
      safeFetchJson<{ forecastHours?: HourlyForecastItem[]; timeZone?: { id: string } }>(
        hourlyUrl.toString(),
        { method: 'GET', headers }
      ),
      safeFetchJson<{ forecastDays?: DailyForecastItem[]; timeZone?: { id: string } }>(
        dailyUrl.toString(),
        { method: 'GET', headers }
      ),
      safeFetchJson<{ weatherAlerts?: WeatherAlertItem[] }>(
        alertsUrl.toString(),
        { method: 'GET', headers }
      ),
      safeFetchJson<AirQualityResponse>(aqUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Maps-Solution-ID': ATTRIBUTION_ID,
        },
        body: JSON.stringify({
          universalAqi: true,
          location: {
            latitude: location.latitude,
            longitude: location.longitude,
          },
          extraComputations: [
            'LOCAL_AQI',
            'POLLUTANT_CONCENTRATION',
            'HEALTH_RECOMMENDATIONS',
          ],
          languageCode: 'id',
        }),
      }),
    ]);

  const errors: string[] = [];

  const current =
    currentRes.status === 'fulfilled'
      ? currentRes.value
      : (errors.push(`Current: ${String(currentRes.reason?.message ?? currentRes.reason)}`), null);

  const hourly =
    hourlyRes.status === 'fulfilled'
      ? hourlyRes.value.forecastHours ?? []
      : (errors.push(`Hourly: ${String(hourlyRes.reason?.message ?? hourlyRes.reason)}`), []);

  const daily =
    dailyRes.status === 'fulfilled'
      ? dailyRes.value.forecastDays ?? []
      : (errors.push(`Daily: ${String(dailyRes.reason?.message ?? dailyRes.reason)}`), []);

  const alerts =
    alertsRes.status === 'fulfilled'
      ? alertsRes.value.weatherAlerts ?? []
      : [];

  const airQuality =
    aqRes.status === 'fulfilled' ? aqRes.value : null;

  const timeZoneId =
    current?.timeZone?.id ||
    (hourlyRes.status === 'fulfilled' ? hourlyRes.value.timeZone?.id : undefined) ||
    (dailyRes.status === 'fulfilled' ? dailyRes.value.timeZone?.id : undefined);

  return {
    location,
    units,
    fetchedAt: Date.now(),
    current,
    hourly,
    daily,
    alerts,
    airQuality,
    timeZoneId,
    errors,
  };
}

export function getWeatherIconUrl(iconBaseUri?: string): string | null {
  if (!iconBaseUri) return null;
  return `${iconBaseUri}_dark.svg`;
}

export function formatTemp(degrees: number | undefined, units: WeatherUnits): string {
  if (degrees === undefined || Number.isNaN(degrees)) return '--';
  return `${Math.round(degrees)}°${units === 'METRIC' ? 'C' : 'F'}`;
}

export function formatTempCompact(degrees: number | undefined): string {
  if (degrees === undefined || Number.isNaN(degrees)) return '--°';
  return `${Math.round(degrees)}°`;
}

export function formatWind(value: number | undefined, units: WeatherUnits): string {
  if (value === undefined || Number.isNaN(value)) return '--';
  return `${Math.round(value)} ${units === 'METRIC' ? 'km/j' : 'mph'}`;
}

export function formatVisibility(distance: number | undefined, units: WeatherUnits): string {
  if (distance === undefined || Number.isNaN(distance)) return '--';
  return `${distance.toFixed(distance >= 10 ? 0 : 1)} ${units === 'METRIC' ? 'km' : 'mi'}`;
}

const CARDINAL_SHORT: Record<string, string> = {
  NORTH: 'U',
  NORTH_NORTHEAST: 'UTL',
  NORTHEAST: 'TL',
  EAST_NORTHEAST: 'TTL',
  EAST: 'T',
  EAST_SOUTHEAST: 'TMG',
  SOUTHEAST: 'TG',
  SOUTH_SOUTHEAST: 'STG',
  SOUTH: 'S',
  SOUTH_SOUTHWEST: 'SBD',
  SOUTHWEST: 'BD',
  WEST_SOUTHWEST: 'BBD',
  WEST: 'B',
  WEST_NORTHWEST: 'BBL',
  NORTHWEST: 'BL',
  NORTH_NORTHWEST: 'UBL',
};

export function formatCardinal(cardinal?: string): string {
  if (!cardinal) return '';
  return CARDINAL_SHORT[cardinal] ?? cardinal.replace(/_/g, ' ');
}

export function formatMoonPhase(phase?: string): string {
  if (!phase) return '—';
  const map: Record<string, string> = {
    NEW_MOON: 'Bulan Baru',
    WAXING_CRESCENT: 'Sabit Awal',
    FIRST_QUARTER: 'Kuartal Pertama',
    WAXING_GIBBOUS: 'Cembung Awal',
    FULL_MOON: 'Purnama',
    WANING_GIBBOUS: 'Cembung Akhir',
    LAST_QUARTER: 'Kuartal Akhir',
    WANING_CRESCENT: 'Sabit Akhir',
  };
  return map[phase] ?? phase.replace(/_/g, ' ').toLowerCase();
}

export function formatLocalTime(iso?: string, timeZoneId?: string): string {
  if (!iso) return '--:--';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: timeZoneId,
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  }
}

export function formatDayName(displayDate?: {
  year?: number;
  month?: number;
  day?: number;
}): string {
  if (!displayDate?.year || !displayDate?.month || !displayDate?.day) return '—';
  const date = new Date(
    displayDate.year,
    displayDate.month - 1,
    displayDate.day
  );
  const now = new Date();
  if (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  ) {
    return 'Hari ini';
  }
  return new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short' }).format(date);
}

export function formatUvCategory(uv?: number): string {
  if (uv === undefined) return '—';
  if (uv <= 2) return 'Rendah';
  if (uv <= 5) return 'Sedang';
  if (uv <= 7) return 'Tinggi';
  if (uv <= 10) return 'Sangat Tinggi';
  return 'Ekstrem';
}

export function getAqiColorCss(color?: {
  red?: number;
  green?: number;
  blue?: number;
}): string {
  if (!color) return '#22c55e';
  const r = color.red ?? 0;
  const g = color.green ?? 0;
  const b = color.blue ?? 0;
  // Air Quality API can return normalized [0..1] floats or [0..255] ints
  const isNormalized = r <= 1 && g <= 1 && b <= 1;
  const rn = Math.round(isNormalized ? r * 255 : r);
  const gn = Math.round(isNormalized ? g * 255 : g);
  const bn = Math.round(isNormalized ? b * 255 : b);
  return `rgb(${rn}, ${gn}, ${bn})`;
}

export interface WeatherVibeSync {
  label: string;
  note: string;
  card: Partial<CardConfig>;
  audio: Partial<AudioSettings>;
}

export function getVibePresetForWeather(
  current: CurrentWeatherResponse | null
): WeatherVibeSync {
  const type = (current?.weatherCondition?.type ?? '').toUpperCase();
  const isDay = current?.isDaytime ?? true;
  const cloudCover = current?.cloudCover ?? 40;

  if (type.includes('THUNDER') || type.includes('STORM')) {
    return {
      label: 'Midnight Storm',
      note: 'Langit senja gelap · hujan deras & reverb dalam',
      card: {
        cloudId: 'twilight-haze',
        colorGrade: 'twilight',
        filmGrain: 34,
        cloudSoftness: 18,
        waveStyle: 'horizon',
      },
      audio: {
        speed: 0.76,
        reverb: 88,
        warmth: 72,
        rainTexture: 78,
        bassBoost: 6,
        echo: 36,
      },
    };
  }

  if (
    type.includes('RAIN') ||
    type.includes('DRIZZLE') ||
    type.includes('SHOWER') ||
    type.includes('SNOW')
  ) {
    return {
      label: 'Rainy Tape',
      note: 'Awan perak mendung · tekstur hujan lembut',
      card: {
        cloudId: isDay ? 'silver-overcast' : 'twilight-haze',
        colorGrade: 'cool',
        filmGrain: 30,
        cloudSoftness: 16,
        waveStyle: 'ribbon',
      },
      audio: {
        speed: 0.82,
        reverb: 78,
        warmth: 76,
        rainTexture: 62,
        bassBoost: 4,
        echo: 24,
      },
    };
  }

  if (type.includes('CLOUD') || type.includes('FOG') || type.includes('MIST') || cloudCover >= 70) {
    return {
      label: 'Silver Mist',
      note: 'Awan berkabut tenang · warna sejuk & hangat',
      card: {
        cloudId: isDay ? 'silver-overcast' : 'twilight-haze',
        colorGrade: isDay ? 'cool' : 'twilight',
        filmGrain: 24,
        cloudSoftness: 20,
        waveStyle: 'ribbon',
      },
      audio: {
        speed: 0.84,
        reverb: 70,
        warmth: 62,
        rainTexture: 18,
        bassBoost: 3,
        echo: 18,
      },
    };
  }

  if (!isDay) {
    return {
      label: 'Twilight Drift',
      note: 'Malam cerah · reverb luas & tenang',
      card: {
        cloudId: 'twilight-haze',
        colorGrade: 'twilight',
        filmGrain: 28,
        cloudSoftness: 12,
        waveStyle: 'horizon',
      },
      audio: {
        speed: 0.8,
        reverb: 82,
        warmth: 60,
        rainTexture: 10,
        bassBoost: 4,
        echo: 28,
      },
    };
  }

  return {
    label: 'Soft Dawn',
    note: 'Langit cerah · tone ringan & jernih',
    card: {
      cloudId: 'soft-dawn',
      colorGrade: 'warm',
      filmGrain: 18,
      cloudSoftness: 8,
      waveStyle: 'ribbon',
    },
    audio: {
      speed: 0.88,
      reverb: 58,
      warmth: 46,
      rainTexture: 0,
      bassBoost: 2,
      echo: 14,
    },
  };
}

export function buildCardWeatherLine(
  snapshot: FullWeatherSnapshot | null,
  style: 'minimal' | 'detailed'
): string | null {
  if (!snapshot?.current) return null;
  const temp = formatTemp(snapshot.current.temperature?.degrees, snapshot.units);
  const condition = snapshot.current.weatherCondition?.description?.text ?? '';
  const city = snapshot.location.name;

  if (style === 'minimal') {
    return [city, temp, condition].filter(Boolean).join(' · ');
  }

  const humidity =
    snapshot.current.relativeHumidity !== undefined
      ? `RH ${snapshot.current.relativeHumidity}%`
      : '';
  const aqiVal = snapshot.airQuality?.indexes?.[0]?.aqi;
  const aqiText = aqiVal !== undefined ? `AQI ${aqiVal}` : '';
  return [city, temp, condition, humidity, aqiText].filter(Boolean).join(' · ');
}
