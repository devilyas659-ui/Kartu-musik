export type WeatherUnits = 'METRIC' | 'IMPERIAL';

export interface WeatherLocation {
  id: string;
  name: string;
  subtitle?: string;
  latitude: number;
  longitude: number;
  placeId?: string;
  source: 'gps' | 'search';
}

export interface WeatherTemp {
  degrees: number;
  unit: 'CELSIUS' | 'FAHRENHEIT';
}

export interface WeatherSpeed {
  value: number;
  unit: 'KILOMETERS_PER_HOUR' | 'MILES_PER_HOUR';
}

export interface WeatherConditionInfo {
  type: string;
  description: {
    text: string;
    languageCode?: string;
  };
  iconBaseUri?: string;
}

export interface CurrentWeatherResponse {
  currentTime?: string;
  timeZone?: { id: string };
  isDaytime?: boolean;
  weatherCondition?: WeatherConditionInfo;
  temperature?: WeatherTemp;
  feelsLikeTemperature?: WeatherTemp;
  dewPoint?: WeatherTemp;
  heatIndex?: WeatherTemp;
  windChill?: WeatherTemp;
  relativeHumidity?: number;
  uvIndex?: number;
  precipitation?: {
    probability?: { percent?: number; type?: string };
    qpf?: { quantity?: number; unit?: string };
  };
  thunderstormProbability?: number;
  airPressure?: { meanSeaLevelMillibars?: number };
  wind?: {
    direction?: { degrees?: number; cardinal?: string };
    speed?: WeatherSpeed;
    gust?: WeatherSpeed;
  };
  visibility?: { distance?: number; unit?: string };
  cloudCover?: number;
  currentConditionsHistory?: {
    temperatureChange?: WeatherTemp;
    maxTemperature?: WeatherTemp;
    minTemperature?: WeatherTemp;
    qpf?: { quantity?: number; unit?: string };
  };
}

export interface HourlyForecastItem {
  interval?: { startTime?: string; endTime?: string };
  displayDateTime?: {
    year?: number;
    month?: number;
    day?: number;
    hours?: number;
    utcOffset?: string;
  };
  isDaytime?: boolean;
  weatherCondition?: WeatherConditionInfo;
  temperature?: WeatherTemp;
  feelsLikeTemperature?: WeatherTemp;
  relativeHumidity?: number;
  uvIndex?: number;
  precipitation?: {
    probability?: { percent?: number; type?: string };
    qpf?: { quantity?: number; unit?: string };
  };
  wind?: {
    direction?: { degrees?: number; cardinal?: string };
    speed?: WeatherSpeed;
    gust?: WeatherSpeed;
  };
  cloudCover?: number;
}

export interface DailyForecastPart {
  weatherCondition?: WeatherConditionInfo;
  relativeHumidity?: number;
  uvIndex?: number;
  precipitation?: {
    probability?: { percent?: number; type?: string };
    qpf?: { quantity?: number; unit?: string };
  };
  thunderstormProbability?: number;
  wind?: {
    direction?: { degrees?: number; cardinal?: string };
    speed?: WeatherSpeed;
    gust?: WeatherSpeed;
  };
  cloudCover?: number;
}

export interface DailyForecastItem {
  displayDate?: { year?: number; month?: number; day?: number };
  daytimeForecast?: DailyForecastPart;
  nighttimeForecast?: DailyForecastPart;
  maxTemperature?: WeatherTemp;
  minTemperature?: WeatherTemp;
  feelsLikeMaxTemperature?: WeatherTemp;
  feelsLikeMinTemperature?: WeatherTemp;
  sunEvents?: { sunriseTime?: string; sunsetTime?: string };
  moonEvents?: {
    moonPhase?: string;
    moonriseTimes?: string[];
    moonsetTimes?: string[];
  };
}

export interface WeatherAlertItem {
  alertId: string;
  alertTitle?: { text?: string; languageCode?: string };
  eventType?: string;
  areaName?: string;
  description?: string;
  severity?: string;
  certainty?: string;
  urgency?: string;
  instruction?: string[];
  safetyRecommendations?: { directive?: string; subtext?: string }[];
  startTime?: string;
  expirationTime?: string;
  dataSource?: {
    publisher?: string;
    name?: string;
    authorityUri?: string;
  };
}

export interface AirQualityIndex {
  code: string;
  displayName?: string;
  aqi?: number;
  aqiDisplay?: string;
  color?: { red?: number; green?: number; blue?: number; alpha?: number };
  category?: string;
  dominantPollutant?: string;
}

export interface AirQualityPollutant {
  code: string;
  displayName?: string;
  fullName?: string;
  concentration?: { value?: number; units?: string };
}

export interface AirQualityResponse {
  dateTime?: string;
  regionCode?: string;
  indexes?: AirQualityIndex[];
  pollutants?: AirQualityPollutant[];
  healthRecommendations?: {
    generalPopulation?: string;
    elderly?: string;
    lungDiseasePopulation?: string;
    heartDiseasePopulation?: string;
    athletes?: string;
    pregnantWomen?: string;
    children?: string;
  };
}

export interface FullWeatherSnapshot {
  location: WeatherLocation;
  units: WeatherUnits;
  fetchedAt: number;
  current: CurrentWeatherResponse | null;
  hourly: HourlyForecastItem[];
  daily: DailyForecastItem[];
  alerts: WeatherAlertItem[];
  airQuality: AirQualityResponse | null;
  timeZoneId?: string;
  errors: string[];
}

export interface PlaceSuggestionItem {
  placeId: string;
  primaryText: string;
  secondaryText: string;
  fullText: string;
  prediction: google.maps.places.PlacePrediction;
}
