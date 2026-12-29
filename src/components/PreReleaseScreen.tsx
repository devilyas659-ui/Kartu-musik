import { useEffect, useState } from 'react';
import { ArrowRight, Calendar, Check, Copy, ExternalLink, Lock } from 'lucide-react';
import {
  normalizeReleaseIsoWib,
  sanitizeSafeHttpUrl,
  type AdminSettings,
} from '../types/admin';
import { copyTextSafely } from '../utils/shareLink';
import { PWAInstallButton } from './PWAInstallButton';

interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  released: boolean;
}

function parseReleaseMs(isoLocal: string): number {
  const parsed = normalizeReleaseIsoWib(isoLocal);
  if (!parsed) {
    return new Date('2027-01-01T00:00:00+07:00').getTime();
  }
  return parsed.getTime();
}

function getCountdown(targetMs: number, nowMs: number): CountdownParts {
  const diff = targetMs - nowMs;
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, released: true };
  }
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds, released: false };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

interface PreReleaseScreenProps {
  settings: AdminSettings;
  onEnterPreview: () => void;
  onOpenAdmin: () => void;
}

export function PreReleaseScreen({
  settings,
  onEnterPreview,
  onOpenAdmin,
}: PreReleaseScreenProps) {
  const targetMs = parseReleaseMs(settings.releaseDateIso);
  const [countdown, setCountdown] = useState<CountdownParts>(() =>
    getCountdown(targetMs, Date.now())
  );

  useEffect(() => {
    setCountdown(getCountdown(targetMs, Date.now()));
    const timer = window.setInterval(() => {
      setCountdown(getCountdown(targetMs, Date.now()));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [targetMs]);

  const timeLabel = settings.releaseDateIso?.split('T')[1] || '00:00';
  const safeGithubUrl = sanitizeSafeHttpUrl(settings.githubUrl);
  const safePublicAppUrl = sanitizeSafeHttpUrl(settings.publicAppUrl);
  const [copiedAppUrl, setCopiedAppUrl] = useState(false);

  const handleCopyAppUrl = () => {
    if (!safePublicAppUrl) return;
    void copyTextSafely(safePublicAppUrl).then((ok) => {
      if (ok) {
        setCopiedAppUrl(true);
        window.setTimeout(() => setCopiedAppUrl(false), 2000);
      }
    });
  };

  const units = [
    { label: 'Hari', value: String(countdown.days) },
    { label: 'Jam', value: pad2(countdown.hours) },
    { label: 'Menit', value: pad2(countdown.minutes) },
    { label: 'Detik', value: pad2(countdown.seconds) },
  ];

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#09090B] px-6 py-12 text-zinc-100">
      {/* Subtle static ambient glow (zero continuous animation for max smoothness) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 28%, rgba(148, 163, 184, 0.12) 0%, transparent 56%)',
        }}
      />

      <div className="relative z-10 flex w-full max-w-lg flex-col items-center text-center">
        <div className="text-base font-semibold tracking-tight text-white">
          {settings.appName.trim() || 'Kumo Tape'}
        </div>

        <div className="mt-8 inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-400">
          <Calendar className="h-3.5 w-3.5 text-zinc-400" />
          <span>{countdown.released ? 'Sudah Rilis' : settings.eyebrowText}</span>
        </div>

        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-white sm:text-5xl [text-wrap:balance]">
          {settings.releaseDateLabel || '1 Januari 2027'}
        </h1>

        <p className="mt-4 max-w-sm text-sm leading-relaxed text-zinc-400">
          {countdown.released
            ? `${settings.appName || 'Kumo Tape'} kini sudah siap digunakan.`
            : settings.standbyMessage}
        </p>

        {/* Minimal hairline countdown grid */}
        {!countdown.released && (
          <div className="mt-9 grid w-full grid-cols-4 gap-3">
            {units.map((unit) => (
              <div
                key={unit.label}
                className="rounded-2xl border border-white/[0.08] bg-[#111114] px-2 py-4 sm:py-5"
              >
                <div className="font-mono text-2xl font-semibold tabular-nums text-white sm:text-3xl">
                  {unit.value}
                </div>
                <div className="mt-1 text-[10px] uppercase tracking-[0.14em] text-zinc-500">
                  {unit.label}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-9 flex flex-col items-center gap-3">
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {(settings.allowPublicPreview || countdown.released) && (
              <button
                type="button"
                onClick={onEnterPreview}
                className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 active:scale-[0.98]"
              >
                <span>
                  {countdown.released
                    ? `Buka ${settings.appName || 'Kumo Tape'}`
                    : 'Buka Preview Studio'}
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
            <PWAInstallButton
              variant="subtle"
              appName={settings.appName.trim() || 'Kumo Tape'}
            />
            {safeGithubUrl && (
              <a
                href={safeGithubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#111114]/90 px-3 py-1.5 text-[11px] font-medium text-zinc-200 transition-colors hover:border-white/25 hover:text-white whitespace-nowrap shrink-0"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>GitHub</span>
              </a>
            )}
          </div>
          <span className="font-mono text-[10px] text-zinc-500">
            {timeLabel} WIB · Mode standby ringan aktif
          </span>
          {safePublicAppUrl && (
            <div className="mt-1 inline-flex max-w-full items-center gap-2 rounded-lg border border-white/[0.08] bg-[#111114]/80 px-3 py-1.5 font-mono text-[10px] text-zinc-400">
              <a
                href={safePublicAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="truncate transition-colors hover:text-white"
              >
                {safePublicAppUrl}
              </a>
              <button
                type="button"
                onClick={handleCopyAppUrl}
                aria-label="Salin link aplikasi"
                className="shrink-0 text-zinc-400 transition-colors hover:text-white"
              >
                {copiedAppUrl ? (
                  <Check className="h-3 w-3 text-emerald-400" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Discreet bottom-right lock trigger for private admin access */}
      <button
        type="button"
        onClick={onOpenAdmin}
        aria-label="Admin"
        title="Admin"
        className="fixed right-5 bottom-5 z-20 flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#111114]/70 text-zinc-500 transition-colors hover:border-white/20 hover:text-zinc-200"
      >
        <Lock className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
