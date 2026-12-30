import { useMemo, useState } from 'react';
import { getAbilityDescription } from '../data/abilities';
import {
  formatNatureWithEffect,
  NATURE_MODIFIERS,
  type NatureStatCode,
} from '../data/natures';
import { getSpeciesById } from '../data/speciesCatalog';
import {
  calculateGeneticScore,
  calculatePokemonBattleStats,
  getBattleTeamPokemon,
  getPokemonEvs,
  isPerfectPokemon,
  MAX_BATTLE_TEAM_SIZE,
  MAX_IV_TOTAL,
} from '../engine';
import type { GameStore } from '../store/gameStore';
import type { Ivs, PokemonInstance, SaveState } from '../types';
import { formatSpeciesNumber } from '../utils/formatters';
import { PokemonSprite } from '../components/PokemonSprite';
import {
  BattleSwordsIcon,
  BattleTeamIcon,
  FavoriteHeartIcon,
  TrainingDumbbellIcon,
} from '../components/PixelIcons';
import { TypeBadge } from '../components/TypeBadge';
import { TypeIcon } from '../components/TypeIcon';

interface TeamViewProps {
  state: SaveState;
  store: GameStore;
}

type TeamSubTab = 'party' | 'training';

const STAT_ROWS: ReadonlyArray<{
  key: keyof Ivs;
  label: string;
  natureCode: NatureStatCode | null;
  barColor: string;
}> = [
  { key: 'hp', label: 'PS', natureCode: null, barColor: 'bg-emerald-400' },
  { key: 'atk', label: 'Atq', natureCode: 'Atq', barColor: 'bg-rose-400' },
  { key: 'def', label: 'Def', natureCode: 'Def', barColor: 'bg-amber-400' },
  { key: 'spa', label: 'AtE', natureCode: 'AtE', barColor: 'bg-sky-400' },
  { key: 'spd', label: 'DfE', natureCode: 'DfE', barColor: 'bg-teal-400' },
  { key: 'spe', label: 'Vel', natureCode: 'Vel', barColor: 'bg-fuchsia-400' },
];

function getLocationLabel(mon: PokemonInstance): string {
  if (mon.location === 'breeding') return 'En Cría (Pareja)';
  if (mon.location === 'evaluation') return 'En Cría (Rancho)';
  return 'En PC';
}

