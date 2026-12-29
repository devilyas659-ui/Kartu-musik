import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Copy,
  Eye,
  EyeOff,
  Link2,
  Lock,
  Mail,
  Power,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  formatIndonesianDateLabel,
  hashAdminEmail,
  sanitizeSafeHttpUrl,
  type AdminSettings,
} from '../types/admin';
import { copyTextSafely } from '../utils/shareLink';

interface AdminModalProps {
  isOpen: boolean;
  isUnlocked: boolean;
  settings: AdminSettings;
  cloudMotion: boolean;
  weatherAutoRefreshMin: number;
  onClose: () => void;
  onUnlock: () => void;
  onLock: () => void;
  onUpdateSettings: (patch: Partial<AdminSettings>) => void;
  onResetSettings: () => void;
  onToggleCloudMotion: (enabled: boolean) => void;
  onChangeWeatherRefresh: (minutes: number) => void;
  onEnterStudio: () => void;
  onNotify: (message: string) => void;
}

export function AdminModal({
  isOpen,
  isUnlocked,
  settings,
  cloudMotion,
  weatherAutoRefreshMin,
  onClose,
  onUnlock,
  onLock,
  onUpdateSettings,
  onResetSettings,
  onToggleCloudMotion,
  onChangeWeatherRefresh,
  onEnterStudio,
  onNotify,
}: AdminModalProps) {
  const [emailInput, setEmailInput] = useState('');
  const [showEmail, setShowEmail] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [newEmail, setNewEmail] = useState('');
  const [showNewEmail, setShowNewEmail] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setAuthError(null);
      setEmailInput('');
      setShowEmail(false);
      setNewEmail('');
      setShowNewEmail(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = emailInput.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@')) {
      setAuthError('Masukkan email yang valid.');
      return;
    }

    setIsChecking(true);
    setAuthError(null);
    try {
      const digest = await hashAdminEmail(cleaned);
      if (digest === settings.adminEmailHash) {
        setEmailInput('');
        setShowEmail(false);
        onUnlock();
        onNotify('Akses admin terverifikasi');
      } else {
        setAuthError('Email tidak terdaftar sebagai admin.');
      }
    } catch {
      setAuthError('Verifikasi gagal. Coba lagi.');
    } finally {
      setIsChecking(false);
    }
  };

  const handleSaveNewEmail = async () => {
    const cleaned = newEmail.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@') || !cleaned.includes('.')) {
      onNotify('Masukkan format email yang valid');
      return;
    }
    try {
      const digest = await hashAdminEmail(cleaned);
      onUpdateSettings({ adminEmailHash: digest });
      setNewEmail('');
      setShowNewEmail(false);
      onNotify('Email admin berhasil diperbarui');
    } catch {
      onNotify('Gagal memperbarui email admin');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Panel Admin"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-white/[0.12] bg-[#111114] text-zinc-100 shadow-2xl"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/[0.08] bg-[#111114]/95 px-5 py-4 backdrop-blur-sm">
          <div className="flex items-center gap-2.5">
            {isUnlocked ? (
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
            ) : (
              <Lock className="h-4 w-4 text-zinc-400" />
            )}
            <div>
              <h2 className="text-sm font-semibold text-white">Panel Admin</h2>
              <p className="text-[11px] text-zinc-500">
                {isUnlocked
                  ? 'Kelola status off/standby, jadwal rilis, dan tampilan'
                  : 'Verifikasi email privat untuk membuka pengaturan'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel admin"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Locked Private Email Gate */}
        {!isUnlocked ? (
          <form
            noValidate
            onSubmit={(e) => void handleEmailSubmit(e)}
            className="space-y-4 p-5"
          >
            <div className="space-y-2">
              <label
                htmlFor="admin-email-input"
                className="block text-xs font-medium text-zinc-300"
              >
                Email Admin
              </label>
              <div className="relative">
                <input
                  id="admin-email-input"
                  type={showEmail ? 'email' : 'password'}
                  autoFocus
                  autoComplete="off"
                  spellCheck={false}
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    setAuthError(null);
                  }}
                  placeholder="Masukkan email admin"
                  className="w-full rounded-lg border border-white/[0.12] bg-[#09090B] py-2.5 pr-10 pl-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowEmail((v) => !v)}
                  aria-label={showEmail ? 'Sembunyikan email' : 'Tampilkan email'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-zinc-500 hover:text-white"
                >
                  {showEmail ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {authError && (
                <p className="text-xs text-amber-300">{authError}</p>
              )}
              <p className="text-[11px] text-zinc-500">
                Email diverifikasi secara privat dan tidak ditampilkan di aplikasi.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-white/[0.12] px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-white/[0.06] hover:text-white"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isChecking}
                className="rounded-lg bg-white px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-200 disabled:opacity-60"
              >
                {isChecking ? 'Memeriksa…' : 'Masuk Admin'}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-6 p-5">
            {/* App Status Controls */}
            <section className="space-y-3.5">
              <div className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#09090B] p-4">
                <div className="flex items-start gap-3">
                  <Power
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      settings.standbyEnabled ? 'text-amber-300' : 'text-emerald-400'
                    }`}
                  />
                  <div>
                    <div className="text-xs font-semibold text-white">
                      {settings.standbyEnabled
                        ? 'Status: Standby / Off Dulu'
                        : 'Status: Online / Aktif'}
                    </div>
                    <p className="mt-0.5 text-[11px] text-zinc-400">
                      {settings.standbyEnabled
                        ? 'Pengunjung melihat halaman hitung mundur rilis.'
                        : 'Aplikasi studio langsung terbuka normal.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.standbyEnabled}
                  aria-label="Toggle mode standby"
                  onClick={() => {
                    const next = !settings.standbyEnabled;
                    onUpdateSettings({ standbyEnabled: next });
                    onNotify(
                      next
                        ? 'Aplikasi masuk mode Standby / Off'
                        : 'Aplikasi diaktifkan (Online)'
                    );
                  }}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                    settings.standbyEnabled ? 'bg-amber-400' : 'bg-emerald-500'
                  }`}
                >
                  <span
                    className={`block h-4 w-4 rounded-full bg-zinc-950 transition-transform ${
                      settings.standbyEnabled
                        ? 'translate-x-[24px]'
                        : 'translate-x-[4px]'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between px-1">
                <div>
                  <span className="block text-xs font-medium text-zinc-200">
                    Izinkan Tombol Preview untuk Pengunjung
                  </span>
                  <span className="block text-[11px] text-zinc-500">
                    Matikan agar pengunjung tetap di layar rilis sampai aktif
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.allowPublicPreview}
                  onClick={() =>
                    onUpdateSettings({
                      allowPublicPreview: !settings.allowPublicPreview,
                    })
                  }
                  className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
                    settings.allowPublicPreview ? 'bg-white' : 'bg-white/15'
                  }`}
                >
                  <span
                    className={`block h-3.5 w-3.5 rounded-full transition-transform ${
                      settings.allowPublicPreview
                        ? 'translate-x-[19px] bg-zinc-950'
                        : 'translate-x-[3px] bg-zinc-300'
                    }`}
                  />
                </button>
              </div>

              <button
                type="button"
                onClick={onEnterStudio}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200"
              >
                <span>Masuk &amp; Edit Studio (Mode Admin)</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </section>

            <hr className="border-white/[0.07]" />

            {/* Editable Release Info */}
            <section className="space-y-3.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Ubah Info Rilis &amp; Tampilan
              </h3>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-app-name"
                    className="block text-xs text-zinc-300"
                  >
                    Nama Aplikasi
                  </label>
                  <input
                    id="admin-app-name"
                    type="text"
                    value={settings.appName}
                    onChange={(e) =>
                      onUpdateSettings({ appName: e.target.value })
                    }
                    className="w-full rounded-lg border border-white/[0.1] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-white/35 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-eyebrow"
                    className="block text-xs text-zinc-300"
                  >
                    Label Atas
                  </label>
                  <input
                    id="admin-eyebrow"
                    type="text"
                    value={settings.eyebrowText}
                    onChange={(e) =>
                      onUpdateSettings({ eyebrowText: e.target.value })
                    }
                    className="w-full rounded-lg border border-white/[0.1] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-white/35 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-release-dt"
                    className="block text-xs text-zinc-300"
                  >
                    Tanggal &amp; Jam Rilis (WIB)
                  </label>
                  <input
                    id="admin-release-dt"
                    type="datetime-local"
                    value={settings.releaseDateIso}
                    onChange={(e) => {
                      const val = e.target.value;
                      onUpdateSettings({
                        releaseDateIso: val,
                        releaseDateLabel: formatIndonesianDateLabel(val),
                      });
                    }}
                    className="w-full rounded-lg border border-white/[0.1] bg-[#09090B] px-3 py-2 font-mono text-xs text-white focus:border-white/35 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-release-label"
                    className="block text-xs text-zinc-300"
                  >
                    Teks Tanggal Rilis
                  </label>
                  <input
                    id="admin-release-label"
                    type="text"
                    value={settings.releaseDateLabel}
                    onChange={(e) =>
                      onUpdateSettings({ releaseDateLabel: e.target.value })
                    }
                    className="w-full rounded-lg border border-white/[0.1] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-white/35 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="admin-standby-msg"
                  className="block text-xs text-zinc-300"
                >
                  Pesan Standby / Maintenance
                </label>
                <textarea
                  id="admin-standby-msg"
                  rows={3}
                  value={settings.standbyMessage}
                  onChange={(e) =>
                    onUpdateSettings({ standbyMessage: e.target.value })
                  }
                  className="w-full rounded-lg border border-white/[0.1] bg-[#09090B] px-3 py-2 text-xs leading-relaxed text-white focus:border-white/35 focus:outline-none"
                />
              </div>
            </section>

            <hr className="border-white/[0.07]" />

            {/* Editable App & GitHub Links */}
            <section className="space-y-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                <Link2 className="h-3.5 w-3.5" />
                Link Aplikasi &amp; GitHub
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="admin-public-url"
                  className="block text-xs text-zinc-300"
                >
                  Link Utama Aplikasi (untuk Bagikan)
                </label>
                <div className="flex gap-2">
                  <input
                    id="admin-public-url"
                    type="url"
                    autoComplete="off"
                    spellCheck={false}
                    value={settings.publicAppUrl}
                    onChange={(e) =>
                      onUpdateSettings({ publicAppUrl: e.target.value })
                    }
                    placeholder="https://..."
                    className="min-w-0 flex-1 rounded-lg border border-white/[0.1] bg-[#09090B] px-3 py-2 font-mono text-xs text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const normalized = sanitizeSafeHttpUrl(settings.publicAppUrl);
                      if (!normalized) {
                        onNotify('Format link aplikasi belum valid');
                        return;
                      }
                      void copyTextSafely(normalized).then((ok) => {
                        onNotify(
                          ok ? 'Link aplikasi disalin' : 'Salin link secara manual'
                        );
                      });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.14] px-3 py-2 text-xs font-medium text-white hover:bg-white/[0.08] whitespace-nowrap shrink-0"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>Salin</span>
                  </button>
                </div>
                <p className="text-[11px] text-zinc-500">
                  Semua link dari tombol Bagikan otomatis memakai URL ini agar
                  pengguna bisa langsung membuka &amp; install aplikasi.
                </p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="admin-github-url"
                  className="block text-xs text-zinc-300"
                >
                  Link Repository GitHub (Opsional)
                </label>
                <input
                  id="admin-github-url"
                  type="url"
                  autoComplete="off"
                  spellCheck={false}
                  value={settings.githubUrl}
                  onChange={(e) =>
                    onUpdateSettings({ githubUrl: e.target.value })
                  }
                  placeholder="https://github.com/username/repo"
                  className="w-full rounded-lg border border-white/[0.1] bg-[#09090B] px-3 py-2 font-mono text-xs text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
                />
                {settings.githubUrl.trim() &&
                !sanitizeSafeHttpUrl(settings.githubUrl) ? (
                  <p className="text-[11px] text-amber-300">
                    Format URL GitHub belum valid (contoh: https://github.com/user/repo).
                  </p>
                ) : (
                  <p className="text-[11px] text-zinc-500">
                    Tempel URL repo GitHub kamu di sini agar tombol GitHub tampil
                    di layar rilis dan dialog bagikan.
                  </p>
                )}
              </div>
            </section>

            <hr className="border-white/[0.07]" />

            {/* Performance Controls */}
            <section className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Performa Ringan
              </h3>

              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-300">
                  Animasi Gerak Awan (Background)
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={cloudMotion}
                  onClick={() => onToggleCloudMotion(!cloudMotion)}
                  className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
                    cloudMotion ? 'bg-white' : 'bg-white/15'
                  }`}
                >
                  <span
                    className={`block h-3.5 w-3.5 rounded-full transition-transform ${
                      cloudMotion
                        ? 'translate-x-[19px] bg-zinc-950'
                        : 'translate-x-[3px] bg-zinc-300'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-zinc-300">
                  Auto-Refresh Cuaca
                </span>
                <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#09090B] p-0.5">
                  {[
                    { min: 0, label: 'Off' },
                    { min: 5, label: '5m' },
                    { min: 15, label: '15m' },
                  ].map((opt) => (
                    <button
                      key={opt.min}
                      type="button"
                      onClick={() => onChangeWeatherRefresh(opt.min)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        weatherAutoRefreshMin === opt.min
                          ? 'bg-white text-zinc-950'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <hr className="border-white/[0.07]" />

            {/* Private Admin Email Change (never shows current email) */}
            <section className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                <Mail className="h-3.5 w-3.5" />
                Ganti Email Admin (Privat)
              </div>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type={showNewEmail ? 'email' : 'password'}
                    autoComplete="off"
                    spellCheck={false}
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="Email admin baru"
                    className="w-full rounded-lg border border-white/[0.1] bg-[#09090B] py-2 pr-9 pl-3 text-xs text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewEmail((v) => !v)}
                    aria-label={showNewEmail ? 'Sembunyikan email baru' : 'Tampilkan email baru'}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-zinc-500 hover:text-white"
                  >
                    {showNewEmail ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSaveNewEmail()}
                  className="rounded-lg border border-white/[0.14] px-3.5 py-2 text-xs font-medium text-white hover:bg-white/[0.08] whitespace-nowrap shrink-0"
                >
                  Simpan
                </button>
              </div>
              <p className="text-[11px] text-zinc-500">
                Email saat ini disembunyikan dan hanya disimpan dalam bentuk hash.
              </p>
            </section>

            {/* Footer actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-4">
              <button
                type="button"
                onClick={() => {
                  onResetSettings();
                  onNotify('Pengaturan admin direset ke default');
                }}
                className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Default
              </button>

              <button
                type="button"
                onClick={() => {
                  setNewEmail('');
                  setShowNewEmail(false);
                  setAuthError(null);
                  onLock();
                  onNotify('Panel admin dikunci');
                }}
                className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white"
              >
                <Lock className="h-3.5 w-3.5" />
                Kunci Admin
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
