import { useMemo, useState } from 'react';
import { HABITATS, HABITAT_MAP } from '../data/habitats';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  calculateIvPercent,
  calculateVisitorCaptureReward,
  getActiveBuffs,
  getHabitatCapacityForLevel,
  getHabitatIncomeMultiplier,
  getHabitatUpgradeCost,
  getInventoryCount,
  getPokemonGroupId,
  HABITAT_INCOME_BONUS_PER_LEVEL,
  isSpeciesCompatibleWithHabitat,
  MAX_HABITAT_LEVEL,
  type SafariEconomySnapshot,
} from '../engine';
import type { GameStore, RecentVisitorCaptureEvent } from '../store/gameStore';
import type { HabitatId, PokemonInstance, SaveState } from '../types';
import { formatDuration, formatMoney } from '../utils/formatters';
import { HabitatScene } from '../components/HabitatScene';
import { PokemonSprite } from '../components/PokemonSprite';
import { TypeBadge } from '../components/TypeBadge';

interface HabitatsViewProps {
  state: SaveState;
  economy: SafariEconomySnapshot;
  recentVisitorCaptures: RecentVisitorCaptureEvent[];
  store: GameStore;
  onInspectFamily: (familyId: number) => void;
}

export function HabitatsView({
  state,
  economy,
  recentVisitorCaptures,
  store,
  onInspectFamily,
}: HabitatsViewProps) {
  const [selectedHabitatId, setSelectedHabitatId] = useState<HabitatId>('bicho');

  const selectedConfig = HABITAT_MAP[selectedHabitatId];
  const selectedState = state.habitats[selectedHabitatId];
  const selectedMetrics = economy.byHabitat[selectedHabitatId];

  const pokemonByUid = useMemo(
    () => new Map(state.pokemon.map((p) => [p.uid, p])),
    [state.pokemon],
  );

  const housedPokemon = useMemo(
    () =>
      selectedState.pokemonUids
        .map((uid) => pokemonByUid.get(uid))
        .filter((p): p is PokemonInstance => Boolean(p)),
    [selectedState.pokemonUids, pokemonByUid],
  );

  const compatibleAvailable = useMemo(() => {
    if (!selectedState.unlocked) return [];
    return state.pokemon.filter((p) => {
      if (p.location === 'breeding') return false;
      if (p.location === 'habitat' && p.habitatId === selectedHabitatId) return false;
      return isSpeciesCompatibleWithHabitat(p.speciesId, selectedHabitatId);
    });
  }, [state.pokemon, selectedHabitatId, selectedState.unlocked]);

  const canAffordUnlock = state.money >= selectedConfig.cost;
  const upgradeCost = getHabitatUpgradeCost(selectedHabitatId, selectedState.level);
  const canAffordUpgrade = upgradeCost !== null && state.money >= upgradeCost;
  const nextLevelCapacity =
    selectedState.level < MAX_HABITAT_LEVEL
      ? getHabitatCapacityForLevel(selectedState.level + 1)
      : selectedState.capacity;
  const nextCapacityGain = Math.max(0, nextLevelCapacity - selectedState.capacity);
  const currentIncomeBonusPct = Math.round(
    (getHabitatIncomeMultiplier(selectedState.level) - 1) * 100,
  );
  const nextIncomeBonusPct = Math.round(
    HABITAT_INCOME_BONUS_PER_LEVEL * 100,
  );
  const pokeblockStock = getInventoryCount(state, 'safari_pokeblock');
  const candyStock = getInventoryCount(state, 'safari_candy');
  const feastStock = getInventoryCount(state, 'gourmet_feast');
  const habitatBuffs = getActiveBuffs(state).filter(
    (b) =>
      b.kind === 'global_income_satisfaction' ||
      (b.kind === 'habitat_income' && b.habitatId === selectedHabitatId),
  );

  return (
    <section className="space-y-4">
      {/* Selector horizontal de los 18 hábitats */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white">Hábitats del Safari (18)</h2>
          <span className="text-xs text-slate-400">
            {economy.unlockedHabitatsCount}/18 desbloqueados
          </span>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1.5">
          {HABITATS.map((habitat) => {
            const hState = state.habitats[habitat.id];
            const isSelected = habitat.id === selectedHabitatId;
            const metrics = economy.byHabitat[habitat.id];

            return (
              <button
                key={habitat.id}
                type="button"
                onClick={() => setSelectedHabitatId(habitat.id)}
                className={`flex min-h-14 shrink-0 items-center gap-2.5 rounded-2xl border px-3 py-2 text-left transition ${
                  isSelected
                    ? 'border-emerald-400 bg-slate-800/95 shadow-sm'
                    : hState.unlocked
                      ? 'border-slate-800 bg-slate-900/80 hover:border-slate-700'
                      : 'border-slate-800/70 bg-slate-950/80 opacity-80 hover:opacity-100'
                }`}
              >
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-lg"
                  style={{ backgroundColor: `${habitat.accentColor}28` }}
                >
                  {habitat.icon}
                </span>
                <div className="min-w-24">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-bold text-white">
                      {habitat.type}
                    </span>
                    {hState.unlocked ? (
                      <span className="rounded bg-slate-800 px-1 py-0.5 text-[9px] font-semibold text-emerald-300">
                        Nv.{hState.level}
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-400" aria-label="Bloqueado">
                        🔒
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {hState.unlocked
                      ? `${hState.pokemonUids.length}/${hState.capacity} · Visitas ×${metrics.visitorRateMultiplier.toFixed(1)}`
                      : formatMoney(habitat.cost)}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Detalle del hábitat seleccionado */}
      {selectedState.unlocked ? (
        <div className="space-y-4">
          <HabitatScene
            habitat={selectedConfig}
            pokemonList={housedPokemon}
            onSelectPokemon={(mon) => {
              onInspectFamily(getPokemonGroupId(mon));
            }}
          />

          {/* Métricas del hábitat */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-3">
              <div className="text-[11px] text-slate-400">Afluencia visitas</div>
              <div className="mt-0.5 text-sm font-bold text-emerald-300">
                ×{selectedMetrics.visitorRateMultiplier.toFixed(2)}
              </div>
              <div className="mt-0.5 text-[10px] text-slate-500">
                Sin costes pasivos
              </div>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-3">
              <div className="text-[11px] text-slate-400">Ocupación</div>
              <div className="mt-0.5 text-sm font-bold text-white">
                {selectedState.pokemonUids.length} / {selectedState.capacity}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-3">
              <div className="text-[11px] text-slate-400">Variedad</div>
              <div className="mt-0.5 text-sm font-bold text-sky-300">
                {selectedMetrics.uniqueSpeciesCount} especies
              </div>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-3">
              <div className="text-[11px] text-slate-400">Especiales</div>
              <div className="mt-0.5 text-sm font-bold text-amber-300">
                ★ {selectedMetrics.shinyCount} · ♛ {selectedMetrics.legendaryCount}
              </div>
            </div>
          </div>

          {/* Mejora de área del hábitat */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-3.5">
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-white">
                  Mejora de Área · Nivel {selectedState.level}/{MAX_HABITAT_LEVEL}
                </span>
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                  +{currentIncomeBonusPct}% afluencia
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                {upgradeCost !== null
                  ? `Siguiente nivel: +${nextCapacityGain} capacidad (hasta ${nextLevelCapacity}) y +${nextIncomeBonusPct}% velocidad de visitas en este hábitat.`
                  : 'Este hábitat ha alcanzado su nivel máximo de desarrollo.'}
              </p>
            </div>

            {upgradeCost !== null ? (
              <button
                type="button"
                disabled={!canAffordUpgrade}
                onClick={() => store.upgradeHabitat(selectedHabitatId)}
                className="min-h-11 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
              >
                Mejorar ({formatMoney(upgradeCost)})
              </button>
            ) : (
              <span className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-300">
                Nivel Máximo
              </span>
            )}
          </div>

          {/* Consumibles del Huerto y Buffs activos en el hábitat */}
          <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900/75 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-white">
                Comida y Tónicos del Huerto
              </span>
              {selectedMetrics.buffMultiplier > 1 && (
                <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-200">
                  Bonus activo ×{selectedMetrics.buffMultiplier.toFixed(2)}
                </span>
              )}
            </div>

            {habitatBuffs.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {habitatBuffs.map((buff) => (
                  <span
                    key={buff.id}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-200"
                  >
                    <span>{buff.kind === 'global_income_satisfaction' ? '🍱' : '🧁'}</span>
                    <span>
                      {buff.kind === 'global_income_satisfaction'
                        ? `Festín +${Math.round((buff.incomeMultiplier - 1) * 100)}%`
                        : `Pokécubo +${Math.round((buff.incomeMultiplier - 1) * 100)}%`}
                    </span>
                    <span className="font-mono text-amber-300">
                      {formatDuration(buff.remainingSeconds)}
                    </span>
                  </span>
                ))}
              </div>
            )}

            <div className="grid gap-2 sm:grid-cols-3">
              <button
                type="button"
                disabled={pokeblockStock <= 0}
                onClick={() => store.applyHabitatFood(selectedHabitatId)}
                className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:border-slate-800 disabled:bg-slate-950/60 disabled:text-slate-500"
              >
                <span>🧁 Pokécubo (+35%)</span>
                <span className="rounded bg-slate-950/80 px-1.5 py-0.5 text-[10px] font-bold">
                  ×{pokeblockStock}
                </span>
              </button>

              <button
                type="button"
                disabled={candyStock <= 0 || housedPokemon.length === 0}
                onClick={() => store.applySafariCandyOnHabitat(selectedHabitatId)}
                className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-teal-500/30 bg-teal-500/10 px-3 text-xs font-semibold text-teal-200 transition hover:bg-teal-500/20 disabled:cursor-not-allowed disabled:border-slate-800 disabled:bg-slate-950/60 disabled:text-slate-500"
              >
                <span>🍬 Caramelo (+2 Nv.)</span>
                <span className="rounded bg-slate-950/80 px-1.5 py-0.5 text-[10px] font-bold">
                  ×{candyStock}
                </span>
              </button>

              <button
                type="button"
                disabled={feastStock <= 0}
                onClick={store.applyGlobalFeast}
                className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:border-slate-800 disabled:bg-slate-950/60 disabled:text-slate-500"
              >
                <span>🍱 Festín Global</span>
                <span className="rounded bg-slate-950/80 px-1.5 py-0.5 text-[10px] font-bold">
                  ×{feastStock}
                </span>
              </button>
            </div>
          </div>

          {/* Gestión rápida de ocupantes y compatibles */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">
                  Alojados en {selectedConfig.name}
                </h3>
                <TypeBadge type={selectedConfig.type} />
              </div>

              {housedPokemon.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No hay Pokémon en este hábitat todavía.
                </p>
              ) : (
                <div className="space-y-2">
                  {housedPokemon.map((mon) => {
                    const sp = getSpeciesById(mon.speciesId);
                    if (!sp) return null;
                    return (
                      <div
                        key={mon.uid}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-2"
                      >
                        <button
                          type="button"
                          onClick={() => onInspectFamily(getPokemonGroupId(mon))}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          <PokemonSprite
                            slug={sp.slug}
                            name={sp.name}
                            isShiny={mon.isShiny}
                            size={44}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                              <span className="truncate">{sp.name}</span>
                              {mon.gender && (
                                <span
                                  className={
                                    mon.gender === 'M' ? 'text-sky-300' : 'text-pink-300'
                                  }
                                >
                                  {mon.gender === 'M' ? '♂' : '♀'}
                                </span>
                              )}
                              {mon.isShiny && <span className="text-amber-300">★</span>}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              Nv.{mon.level} · IVs {calculateIvPercent(mon.ivs)}% · Captura{' '}
                              <span className="font-semibold text-amber-300">
                                {formatMoney(calculateVisitorCaptureReward(mon).money)}
                              </span>
                            </div>
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => store.moveToEvaluation(mon.uid)}
                            className="min-h-11 rounded-xl bg-slate-800 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                          >
                            Retirar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">
                  Disponibles compatibles ({compatibleAvailable.length})
                </h3>
                <span className="text-[11px] text-slate-400">Soporta doble tipo</span>
              </div>

              {compatibleAvailable.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No tienes otros Pokémon libres compatibles con tipo {selectedConfig.type} (los reproductores en Zona de Cría están protegidos).
                </p>
              ) : (
                <div className="space-y-2">
                  {compatibleAvailable.map((mon) => {
                    const sp = getSpeciesById(mon.speciesId);
                    if (!sp) return null;
                    const isFull = selectedState.pokemonUids.length >= selectedState.capacity;

                    return (
                      <div
                        key={mon.uid}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-2"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <PokemonSprite
                            slug={sp.slug}
                            name={sp.name}
                            isShiny={mon.isShiny}
                            size={44}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                              <span className="truncate">{sp.name}</span>
                              {mon.gender && (
                                <span
                                  className={
                                    mon.gender === 'M' ? 'text-sky-300' : 'text-pink-300'
                                  }
                                >
                                  {mon.gender === 'M' ? '♂' : '♀'}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1 text-[11px] text-slate-400">
                              <span>Nv.{mon.level}</span>
                              <span>·</span>
                              <span>IVs {calculateIvPercent(mon.ivs)}%</span>
                              <span>·</span>
                              <span>
                                {mon.location === 'habitat' && mon.habitatId
                                  ? `En ${HABITAT_MAP[mon.habitatId].type}`
                                  : mon.location === 'evaluation'
                                    ? 'Evaluación'
                                    : 'PC'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isFull}
                          onClick={() => store.assignToHabitat(mon.uid, selectedHabitatId)}
                          className={`min-h-11 shrink-0 rounded-xl px-3 text-xs font-semibold transition ${
                            isFull
                              ? 'cursor-not-allowed bg-slate-800 text-slate-500'
                              : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                          }`}
                        >
                          {isFull ? 'Lleno' : 'Alojar'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          {/* Registro de capturas recientes de visitantes */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">
                🎯 Capturas de visitantes recientes
              </h3>
              <span className="text-[11px] text-slate-400">
                Los Pokémon en hábitat son capturables (PC y Cría están protegidos)
              </span>
            </div>
            {recentVisitorCaptures.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400">
                Cuando los visitantes capturen ejemplares de tus hábitats, verás aquí cuánto
                pagaron según rareza, genética, nivel y shiny.
                {housedPokemon.length > 0 && (
                  <>
                    {' '}
                    Valor estimado de captura actual aquí:{' '}
                    <span className="font-semibold text-amber-300">
                      {formatMoney(
                        calculateVisitorCaptureReward(housedPokemon[0]).money,
                      )}
                    </span>
                    .
                  </>
                )}
              </p>
            ) : (
              <ul className="mt-2.5 space-y-1.5">
                {recentVisitorCaptures.slice(0, 6).map((cap) => (
                  <li
                    key={cap.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/70 px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-white">
                      {cap.speciesName} Nv.{cap.level}{' '}
                      {cap.isShiny && <span className="text-amber-300">★ Shiny</span>}
                    </span>
                    <span className="font-mono font-bold text-emerald-300">
                      +{formatMoney(cap.moneyEarned)}
                      {cap.specialPointsEarned > 0 && (
                        <span className="ml-1.5 text-fuchsia-300">
                          +{cap.specialPointsEarned} PE
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : (
        /* Tarjeta de desbloqueo de hábitat bloqueado */
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span
                className="flex h-14 w-14 items-center justify-center rounded-2xl text-3xl"
                style={{ backgroundColor: `${selectedConfig.accentColor}26` }}
              >
                {selectedConfig.icon}
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-white">{selectedConfig.name}</h3>
                  <TypeBadge type={selectedConfig.type} />
                </div>
                <p className="mt-1 text-xs text-slate-300">{selectedConfig.description}</p>
                {selectedConfig.hm && (
                  <p className="mt-2 inline-block rounded-lg bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-200">
                    Desbloquea {selectedConfig.hm}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              disabled={!canAffordUnlock}
              onClick={() => store.unlockHabitat(selectedHabitatId)}
              className={`min-h-12 rounded-xl px-5 text-sm font-bold transition ${
                canAffordUnlock
                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  : 'cursor-not-allowed bg-slate-800 text-slate-500'
              }`}
            >
              Desbloquear ({formatMoney(selectedConfig.cost)})
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
