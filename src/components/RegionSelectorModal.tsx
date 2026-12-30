import { useState } from 'react';
import type { RegionConfig, RegionId } from '../data/regions';
import { RegionEmblemIcon } from './ExpeditionIcons';
import { CrownIcon, LockIcon } from './PixelIcons';

export interface RegionSelectorItem {
  region: RegionConfig;
  unlocked: boolean;
  progressLabel: string;
  isCompleted?: boolean;
  isChampion?: boolean;
  lockReason?: string | null;
}

interface RegionSelectorModalProps {
  title: string;
  items: RegionSelectorItem[];
  selectedRegionId: RegionId;
  onSelect: (regionId: RegionId) => void;
  onClose: () => void;
}

export function RegionSelectorModal({
  title,
  items,
  selectedRegionId,
  onSelect,
  onClose,
}: RegionSelectorModalProps) {
  const [lockedNotice, setLockedNotice] = useState<{
    regionName: string;
    reason: string;
  } | null>(null);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0a0f18]/85 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        data-focus-scope="modal"
        className="hgss-window flex max-h-[86dvh] w-full max-w-md flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-700/80 px-4 py-3">
          <h2 className="hgss-pixel-shadow text-sm font-extrabold text-white">
            {title}
          </h2>
          <button
            type="button"
            data-modal-close
            aria-label="Cerrar selector de región"
            onClick={onClose}
            className="hgss-btn hgss-btn-steel flex min-h-10 min-w-10 items-center justify-center text-xs font-black"
          >
            ✕
          </button>
        </div>

        {lockedNotice && (
          <div
            role="alert"
            className="mx-3 mt-3 flex items-start gap-2 rounded-lg border border-amber-400/50 bg-amber-950/40 px-3 py-2 text-xs text-amber-100"
          >
            <span className="mt-0.5 shrink-0">
              <LockIcon size={14} />
            </span>
            <div>
              <span className="font-bold text-amber-200">
                {lockedNotice.regionName} bloqueada:
              </span>{' '}
              {lockedNotice.reason}
            </div>
          </div>
        )}

        <div className="space-y-1.5 overflow-y-auto p-3">
          {items.map((item) => {
            const isSelected = item.region.id === selectedRegionId;
            return (
              <button
                key={item.region.id}
                type="button"
                onClick={() => {
                  if (!item.unlocked) {
                    setLockedNotice({
                      regionName: item.region.name,
                      reason:
                        item.lockReason ??
                        'Supera el Alto Mando de la región anterior para desbloquearla.',
                    });
                    return;
                  }
                  onSelect(item.region.id);
                  onClose();
                }}
                className={`flex min-h-12 w-full items-center justify-between gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
                  isSelected
                    ? 'border-amber-400 bg-slate-800/95 ring-1 ring-amber-400/35'
                    : item.unlocked
                      ? 'border-slate-700/80 bg-slate-900/80 hover:border-slate-500 hover:bg-slate-800/80'
                      : 'border-slate-800/80 bg-slate-950/70 opacity-70 hover:opacity-95'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10"
                    style={{ backgroundColor: `${item.region.accentColor}26` }}
                  >
                    <RegionEmblemIcon regionId={item.region.id} size={20} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-extrabold text-white">
                        {item.region.name}
                      </span>
                      <span className="rounded bg-slate-800 px-1 py-0.5 text-[9px] font-semibold text-slate-400">
                        {item.region.generationLabel}
                      </span>
                      {!item.unlocked && (
                        <span aria-label="Bloqueada" className="inline-flex">
                          <LockIcon size={12} />
                        </span>
                      )}
                      {item.unlocked && item.isChampion && (
                        <span aria-label="Campeón" className="inline-flex text-amber-300">
                          <CrownIcon size={12} />
                        </span>
                      )}
                      {item.unlocked && item.isCompleted && (
                        <span className="rounded bg-emerald-500/20 px-1 py-0.5 text-[9px] font-bold text-emerald-300">
                          100%
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <span
                  className={`shrink-0 font-mono text-xs font-bold ${
                    !item.unlocked
                      ? 'text-slate-500'
                      : item.isCompleted || item.isChampion
                        ? 'text-emerald-300'
                        : 'text-slate-200'
                  }`}
                >
                  {item.progressLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
