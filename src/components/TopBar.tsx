import type { StudioView } from '../types/card';

interface TopBarProps {
  brandName?: string;
  activeView: StudioView;
  onSelectView: (view: StudioView) => void;
  onQuickExportPng: () => void;
  isExporting: boolean;
}

const NAV_ITEMS: { id: StudioView; label: string }[] = [
  { id: 'studio', label: 'Studio' },
  { id: 'gallery', label: 'Presets' },
  { id: 'audio', label: 'Audio' },
  { id: 'weather', label: 'Cuaca' },
  { id: 'export', label: 'Export' },
];

export function TopBar({
  brandName = 'Kumo Tape',
  activeView,
  onSelectView,
  onQuickExportPng,
  isExporting,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#09090B]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-8 px-6">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onSelectView('studio')}
          className="text-lg font-semibold tracking-tight text-white transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white whitespace-nowrap shrink-0"
        >
          {brandName.trim() || 'Kumo Tape'}
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-6 sm:gap-8 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`relative py-1 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white ${
                  isActive
                    ? 'text-white'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[19px] h-[1.5px] bg-white"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onQuickExportPng}
            disabled={isExporting}
            className="rounded-lg bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition-all duration-150 hover:bg-zinc-200 active:scale-[0.98] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white whitespace-nowrap shrink-0"
          >
            {isExporting ? 'Rendering…' : 'Export PNG'}
          </button>
        </div>
      </div>
    </header>
  );
}
