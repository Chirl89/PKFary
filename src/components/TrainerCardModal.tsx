import { useMemo, useState } from 'react';
import { getRegionLeague } from '../data/league';
import {
  isRegionUnlocked,
  REGIONS,
  type RegionId,
} from '../data/regions';
import { SPECIES_LIST } from '../data/speciesCatalog';
import {
  getRegionLeagueProgress,
  isPerfectPokemon,
  type SafariEconomySnapshot,
} from '../engine';
import type { SaveState } from '../types';
import { formatMoney, formatSpecialPoints } from '../utils/formatters';
import { CrownIcon, LockIcon, TrainerIcon } from './PixelIcons';
import { TypeIcon } from './TypeIcon';

interface TrainerCardModalProps {
  isOpen: boolean;
  state: SaveState;
  economy: SafariEconomySnapshot;
  onClose: () => void;
}

export function TrainerCardModal({
  isOpen,
  state,
  economy,
  onClose,
}: TrainerCardModalProps) {
  const [selectedRegionId, setSelectedRegionId] = useState<RegionId>('kanto');

  const stats = useMemo(() => {
    const totalSpecies = SPECIES_LIST.length;
    const discoveredCount = state.discoveredSpeciesIds.length;
    const totalPokemon = state.pokemon.length;
    let shinyCount = 0;
    let perfectCount = 0;
    for (const mon of state.pokemon) {
      if (mon.isShiny) shinyCount += 1;
      if (isPerfectPokemon(mon)) perfectCount += 1;
    }

    let totalBadges = 0;
    let clearedLeagues = 0;
    let unlockedRegions = 0;
    for (const region of REGIONS) {
      if (isRegionUnlocked(region.id, state.discoveredSpeciesIds, state.leagueProgress)) {
        unlockedRegions += 1;
      }
      const prog = getRegionLeagueProgress(state, region.id);
      totalBadges += prog.badgesEarned;
      if (prog.championCleared) {
        clearedLeagues += 1;
      }
    }

    return {
      totalSpecies,
      discoveredCount,
      dexPct: totalSpecies > 0 ? Math.round((discoveredCount / totalSpecies) * 100) : 0,
      totalPokemon,
      shinyCount,
      perfectCount,
      totalBadges,
      maxBadges: REGIONS.length * 8,
      clearedLeagues,
      unlockedRegions,
    };
  }, [state]);

  const effectiveRegionId: RegionId = isRegionUnlocked(
    selectedRegionId,
    state.discoveredSpeciesIds,
    state.leagueProgress,
  )
    ? selectedRegionId
    : 'kanto';

  const regionLeague = useMemo(
    () => getRegionLeague(effectiveRegionId),
    [effectiveRegionId],
  );
  const regionProgress = useMemo(
    () => getRegionLeagueProgress(state, effectiveRegionId),
    [state, effectiveRegionId],
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0a0f18]/85 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        data-focus-scope="modal"
        className="hgss-window flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera estilo Tarjeta de Entrenador HGSS */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-700/80 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-400/50 bg-slate-900">
              <TrainerIcon size={24} />
            </span>
            <div>
              <h2 className="hgss-pixel-shadow text-sm font-extrabold text-white sm:text-base">
                Ficha de Entrenador
              </h2>
              <p className="text-[11px] text-slate-400">
                {stats.unlockedRegions}/{REGIONS.length} regiones · {stats.totalBadges}/{stats.maxBadges} medallas
              </p>
            </div>
          </div>
          <button
            type="button"
            data-modal-close
            aria-label="Cerrar Ficha de Entrenador"
            onClick={onClose}
            className="hgss-btn hgss-btn-steel flex min-h-9 min-w-9 items-center justify-center text-xs font-extrabold"
          >
            ✕
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-4">
          {/* Resumen global compacto */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="hgss-plate p-2.5">
              <div className="text-[10px] font-semibold text-slate-400">SafariDex</div>
              <div className="mt-0.5 font-mono text-xs font-extrabold text-emerald-300 sm:text-sm">
                {stats.discoveredCount}/{stats.totalSpecies}
              </div>
              <div className="text-[10px] text-slate-400">{stats.dexPct}% completada</div>
            </div>

            <div className="hgss-plate p-2.5">
              <div className="text-[10px] font-semibold text-slate-400">Hábitats</div>
              <div className="mt-0.5 font-mono text-xs font-extrabold text-sky-300 sm:text-sm">
                {economy.unlockedHabitatsCount}/18
              </div>
              <div className="text-[10px] text-slate-400">
                {economy.totalExhibited} exhibidos
              </div>
            </div>

            <div className="hgss-plate p-2.5">
              <div className="text-[10px] font-semibold text-slate-400">Colección</div>
              <div className="mt-0.5 font-mono text-xs font-extrabold text-white sm:text-sm">
                {stats.totalPokemon} Pokémon
              </div>
              <div className="text-[10px] text-amber-300">
                ✨ {stats.shinyCount} · ⭐ {stats.perfectCount}
              </div>
            </div>

            <div className="hgss-plate p-2.5">
              <div className="text-[10px] font-semibold text-slate-400">Ligas</div>
              <div className="mt-0.5 font-mono text-xs font-extrabold text-amber-300 sm:text-sm">
                {stats.clearedLeagues}/{REGIONS.length} Campeón
              </div>
              <div className="truncate font-mono text-[10px] text-slate-400">
                {formatMoney(state.money)} · {formatSpecialPoints(state.specialPoints)} PE
              </div>
            </div>
          </div>

          {/* Estuche de Medallas de Liga por Región */}
          <div className="hgss-plate space-y-3 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="hgss-pixel-shadow text-xs font-extrabold text-white sm:text-sm">
                  Estuche de Medallas · {regionLeague.leagueName}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {regionProgress.badgesEarned}/8 medallas
                  {regionProgress.championCleared ? ' · 👑 Campeón de Liga' : ''}
                </p>
              </div>
              {regionProgress.championCleared && (
                <span className="inline-flex items-center gap-1 rounded border border-amber-400/70 bg-amber-500/20 px-2 py-0.5 text-[10px] font-extrabold text-amber-200">
                  <CrownIcon size={12} />
                  <span>Liga superada</span>
                </span>
              )}
            </div>

            {/* Selector de las 9 regiones */}
            <div className="flex flex-wrap gap-1.5">
              {REGIONS.map((region) => {
                const unlocked = isRegionUnlocked(
                  region.id,
                  state.discoveredSpeciesIds,
                  state.leagueProgress,
                );
                const prog = getRegionLeagueProgress(state, region.id);
                const isSelected = region.id === effectiveRegionId;
                return (
                  <button
                    key={region.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => setSelectedRegionId(region.id)}
                    className={`inline-flex min-h-8 items-center gap-1 rounded border px-2 text-[11px] font-bold transition ${
                      isSelected
                        ? 'border-amber-300 bg-amber-400 text-slate-950'
                        : unlocked
                          ? 'border-slate-700 bg-slate-900/80 text-slate-200 hover:border-slate-500'
                          : 'cursor-not-allowed border-slate-800 bg-slate-950/60 text-slate-500 opacity-55'
                    }`}
                  >
                    {!unlocked && <LockIcon size={11} />}
                    <span>{region.name}</span>
                    {unlocked && (
                      <span
                        className={`font-mono text-[10px] ${
                          isSelected ? 'text-slate-900' : 'text-amber-300'
                        }`}
                      >
                        {prog.badgesEarned}/8
                      </span>
                    )}
                    {unlocked && prog.championCleared && <CrownIcon size={11} />}
                  </button>
                );
              })}
            </div>

            {/* Cuadrícula de las 8 medallas de la región */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {regionLeague.gyms.map((gym) => {
                const earned = regionProgress.badgesEarned >= gym.order;
                return (
                  <div
                    key={gym.id}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 transition ${
                      earned
                        ? 'border-amber-400/70 bg-amber-500/15'
                        : 'border-slate-800 bg-slate-950/60 opacity-55'
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border ${
                        earned
                          ? 'border-amber-300/60 bg-slate-900'
                          : 'border-slate-800 bg-slate-950 grayscale'
                      }`}
                    >
                      <TypeIcon type={gym.specialtyType} size={18} />
                    </span>
                    <div className="min-w-0 flex-1 leading-tight">
                      <div
                        className={`truncate text-[11px] font-extrabold ${
                          earned ? 'text-amber-200' : 'text-slate-400'
                        }`}
                      >
                        {gym.badgeName}
                      </div>
                      <div className="truncate text-[10px] text-slate-400">
                        #{gym.order} · {gym.name}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
