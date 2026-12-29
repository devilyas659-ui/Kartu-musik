import { useState } from 'react';
import { Download, PlusSquare, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'default' | 'subtle';
  appName?: string;
}

export function PWAInstallButton({
  variant = 'default',
  appName = 'Kumo Tape',
}: PWAInstallButtonProps) {
  const { canPromptInstall, isIosInstallable, isInstalled, install } =
    usePWAInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);

  if (isInstalled || (!canPromptInstall && !isIosInstallable)) {
    return null;
  }

  const handleClick = async () => {
    if (canPromptInstall) {
      await install();
      return;
    }
    if (isIosInstallable) {
      setShowIosGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={
          variant === 'subtle'
            ? 'inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#111114]/90 px-3 py-1.5 text-[11px] font-medium text-zinc-200 transition-colors hover:border-white/25 hover:text-white whitespace-nowrap shrink-0'
            : 'inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/15 whitespace-nowrap shrink-0'
        }
      >
        <Download className="h-3.5 w-3.5" />
        <span>{isIosInstallable ? 'Install di iOS' : 'Install App'}</span>
      </button>

      {showIosGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Cara install ${appName} di iOS`}
          onClick={() => setShowIosGuide(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-5 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#111114] p-5 text-left text-zinc-100 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Install {appName}
                </h2>
                <p className="mt-1 text-xs text-zinc-400">
                  Tambahkan ke layar utama iPhone / iPad agar bisa dibuka seperti
                  aplikasi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                aria-label="Tutup panduan install"
                className="rounded-lg p-1 text-zinc-400 transition-colors hover:bg-white/5 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ol className="mt-4 space-y-3 text-xs text-zinc-300">
              <li className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/10 bg-zinc-900 font-mono text-[11px] text-white">
                  1
                </span>
                <span className="inline-flex flex-wrap items-center gap-1">
                  Ketuk tombol <Share className="inline h-3.5 w-3.5 text-white" />{' '}
                  <strong className="font-medium text-white">Share</strong> di
                  Safari.
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/10 bg-zinc-900 font-mono text-[11px] text-white">
                  2
                </span>
                <span className="inline-flex flex-wrap items-center gap-1">
                  Pilih <PlusSquare className="inline h-3.5 w-3.5 text-white" />{' '}
                  <strong className="font-medium text-white">
                    Add to Home Screen
                  </strong>
                  .
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="mt-5 w-full rounded-lg bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
}