export function TeamView({ state, store }: TeamViewProps) {
  const [subTab, setSubTab] = useState<TeamSubTab>('party');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedDetailUid, setSelectedDetailUid] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const teamMembers = useMemo(() => getBattleTeamPokemon(state), [state]);
  const teamUidSet = useMemo(() => new Set(teamMembers.map((m) => m.uid)), [teamMembers]);

  const candidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.pokemon
      .filter((mon) => {
        if (mon.location === 'habitat') return false;
        if (teamUidSet.has(mon.uid)) return false;
        if (favoritesOnly && !mon.isFavorite) return false;
        if (!q) return true;
        const sp = getSpeciesById(mon.speciesId);
        if (!sp) return false;
        return sp.name.toLowerCase().includes(q) || String(sp.id).includes(q);
      })
      .sort((a, b) => {
        const favDiff = Number(Boolean(b.isFavorite)) - Number(Boolean(a.isFavorite));
        if (favDiff !== 0) return favDiff;
        if (b.level !== a.level) return b.level - a.level;
        const scDiff = calculateGeneticScore(b) - calculateGeneticScore(a);
        if (scDiff !== 0) return scDiff;
        return a.speciesId - b.speciesId;
      });
  }, [favoritesOnly, search, state.pokemon, teamUidSet]);

  const totalFavorites = useMemo(
    () => state.pokemon.filter((p) => p.location !== 'habitat' && p.isFavorite).length,
    [state.pokemon],
  );

  const selectedDetailIndex = selectedDetailUid
    ? teamMembers.findIndex((m) => m.uid === selectedDetailUid)
    : -1;
  const selectedDetailMon = selectedDetailUid
    ? state.pokemon.find((p) => p.uid === selectedDetailUid) ?? null
    : null;
  const isSelectedInTeam = selectedDetailIndex >= 0;
  const selectedDetailSpecies = selectedDetailMon
    ? getSpeciesById(selectedDetailMon.speciesId)
    : undefined;
  const selectedDetailStats = selectedDetailMon
    ? calculatePokemonBattleStats(selectedDetailMon)
    : null;

  const emptySlots = Math.max(0, MAX_BATTLE_TEAM_SIZE - teamMembers.length);

  return (
    <section className="space-y-4">
      <div
        role="tablist"
        aria-label="Secciones de Equipo"
        className="hgss-tab-strip w-full sm:w-auto"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'party'}
          onClick={() => setSubTab('party')}
          className={`hgss-tab flex min-h-11 flex-1 items-center justify-center gap-2 px-4 text-xs font-bold sm:flex-none ${
            subTab === 'party'
              ? 'hgss-tab-active'
              : 'text-slate-400 hover:bg-slate-900/60 hover:text-slate-200'
          }`}
        >
          <BattleTeamIcon size={16} />
          <span>Equipo de Combate</span>
          <span className="font-mono text-[11px] font-bold text-amber-300">
            {teamMembers.length}/{MAX_BATTLE_TEAM_SIZE}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'training'}
          onClick={() => setSubTab('training')}
          className={`hgss-tab flex min-h-11 flex-1 items-center justify-center gap-2 px-4 text-xs font-bold sm:flex-none ${
            subTab === 'training'
              ? 'hgss-tab-active'
              : 'text-slate-400 hover:bg-slate-900/60 hover:text-slate-200'
          }`}
        >
          <TrainingDumbbellIcon size={16} />
          <span>Entrenamiento</span>
        </button>
      </div>

      {subTab === 'party' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <p className="text-xs text-slate-400">
              Pulsa cualquier Pokémon para ver sus{' '}
              <strong className="text-slate-200">estadísticas reales, IVs, EVs y ataques</strong>.
            </p>
            <button
              type="button"
              disabled={teamMembers.length >= MAX_BATTLE_TEAM_SIZE}
              onClick={() => setPickerOpen(true)}
              className="hgss-btn hgss-btn-safari min-h-10 px-3.5 text-xs font-extrabold disabled:opacity-45"
            >
              + Añadir ({teamMembers.length}/{MAX_BATTLE_TEAM_SIZE})
            </button>
          </div>

          {/* 6 plazas en 3 filas de 2 columnas (estilo pantalla Equipo Pokémon HGSS) */}
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            {teamMembers.map((mon, idx) => {
              const sp = getSpeciesById(mon.speciesId);
              if (!sp) return null;
              const stats = calculatePokemonBattleStats(mon);
              const isPerfect = isPerfectPokemon(mon);
              return (
                <article
                  key={mon.uid}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedDetailUid(mon.uid)}
                  onKeyDown={(e) => {
                    if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      setSelectedDetailUid(mon.uid);
                    }
                  }}
                  aria-label={`Ver detalle de ${sp.name}, posición ${idx + 1}`}
                  className="hgss-plate flex cursor-pointer flex-col justify-between gap-2 p-2.5 text-left transition hover:border-emerald-400/70 sm:p-3"
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
                      <div className="relative shrink-0">
                        <PokemonSprite
                          slug={sp.slug}
                          name={sp.name}
                          isShiny={mon.isShiny}
                          size={40}
                        />
                        <span className="absolute -top-1 -left-1 flex h-4 w-4 items-center justify-center rounded-xs border border-amber-400/70 bg-[#141c2b] font-mono text-[9px] font-extrabold text-amber-300">
                          {idx + 1}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-xs font-bold text-white sm:text-sm">
                          <span className="truncate">{sp.name}</span>
                          {mon.gender && (
                            <span
                              className={`shrink-0 ${
                                mon.gender === 'M' ? 'text-sky-300' : 'text-pink-300'
                              }`}
                            >
                              {mon.gender === 'M' ? '♂' : '♀'}
                            </span>
                          )}
                          {mon.isFavorite && (
                            <span className="shrink-0" title="Favorito">
                              <FavoriteHeartIcon size={11} filled />
                            </span>
                          )}
                          {isPerfect && (
                            <span className="shrink-0 text-[11px]" title="Perfecto (6×31 IVs)">
                              ⭐
                            </span>
                          )}
                          {mon.isShiny && (
                            <span className="shrink-0 text-[11px] text-amber-300" title="Shiny">
                              ✨
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[10px] sm:text-[11px]">
                          <span className="font-mono font-bold text-emerald-300">
                            Nv.{mon.level}
                          </span>
                          <div className="flex items-center gap-0.5">
                            {sp.types.map((t) => (
                              <TypeIcon key={t} type={t} size={12} />
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Barra de PS con valor real calculado */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-bold text-emerald-300">PS</span>
                      <span className="font-mono font-semibold text-slate-300">
                        {stats ? `${stats.hp}/${stats.hp}` : '—'}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-xs border border-[#0c121d] bg-slate-950">
                      <div className="h-full w-full bg-emerald-400" />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-1 border-t border-slate-800/80 pt-1.5">
                    <span className="truncate font-mono text-[10px] font-semibold text-amber-300">
                      {stats ? `Tot ${stats.total}` : ''}
                    </span>
                    <div
                      className="flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => store.moveBattleTeamMember(mon.uid, -1)}
                        aria-label={`Subir a ${sp.name} de posición`}
                        className="hgss-btn hgss-btn-steel flex h-7 w-7 items-center justify-center text-[11px] font-extrabold disabled:opacity-35"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={idx === teamMembers.length - 1}
                        onClick={() => store.moveBattleTeamMember(mon.uid, 1)}
                        aria-label={`Bajar a ${sp.name} de posición`}
                        className="hgss-btn hgss-btn-steel flex h-7 w-7 items-center justify-center text-[11px] font-extrabold disabled:opacity-35"
                      >
                        ↓
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}

            {Array.from({ length: emptySlots }, (_, i) => {
              const slotNum = teamMembers.length + i + 1;
              return (
                <button
                  key={`empty-${slotNum}`}
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="flex min-h-[126px] flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-slate-700/90 bg-slate-900/40 p-3 text-center transition hover:border-emerald-400/60 hover:bg-slate-900/70 sm:min-h-[138px]"
                >
                  <span className="font-mono text-[11px] font-bold text-slate-500">
                    Plaza #{slotNum}
                  </span>
                  <span className="text-xs font-bold text-emerald-300">+ Añadir Pokémon</span>
                  <span className="text-[10px] text-slate-500">PC o Zona de Cría</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="hgss-window space-y-3 p-5">
          <div className="flex items-center gap-2.5">
            <TrainingDumbbellIcon size={22} />
            <div>
              <h2 className="hgss-pixel-shadow text-sm font-extrabold text-white">
                Zona de Entrenamiento
              </h2>
              <p className="text-xs text-slate-400">Disponible en el Paso 80</p>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-slate-300">
            Aquí podrás alojar a tus Pokémon protegidos en plazas ampliables con{' '}
            <strong className="text-amber-300">₽</strong> para subir de nivel a ritmo{' '}
            <strong className="text-emerald-300">1× XP</strong> (frente al{' '}
            <strong className="text-slate-200">0,1×</strong> de Cría y Hábitats), entrenar{' '}
            <strong className="text-sky-300">EVs</strong> (hasta 252 por stat / 510 total) y
            configurar sus <strong className="text-fuchsia-300">4 movimientos</strong> de combate.
          </p>
        </div>
      )}

      {/* Modal de detalle del Pokémon del Equipo (Stats totales, IVs, EVs y Ataques) */}
      {selectedDetailMon && selectedDetailSpecies && selectedDetailStats && (() => {
        const mon = selectedDetailMon;
        const sp = selectedDetailSpecies;
        const stats = selectedDetailStats;
        const evs = getPokemonEvs(mon);
        const natureMod = NATURE_MODIFIERS[mon.nature];
        const ivTotal =
          mon.ivs.hp + mon.ivs.atk + mon.ivs.def + mon.ivs.spa + mon.ivs.spd + mon.ivs.spe;
        const evTotal = evs.hp + evs.atk + evs.def + evs.spa + evs.spd + evs.spe;
        const maxStatInBar = Math.max(
          100,
          stats.hp,
          stats.atk,
          stats.def,
          stats.spa,
          stats.spd,
          stats.spe,
        );
        const moves = mon.moves ?? [];
        const abilityDesc = getAbilityDescription(mon.ability);

        return (
          <div
            className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            data-focus-scope="modal"
            aria-label={`Detalle de combate de ${sp.name}`}
            onClick={() => setSelectedDetailUid(null)}
          >
            <div
              className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-slate-700 bg-slate-900 shadow-2xl sm:rounded-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Cabecera del detalle */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/85 px-4 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <PokemonSprite
                    slug={sp.slug}
                    name={sp.name}
                    isShiny={mon.isShiny}
                    size={48}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] text-slate-500">
                        {formatSpeciesNumber(sp.id)}
                      </span>
                      <h3 className="truncate text-base font-extrabold text-white">
                        {sp.name}
                      </h3>
                      {mon.gender && (
                        <span
                          className={mon.gender === 'M' ? 'text-sky-300' : 'text-pink-300'}
                        >
                          {mon.gender === 'M' ? '♂' : '♀'}
                        </span>
                      )}
                      {isPerfectPokemon(mon) && (
                        <span title="Perfecto (6×31 IVs)">⭐</span>
                      )}
                      {mon.isShiny && (
                        <span className="text-amber-300" title="Shiny">
                          ✨
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-emerald-300">
                        Nv.{mon.level}
                      </span>
                      {sp.types.map((t) => (
                        <TypeBadge key={t} type={t} />
                      ))}
                      <span className="text-[11px] text-slate-400">
                        · {getLocationLabel(mon)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => store.togglePokemonFavorite(mon.uid)}
                    aria-label={mon.isFavorite ? 'Quitar de Favoritos' : 'Marcar como Favorito'}
                    title={mon.isFavorite ? 'Quitar de Favoritos' : 'Marcar como Favorito'}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 transition hover:border-rose-400/60"
                  >
                    <FavoriteHeartIcon size={16} filled={Boolean(mon.isFavorite)} />
                  </button>
                  <button
                    type="button"
                    data-modal-close
                    onClick={() => setSelectedDetailUid(null)}
                    aria-label="Cerrar detalle de Pokémon"
                    className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {/* Cuerpo scrollable */}
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
                {/* Naturaleza y Habilidad */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-2.5">
                    <div className="text-[10px] font-bold tracking-wide text-slate-400 uppercase">
                      Naturaleza
                    </div>
                    <div className="mt-0.5 text-xs font-bold text-white">
                      {formatNatureWithEffect(mon.nature)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-2.5">
                    <div className="text-[10px] font-bold tracking-wide text-slate-400 uppercase">
                      Habilidad
                    </div>
                    <div className="mt-0.5 text-xs font-bold text-white">{mon.ability}</div>
                    {abilityDesc && (
                      <p className="mt-0.5 text-[10px] leading-snug text-slate-400">
                        {abilityDesc}
                      </p>
                    )}
                  </div>
                </div>

                {/* Tabla de Estadísticas Calculadas (Base · IV · EV · Total) */}
                <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/75 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                    <h4 className="text-xs font-extrabold tracking-wide text-slate-200 uppercase">
                      Estadísticas de combate
                    </h4>
                    <span className="font-mono text-xs font-extrabold text-amber-300">
                      Total: {stats.total} pts
                    </span>
                  </div>

                  <div className="grid grid-cols-[44px_34px_34px_38px_1fr_44px] items-center gap-1.5 text-[10px] font-bold text-slate-500 uppercase">
                    <span>Stat</span>
                    <span className="text-right">Base</span>
                    <span className="text-right">IV</span>
                    <span className="text-right">EV</span>
                    <span className="pl-1">Escala</span>
                    <span className="text-right">Total</span>
                  </div>

                  <div className="space-y-1.5">
                    {STAT_ROWS.map((row) => {
                      const baseVal = sp.stats[row.key];
                      const ivVal = mon.ivs[row.key];
                      const evVal = evs[row.key];
                      const totalVal = stats[row.key];
                      const isUp =
                        row.natureCode !== null && natureMod?.up === row.natureCode;
                      const isDown =
                        row.natureCode !== null && natureMod?.down === row.natureCode;
                      const pct = Math.min(100, Math.round((totalVal / maxStatInBar) * 100));

                      return (
                        <div
                          key={row.key}
                          className="grid grid-cols-[44px_34px_34px_38px_1fr_44px] items-center gap-1.5 text-xs"
                        >
                          <span
                            className={`font-bold ${
                              isUp
                                ? 'text-rose-300'
                                : isDown
                                  ? 'text-sky-300'
                                  : 'text-slate-200'
                            }`}
                          >
                            {row.label}
                            {isUp ? '▲' : isDown ? '▼' : ''}
                          </span>
                          <span className="text-right font-mono text-[11px] text-slate-400">
                            {baseVal}
                          </span>
                          <span
                            className={`text-right font-mono text-[11px] ${
                              ivVal === 31
                                ? 'font-bold text-amber-300'
                                : ivVal >= 25
                                  ? 'text-emerald-300'
                                  : 'text-slate-300'
                            }`}
                          >
                            {ivVal}
                          </span>
                          <span
                            className={`text-right font-mono text-[11px] ${
                              evVal > 0 ? 'font-bold text-sky-300' : 'text-slate-500'
                            }`}
                          >
                            {evVal}
                          </span>
                          <div className="h-2 overflow-hidden rounded-xs border border-[#0c121d] bg-slate-900">
                            <div
                              className={`h-full ${row.barColor}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span
                            className={`text-right font-mono text-xs font-extrabold ${
                              isUp
                                ? 'text-rose-200'
                                : isDown
                                  ? 'text-sky-200'
                                  : 'text-white'
                            }`}
                          >
                            {totalVal}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2 font-mono text-[11px] text-slate-400">
                    <span>
                      Base: <strong className="text-slate-200">{sp.stats.total}</strong>
                    </span>
                    <span>
                      IVs: <strong className="text-amber-300">{ivTotal}/{MAX_IV_TOTAL}</strong>
                    </span>
                    <span>
                      EVs: <strong className="text-sky-300">{evTotal}/510</strong>
                    </span>
                  </div>
                </div>

                {/* Movimientos (4 ranuras preparadas para Pasos 79-80) */}
                <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/75 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="inline-flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-slate-200 uppercase">
                      <BattleSwordsIcon size={14} />
                      <span>Movimientos (4)</span>
                    </h4>
                    <span className="text-[10px] text-slate-500">
                      {moves.length > 0 ? `${moves.length}/4` : 'Entrenamiento · Pasos 79–80'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {Array.from({ length: 4 }, (_, idx) => {
                      const moveName = moves[idx];
                      return (
                        <div
                          key={`move-${idx}`}
                          className={`rounded-lg border px-2.5 py-2 text-xs ${
                            moveName
                              ? 'border-slate-700 bg-slate-900 font-bold text-white'
                              : 'border-dashed border-slate-800 bg-slate-950/60 text-slate-500'
                          }`}
                        >
                          {moveName ?? `Ranura ${idx + 1} · Vacía`}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Pie de acciones del modal */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-800 bg-slate-950/85 px-4 py-3">
                {isSelectedInTeam ? (
                  <>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={selectedDetailIndex <= 0}
                        onClick={() => store.moveBattleTeamMember(mon.uid, -1)}
                        className="hgss-btn hgss-btn-steel min-h-9 px-3 text-xs font-bold disabled:opacity-35"
                      >
                        ↑ Subir
                      </button>
                      <button
                        type="button"
                        disabled={selectedDetailIndex >= teamMembers.length - 1}
                        onClick={() => store.moveBattleTeamMember(mon.uid, 1)}
                        className="hgss-btn hgss-btn-steel min-h-9 px-3 text-xs font-bold disabled:opacity-35"
                      >
                        ↓ Bajar
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        store.removePokemonFromBattleTeam(mon.uid);
                        setSelectedDetailUid(null);
                      }}
                      className="hgss-btn hgss-btn-steel min-h-9 px-3.5 text-xs font-bold text-rose-200 hover:text-rose-100"
                    >
                      Quitar del equipo
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setSelectedDetailUid(null)}
                      className="hgss-btn hgss-btn-steel min-h-9 px-3 text-xs font-bold"
                    >
                      ← Volver
                    </button>
                    <button
                      type="button"
                      disabled={teamMembers.length >= MAX_BATTLE_TEAM_SIZE}
                      onClick={() => {
                        const ok = store.addPokemonToBattleTeam(mon.uid);
                        if (ok) {
                          setSelectedDetailUid(null);
                          if (teamMembers.length + 1 >= MAX_BATTLE_TEAM_SIZE) {
                            setPickerOpen(false);
                          }
                        }
                      }}
                      className="hgss-btn hgss-btn-safari min-h-10 px-4 text-xs font-extrabold disabled:opacity-45"
                    >
                      + Añadir al Equipo ({teamMembers.length}/{MAX_BATTLE_TEAM_SIZE})
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal selector para añadir Pokémon al Equipo */}
      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          data-focus-scope="modal"
          aria-label="Seleccionar Pokémon para el Equipo de Combate"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-700 bg-slate-900 shadow-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/80 px-4 py-3">
              <div className="flex items-center gap-2">
                <BattleTeamIcon size={18} />
                <h3 className="text-sm font-bold text-white">
                  Añadir al Equipo ({teamMembers.length}/{MAX_BATTLE_TEAM_SIZE})
                </h3>
              </div>
              <button
                type="button"
                data-modal-close
                onClick={() => setPickerOpen(false)}
                aria-label="Cerrar selector de equipo"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700"
              >
                ✕
              </button>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-slate-800 px-4 py-2.5">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar especie o ID..."
                className="min-h-10 min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setFavoritesOnly((prev) => !prev)}
                className={`flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition ${
                  favoritesOnly
                    ? 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/60'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <FavoriteHeartIcon size={14} filled={favoritesOnly} />
                <span>Favoritos ({totalFavorites})</span>
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
              {candidates.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
                  No hay Pokémon protegidos disponibles con este filtro.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                  {candidates.map((mon) => {
                    const sp = getSpeciesById(mon.speciesId);
                    if (!sp) return null;
                    const stats = calculatePokemonBattleStats(mon);
                    const isPerfect = isPerfectPokemon(mon);
                    return (
                      <article
                        key={mon.uid}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedDetailUid(mon.uid)}
                        onKeyDown={(e) => {
                          if (
                            e.target === e.currentTarget &&
                            (e.key === 'Enter' || e.key === ' ')
                          ) {
                            e.preventDefault();
                            setSelectedDetailUid(mon.uid);
                          }
                        }}
                        aria-label={`Inspeccionar ${sp.name} antes de añadir al equipo`}
                        className="hgss-plate flex cursor-pointer flex-col justify-between gap-2 p-2.5 text-left transition hover:border-emerald-400/70"
                      >
                        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                          <PokemonSprite
                            slug={sp.slug}
                            name={sp.name}
                            isShiny={mon.isShiny}
                            size={40}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 text-xs font-bold text-white sm:text-sm">
                              <span className="truncate">{sp.name}</span>
                              {mon.gender && (
                                <span
                                  className={`shrink-0 ${
                                    mon.gender === 'M' ? 'text-sky-300' : 'text-pink-300'
                                  }`}
                                >
                                  {mon.gender === 'M' ? '♂' : '♀'}
                                </span>
                              )}
                              {mon.isFavorite && (
                                <span className="shrink-0" title="Favorito">
                                  <FavoriteHeartIcon size={11} filled />
                                </span>
                              )}
                              {isPerfect && (
                                <span className="shrink-0 text-[11px]" title="Perfecto (6×31 IVs)">
                                  ⭐
                                </span>
                              )}
                              {mon.isShiny && (
                                <span className="shrink-0 text-[11px] text-amber-300" title="Shiny">
                                  ✨
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[10px] sm:text-[11px]">
                              <span className="font-mono font-bold text-emerald-300">
                                Nv.{mon.level}
                              </span>
                              <div className="flex items-center gap-0.5">
                                {sp.types.map((t) => (
                                  <TypeIcon key={t} type={t} size={12} />
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Barra de PS con valor real calculado */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="font-bold text-emerald-300">PS</span>
                            <span className="font-mono font-semibold text-slate-300">
                              {stats ? `${stats.hp}/${stats.hp}` : '—'}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-xs border border-[#0c121d] bg-slate-950">
                            <div className="h-full w-full bg-emerald-400" />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-1 border-t border-slate-800/80 pt-1.5 text-[10px]">
                          <span className="font-mono font-semibold text-amber-300">
                            {stats ? `Tot ${stats.total}` : ''}
                          </span>
                          <span className="truncate text-slate-400">{getLocationLabel(mon)}</span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
