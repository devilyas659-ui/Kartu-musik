import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, Link2, Share2, X } from 'lucide-react';
import { sanitizeSafeHttpUrl } from '../types/admin';
import type { AudioSettings, CardConfig } from '../types/card';
import {
  buildShareUrl,
  copyTextSafely,
  type ShareMode,
} from '../utils/shareLink';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: CardConfig;
  audioSettings: AudioSettings;
  trackId: string;
  hasLocalCustomMedia: boolean;
  publicAppUrl?: string;
  githubUrl?: string;
  onPreviewPlayerView: () => void;
  onNotify: (msg: string) => void;
}

export function ShareModal({
  isOpen,
  onClose,
  config,
  audioSettings,
  trackId,
  hasLocalCustomMedia,
  publicAppUrl,
  githubUrl,
  onPreviewPlayerView,
  onNotify,
}: ShareModalProps) {
  const [mode, setMode] = useState<ShareMode>('player');
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const safeGithubUrl = useMemo(
    () => sanitizeSafeHttpUrl(githubUrl ?? ''),
    [githubUrl]
  );

  const shareUrl = useMemo(() => {
    if (!isOpen) return '';
    return buildShareUrl({
      config,
      audio: audioSettings,
      trackId,
      mode,
      baseUrl: publicAppUrl,
    });
  }, [isOpen, config, audioSettings, trackId, mode, publicAppUrl]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const shareText = `${config.songTitle || 'Slowed & Reverb Card'}${config.artistName ? ` — ${config.artistName}` : ''} (${config.versionLabel || 'slowed + reverb'})`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`;
  const telegramHref = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`;

  const handleCopy = async () => {
    const ok = await copyTextSafely(shareUrl);
    if (ok) {
      setCopied(true);
      onNotify('Link siap dibagikan — sudah disalin');
      window.setTimeout(() => setCopied(false), 2200);
    } else {
      inputRef.current?.select();
      onNotify('Pilih & salin link secara manual');
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: config.songTitle || 'Kumo Tape',
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled or blocked — fall back to copy
      }
    }
    await handleCopy();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bagikan link card"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-5 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-white/12 bg-[#111114] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
              <Link2 className="h-4 w-4 text-zinc-300" />
              Bagikan Link Card
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Siapa pun yang membuka link akan melihat desain card, gelombang,
              dan setelan slowed &amp; reverb ini secara langsung.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog bagikan"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Link Mode Selector */}
        <div className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-white/[0.05] p-1">
          <button
            type="button"
            onClick={() => setMode('player')}
            className={`rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              mode === 'player'
                ? 'bg-white text-zinc-950'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Link Tampilan Player
          </button>
          <button
            type="button"
            onClick={() => setMode('studio')}
            className={`rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              mode === 'studio'
                ? 'bg-white text-zinc-950'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Link Edit di Studio
          </button>
        </div>

        <p className="mt-2.5 text-[11px] text-zinc-500">
          {mode === 'player'
            ? 'Langsung menampilkan card 9:16 layar penuh dengan tombol play audio.'
            : 'Membuka editor lengkap dengan semua setelan desain yang sudah terisi.'}
        </p>

        {/* Share URL Box */}
        <div className="mt-4 flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            readOnly
            value={shareUrl}
            onFocus={(e) => e.currentTarget.select()}
            aria-label="Shareable card link"
            className="min-w-0 flex-1 rounded-lg border border-white/12 bg-[#09090B] px-3 py-2.5 font-mono text-xs text-zinc-200 focus:border-white/40 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Disalin
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Salin
              </>
            )}
          </button>
        </div>

        {hasLocalCustomMedia && (
          <p className="mt-3 text-[11px] leading-relaxed text-zinc-400">
            Catatan: Foto atau file MP3 yang kamu upload dari perangkat lokal
            tidak ikut terbawa di dalam link — penerima akan melihat preset
            terdekat bersama judul, gelombang, dan setelan reverb-mu.
          </p>
        )}

        {/* Quick Share Channels */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
          <div className="flex items-center gap-4 text-xs font-medium">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="text-zinc-300 underline-offset-4 transition-colors hover:text-white hover:underline whitespace-nowrap"
            >
              WhatsApp
            </a>
            <a
              href={telegramHref}
              target="_blank"
              rel="noopener noreferrer"
              className="text-zinc-300 underline-offset-4 transition-colors hover:text-white hover:underline whitespace-nowrap"
            >
              Telegram
            </a>
            <button
              type="button"
              onClick={handleNativeShare}
              className="inline-flex items-center gap-1 text-zinc-300 transition-colors hover:text-white whitespace-nowrap"
            >
              <Share2 className="h-3.5 w-3.5" />
              Lainnya
            </button>
            {safeGithubUrl && (
              <a
                href={safeGithubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-zinc-300 underline-offset-4 transition-colors hover:text-white hover:underline whitespace-nowrap"
              >
                GitHub
              </a>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onPreviewPlayerView();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-white transition-opacity hover:opacity-80 whitespace-nowrap shrink-0"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Lihat Tampilan Link
          </button>
        </div>
      </div>
    </div>
  );
}
