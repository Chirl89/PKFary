import { useMemo } from 'react';
import { getHabitatDisplayName, HABITAT_MAP } from '../data/habitats';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  getHabitatEvolutionPreview,
  getPokemonGroupId,
  isSpeciesCompatibleWithHabitatBreeding,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { HabitatId, SaveState } from '../types';
import { PokemonSprite } from './PokemonSprite';
import { TypeIcon } from './TypeIcon';

interface AssignPcToZoneModalProps {
  habitatId: HabitatId;
  zoneId: string;
  state: SaveState;
  store: GameStore;
  onAssigned: (habitatId: HabitatId, zoneId: string) => void;
  onClose: () => void;
}

export function AssignPcToZoneModal({
  habitatId,
  zoneId,
  state,
  store,
  onAssigned,
  onClose,
}: AssignPcToZoneModalProps) {
  const config = HABITAT_MAP[habitatId];

  const assignablePcGroups = useMemo(() => {
    const byGroup = new Map<
      number,
      { groupId: number; sampleSpeciesId: number; count: number; sampleUid: string }
    >();
    for (const mon of state.pokemon) {
      if (mon.location !== 'pc') continue;
      const sp = getSpeciesById(mon.speciesId);
      if (!sp || sp.isDitto) continue;
      if (!isSpeciesCompatibleWithHabitatBreeding(mon.speciesId, habitatId)) continue;
      const groupId = getPokemonGroupId(mon);
      const existing = byGroup.get(groupId);
      if (!existing) {
        byGroup.set(groupId, {
          groupId,
          sampleSpeciesId: mon.speciesId,
          count: 1,
          sampleUid: mon.uid,
        });
      } else {
        existing.count += 1;
      }
    }
    return Array.from(byGroup.values()).sort((a, b) => a.groupId - b.groupId);
  }, [state.pokemon, habitatId]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      data-focus-scope="modal"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="hgss-window flex max-h-[80dvh] w-full max-w-md flex-col p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
              style={{ backgroundColor: `${config.accentColor}28` }}
            >
              <TypeIcon type={config.type} size={18} />
            </span>
            <h3 className="truncate text-sm font-bold text-white">
              Asignar especie a Zona de Cría ({config.type})
            </h3>
          </div>
          <button
            type="button"
            aria-label="Cerrar modal"
            onClick={onClose}
            className="min-h-9 rounded-lg px-2.5 text-slate-300 hover:bg-slate-800"
          >
            ✕
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
          {assignablePcGroups.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-400">
              No tienes Pokémon compatibles en el PC para {getHabitatDisplayName(habitatId, state.habitats[habitatId].level)}.
            </p>
          ) : (
            assignablePcGroups.map((entry) => {
              const sp = getSpeciesById(entry.sampleSpeciesId);
              if (!sp) return null;
              const evoPreview = getHabitatEvolutionPreview(
                sp.id,
                habitatId,
                state.discoveredSpeciesIds,
              );
              return (
                <button
                  key={entry.groupId}
                  type="button"
                  onClick={() => {
                    const ok = store.assignPokemonToBreedingZone(
                      habitatId,
                      zoneId,
                      entry.sampleUid,
                      'breeder',
                    );
                    if (ok) {
                      onAssigned(habitatId, zoneId);
                    }
                    onClose();
                  }}
                  className="flex min-h-12 w-full items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 p-2 text-left hover:border-emerald-400/60"
                >
                  <div className="flex items-center gap-2.5">
                    <PokemonSprite slug={sp.slug} name={sp.name} size={40} />
                    <div>
                      <div className="text-xs font-bold text-white">{sp.name}</div>
                      <div className="text-[10px] text-slate-400">
                        {entry.count} en PC
                        {evoPreview
                          ? ` · Evoluciona aquí → ${evoPreview.isDiscovered ? evoPreview.targetName : '?'}`
                          : ''}
                      </div>
                    </div>
                  </div>
                  <span className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[10px] font-bold text-emerald-300">
                    Asignar
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
