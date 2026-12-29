import type { AudioSettings, CardConfig } from '../types/card';

export interface SharePayload {
  c: Partial<CardConfig>;
  a: Partial<AudioSettings>;
  t: string;
}

export type ShareMode = 'player' | 'studio';

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string | null {
  try {
    const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + '='.repeat(padLen));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export function buildShareUrl(params: {
  config: CardConfig;
  audio: AudioSettings;
  trackId: string;
  mode: ShareMode;
  baseUrl?: string;
}): string {
  const { config, audio, trackId, mode, baseUrl } = params;
  // Strip local data URLs so share link stays compact and valid
  const shareableCard: Partial<CardConfig> = {
    songTitle: config.songTitle,
    artistName: config.artistName,
    versionLabel: config.versionLabel,
    characterId: config.characterId,
    cloudId: config.cloudId,
    frameStyle: config.frameStyle,
    titleFont: config.titleFont,
    overlayPlacement: config.overlayPlacement,
    cloudMotion: config.cloudMotion,
    filmGrain: config.filmGrain,
    cloudSoftness: config.cloudSoftness,
    cardScale: config.cardScale,
    showVisualizer: config.showVisualizer,
    waveStyle: config.waveStyle,
    waveIntensity: config.waveIntensity,
    showTopCaption: config.showTopCaption,
    topCaptionText: config.topCaptionText,
    colorGrade: config.colorGrade,
    showLyric: config.showLyric,
    lyricText: config.lyricText,
    showWeatherOverlay: config.showWeatherOverlay,
    weatherOverlayStyle: config.weatherOverlayStyle,
  };

  const payload: SharePayload = {
    c: shareableCard,
    a: {
      speed: audio.speed,
      reverb: audio.reverb,
      warmth: audio.warmth,
      rainTexture: audio.rainTexture,
      bassBoost: audio.bassBoost,
      echo: audio.echo,
    },
    t: trackId,
  };

  const encoded = toBase64Url(JSON.stringify(payload));
  let url: URL;
  try {
    const candidate = baseUrl?.trim();
    if (candidate) {
      const parsed = new URL(candidate);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        url = parsed;
      } else {
        url = new URL(window.location.href);
      }
    } else {
      url = new URL(window.location.href);
    }
  } catch {
    url = new URL(window.location.href);
  }
  url.search = '';
  url.hash = '';
  url.searchParams.set('card', encoded);
  if (mode === 'player') {
    url.searchParams.set('view', 'player');
  }
  return url.toString();
}

export function readShareFromLocation(): {
  payload: SharePayload | null;
  isPlayerView: boolean;
} {
  try {
    const url = new URL(window.location.href);
    const rawCard = url.searchParams.get('card');
    const isPlayerView = url.searchParams.get('view') === 'player';
    if (!rawCard) {
      return { payload: null, isPlayerView };
    }
    const json = fromBase64Url(rawCard);
    if (!json) {
      return { payload: null, isPlayerView: false };
    }
    const parsed = JSON.parse(json) as Partial<SharePayload>;
    if (!parsed || typeof parsed !== 'object') {
      return { payload: null, isPlayerView: false };
    }
    return {
      payload: {
        c: parsed.c ?? {},
        a: parsed.a ?? {},
        t: typeof parsed.t === 'string' ? parsed.t : '',
      },
      isPlayerView,
    };
  } catch {
    return { payload: null, isPlayerView: false };
  }
}

export async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below for iframe clipboard restrictions
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
