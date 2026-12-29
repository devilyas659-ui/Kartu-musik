export interface AdminSettings {
  appName: string;
  standbyEnabled: boolean;
  allowPublicPreview: boolean;
  releaseDateLabel: string;
  releaseDateIso: string; // e.g. '2027-01-01T00:00'
  eyebrowText: string;
  standbyMessage: string;
  publicAppUrl: string;
  githubUrl: string;
  adminEmailHash: string; // SHA-256 hex digest of normalized admin email (kept private)
}

export const ADMIN_STORAGE_KEY = 'kumo-tape-admin-v2';

export const DEFAULT_PUBLIC_APP_URL =
  'https://devilyas659-ui.github.io/Kartu-musik/';

export const DEFAULT_GITHUB_URL = 'https://github.com/devilyas659-ui/Kartu-musik';

// SHA-256 digest only — never store or render the raw email address in client code/UI
export const DEFAULT_ADMIN_EMAIL_HASH =
  'e096275b0395f1f5bdf0a69f94e150db60d4724078a7277b5fa5911abf90a95b';

export const DEFAULT_ADMIN_SETTINGS: AdminSettings = {
  appName: 'Kumo Tape',
  standbyEnabled: true,
  allowPublicPreview: false,
  releaseDateLabel: '1 Januari 2027',
  releaseDateIso: '2027-01-01T00:00',
  eyebrowText: 'Jadwal Rilis',
  standbyMessage:
    'Aplikasi sementara di-off dulu (standby) agar semua fitur kartu, audio slowed & reverb, dan cuaca real-time berjalan lancar saat peluncuran.',
  publicAppUrl: DEFAULT_PUBLIC_APP_URL,
  githubUrl: DEFAULT_GITHUB_URL,
  adminEmailHash: DEFAULT_ADMIN_EMAIL_HASH,
};

export function sanitizeSafeHttpUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      parsed.hostname.includes('.')
    ) {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

// Pure-JS SHA-256 fallback for iframe/non-secure contexts where crypto.subtle may be unavailable
function sha256Fallback(input: string): string {
  const utf8 = new TextEncoder().encode(input);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
    0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
    0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
    0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
    0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
    0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLen = utf8.length * 8;
  const paddedLen = Math.ceil((utf8.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(utf8);
  padded[utf8.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const W = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let i = 0; i < paddedLen; i += 64) {
    for (let t = 0; t < 16; t++) {
      W[t] = view.getUint32(i + t * 4, false);
    }
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(W[t - 15], 7) ^ rotr(W[t - 15], 18) ^ (W[t - 15] >>> 3);
      const s1 = rotr(W[t - 2], 17) ^ rotr(W[t - 2], 19) ^ (W[t - 2] >>> 10);
      W[t] = (W[t - 16] + s0 + W[t - 7] + s1) >>> 0;
    }

    let a = H[0], b = H[1], c = H[2], d = H[3];
    let e = H[4], f = H[5], g = H[6], h = H[7];

    for (let t = 0; t < 64; t++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[t] + W[t]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((x) => x.toString(16).padStart(8, '0'))
    .join('');
}

export async function hashAdminEmail(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle?.digest) {
      const bytes = new TextEncoder().encode(normalized);
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fall back to pure-JS SHA-256 below
  }
  return sha256Fallback(normalized);
}

export function normalizeReleaseIsoWib(localDateTime: string): Date | null {
  if (!localDateTime) return null;
  const trimmed = localDateTime.trim();
  const isoCandidate = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)
    ? `${trimmed}:00+07:00`
    : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(trimmed)
      ? `${trimmed}+07:00`
      : trimmed;
  const parsed = new Date(isoCandidate);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function loadAdminSettings(): AdminSettings {
  try {
    const raw = window.localStorage.getItem(ADMIN_STORAGE_KEY);
    if (!raw) return DEFAULT_ADMIN_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AdminSettings>;
    return {
      ...DEFAULT_ADMIN_SETTINGS,
      ...parsed,
      publicAppUrl:
        typeof parsed.publicAppUrl === 'string' &&
        parsed.publicAppUrl.trim() &&
        !parsed.publicAppUrl.includes(
          'ais-pre-yami7kry4yw7bf5szlqh34-82598338316.asia-northeast1.run.app'
        )
          ? parsed.publicAppUrl.trim()
          : DEFAULT_PUBLIC_APP_URL,
      githubUrl:
        typeof parsed.githubUrl === 'string' && parsed.githubUrl.trim()
          ? parsed.githubUrl.trim()
          : DEFAULT_GITHUB_URL,
      adminEmailHash:
        typeof parsed.adminEmailHash === 'string' &&
        /^[0-9a-f]{64}$/i.test(parsed.adminEmailHash.trim())
          ? parsed.adminEmailHash.trim().toLowerCase()
          : DEFAULT_ADMIN_EMAIL_HASH,
    };
  } catch {
    return DEFAULT_ADMIN_SETTINGS;
  }
}

export function saveAdminSettings(settings: AdminSettings): void {
  try {
    window.localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function formatIndonesianDateLabel(localDateTime: string): string {
  const parsed = normalizeReleaseIsoWib(localDateTime);
  if (!parsed) return '1 Januari 2027';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(parsed);
}
