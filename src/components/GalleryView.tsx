import { BookmarkPlus, Trash2 } from 'lucide-react';
import {
  CHARACTER_PRESETS,
  CLOUD_PRESETS,
  DEFAULT_CARD_CONFIG,
  SCENE_PRESETS,
} from '../data/presets';
import type { SavedCardItem, ScenePreset } from '../types/card';
import { MusicCardStage } from './MusicCardStage';

interface GalleryViewProps {
  savedCards: SavedCardItem[];
  onSaveCurrentCard: () => void;
  onLoadSavedCard: (item: SavedCardItem) => void;
  onDeleteSavedCard: (id: string) => void;
  onApplyScene: (scene: ScenePreset) => void;
}

export function GalleryView({
  savedCards,
  onSaveCurrentCard,
  onLoadSavedCard,
  onDeleteSavedCard,
  onApplyScene,
}: GalleryViewProps) {
  return (
    <section className="mx-auto max-w-[1360px] px-6 py-10 space-y-12">
      {/* Section 1: User's Saved Cards Library */}
      <div>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl">
            <h1 className="text-2xl font-semibold tracking-tight text-white [text-wrap:balance] sm:text-3xl">
              Saved Cards &amp; Themes
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
              Save your favorite 9:16 slowed &amp; reverb setups locally and
              reopen them anytime, or start from a curated theme below.
            </p>
          </div>
          <button
            type="button"
            onClick={onSaveCurrentCard}
            className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 whitespace-nowrap shrink-0"
          >
            <BookmarkPlus className="h-4 w-4" />
            Save Current Card
          </button>
        </div>

        {savedCards.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-8 text-center">
            <p className="text-sm font-medium text-zinc-200">
              No saved cards yet
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Click &ldquo;Save Current Card&rdquo; to keep your custom title,
              clouds, wave animation, color grade, and audio tuning here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-4">
            {savedCards.map((item) => {
              const character =
                CHARACTER_PRESETS.find((c) => c.id === item.config.characterId) ??
                CHARACTER_PRESETS[0];
              const cloud =
                CLOUD_PRESETS.find((c) => c.id === item.config.cloudId) ??
                CLOUD_PRESETS[0];

              return (
                <div key={item.id} className="group flex flex-col">
                  <button
                    type="button"
                    onClick={() => onLoadSavedCard(item)}
                    className="w-full rounded-2xl text-left transition-transform duration-200 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                  >
                    <div className="pointer-events-none">
                      <MusicCardStage
                        config={item.config}
                        character={character}
                        cloud={cloud}
                        isPlaying={false}
                        currentTime={54}
                        duration={210}
                        visualizerBars={[0.3, 0.55, 0.4, 0.72, 0.35]}
                        isLiked={false}
                        isLooping={true}
                        onTogglePlay={() => {}}
                        onPrevTrack={() => {}}
                        onNextTrack={() => {}}
                        onSeek={() => {}}
                        onToggleLike={() => {}}
                        onToggleLoop={() => {}}
                        compact
                      />
                    </div>
                  </button>

                  <div className="mt-3 flex items-baseline justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-semibold text-white">
                        {item.name}
                      </h2>
                      <p className="mt-0.5 truncate font-mono text-[11px] tabular-nums text-zinc-400">
                        {item.audio.speed.toFixed(2)}× · {item.audio.reverb}%
                        reverb · +{item.audio.bassBoost ?? 0}dB
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onLoadSavedCard(item)}
                        className="text-xs font-medium text-zinc-200 hover:text-white hover:underline underline-offset-4"
                      >
                        Load
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSavedCard(item.id)}
                        aria-label={`Delete ${item.name}`}
                        className="text-zinc-500 transition-colors hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 2: Curated Built-in Themes */}
      <div>
        <div className="mb-6">
          <h2 className="text-lg font-semibold tracking-tight text-white">
            Curated Themes
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-4">
          {SCENE_PRESETS.map((scene) => {
            const previewConfig = {
              ...DEFAULT_CARD_CONFIG,
              ...scene.card,
            };
            const character =
              CHARACTER_PRESETS.find((c) => c.id === previewConfig.characterId) ??
              CHARACTER_PRESETS[0];
            const cloud =
              CLOUD_PRESETS.find((c) => c.id === previewConfig.cloudId) ??
              CLOUD_PRESETS[0];

            return (
              <div key={scene.id} className="group flex flex-col">
                <button
                  type="button"
                  onClick={() => onApplyScene(scene)}
                  className="w-full rounded-2xl text-left transition-transform duration-200 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                >
                  <div className="pointer-events-none">
                    <MusicCardStage
                      config={previewConfig}
                      character={character}
                      cloud={cloud}
                      isPlaying={false}
                      currentTime={64}
                      duration={210}
                      visualizerBars={[0.3, 0.5, 0.4, 0.7, 0.35]}
                      isLiked={false}
                      isLooping={true}
                      onTogglePlay={() => {}}
                      onPrevTrack={() => {}}
                      onNextTrack={() => {}}
                      onSeek={() => {}}
                      onToggleLike={() => {}}
                      onToggleLoop={() => {}}
                      compact
                    />
                  </div>
                </button>

                <div className="mt-3.5 flex items-baseline justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-white">
                      {scene.name}
                    </h3>
                    <p className="mt-0.5 truncate text-xs text-zinc-400">
                      {scene.vibeNote}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onApplyScene(scene)}
                    className="text-xs font-medium text-zinc-300 underline-offset-4 transition-colors hover:text-white hover:underline whitespace-nowrap shrink-0"
                  >
                    Load
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
