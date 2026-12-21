import { useMemo, useState, type CSSProperties } from 'react';
import { getSpeciesById } from '../data/speciesCatalog';
import type { HabitatConfig, PokemonInstance } from '../types';
import { HabitatBackdrop } from './HabitatBackdrop';
import { PokemonSprite } from './PokemonSprite';

const MAX_VISIBLE_MEADOW_SPECIES = 16;

interface HabitatSceneProps {
  habitat: HabitatConfig;
  pokemonList: PokemonInstance[];
  onSelectPokemon: (pokemon: PokemonInstance) => void;
}

function hashKey(key: string): number {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function HabitatScene({
  habitat,
  pokemonList,
  onSelectPokemon,
}: HabitatSceneProps) {
  const [pageOffset, setPageOffset] = useState(0);

  /**
   * Un único sprite representativo por especie alojada en el hábitat.
   * Prioriza Shiny > mayor nivel para mostrar el ejemplar más vistoso de cada especie.
   */
  const uniqueSpeciesReps = useMemo(() => {
    const bySpecies = new Map<number, PokemonInstance>();
    for (const mon of pokemonList) {
      const prev = bySpecies.get(mon.speciesId);
      if (!prev) {
        bySpecies.set(mon.speciesId, mon);
        continue;
      }
      const monScore = (mon.isShiny ? 10_000 : 0) + mon.level;
      const prevScore = (prev.isShiny ? 10_000 : 0) + prev.level;
      if (monScore > prevScore) {
        bySpecies.set(mon.speciesId, mon);
      }
    }
    return Array.from(bySpecies.values());
  }, [pokemonList]);

  const totalUnique = uniqueSpeciesReps.length;
  const totalPages = Math.max(1, Math.ceil(totalUnique / MAX_VISIBLE_MEADOW_SPECIES));
  const safePage = pageOffset % totalPages;

  const visibleReps = useMemo(() => {
    if (totalUnique <= MAX_VISIBLE_MEADOW_SPECIES) {
      return uniqueSpeciesReps;
    }
    const start = safePage * MAX_VISIBLE_MEADOW_SPECIES;
    return uniqueSpeciesReps.slice(start, start + MAX_VISIBLE_MEADOW_SPECIES);
  }, [uniqueSpeciesReps, totalUnique, safePage]);

  return (
    <div className="relative h-64 w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-inner sm:h-72">
      {/* Escenario ilustrado específico del bioma */}
      <HabitatBackdrop habitatId={habitat.id} />

      {/* Etiqueta del bioma arriba a la izquierda */}
      <div className="pointer-events-none absolute top-3 left-3 z-10 flex items-center gap-2 rounded-xl bg-slate-950/65 px-2.5 py-1 text-xs font-semibold text-slate-100 backdrop-blur-sm">
        <span aria-hidden="true">{habitat.icon}</span>
        <span>{habitat.name}</span>
      </div>

      {/* Control discreto de rotación si hay más especies que el tope visual */}
      {totalUnique > MAX_VISIBLE_MEADOW_SPECIES && (
        <button
          type="button"
          onClick={() => setPageOffset((p) => (p + 1) % totalPages)}
          className="absolute top-3 right-3 z-10 flex min-h-9 items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/75 px-2.5 py-1 text-[11px] font-semibold text-slate-100 backdrop-blur-sm transition hover:bg-slate-900"
          title="Rotar las especies visibles en el prado"
        >
          <span>
            {visibleReps.length}/{totalUnique} especies
          </span>
          <span aria-hidden="true">↻</span>
        </button>
      )}

      {visibleReps.length === 0 ? (
        <div className="relative z-10 flex h-full flex-col items-center justify-center px-6 text-center">
          <div className="rounded-2xl bg-slate-950/65 px-5 py-4 backdrop-blur-sm">
            <span className="text-3xl opacity-85" aria-hidden="true">
              {habitat.icon}
            </span>
            <p className="mt-1.5 text-sm font-semibold text-slate-100">
              Hábitat sin Pokémon exhibidos
            </p>
            <p className="mt-1 max-w-xs text-xs text-slate-300">
              Añade especies compatibles de tipo {habitat.type} desde el panel inferior o la Zona de Cría.
            </p>
          </div>
        </div>
      ) : (
        <div className="relative z-10 h-full w-full">
          {visibleReps.map((pokemon, index) => {
            const species = getSpeciesById(pokemon.speciesId);
            if (!species) return null;

            const h = hashKey(`${habitat.id}-${species.id}`);
            const cols = visibleReps.length > 12 ? 5 : visibleReps.length > 6 ? 4 : 3;
            const rows = Math.max(1, Math.ceil(visibleReps.length / cols));
            const col = index % cols;
            const row = Math.floor(index / cols);

            const jitterX = (h % 7) - 3;
            const jitterY = ((h >> 4) % 7) - 3;

            const xSpan = 74;
            const yStart = rows === 1 ? 58 : 44;
            const ySpan = rows === 1 ? 0 : 40;
            const leftPct = Math.max(
              10,
              Math.min(90, 13 + (col / (cols - 1)) * xSpan + jitterX),
            );
            const topPct =
              rows === 1
                ? yStart + jitterY
                : Math.max(
                    38,
                    Math.min(86, yStart + (row / (rows - 1)) * ySpan + jitterY),
                  );

            const durationSec = 5.5 + (h % 45) / 10;
            const delaySec = -((h >> 8) % 60) / 10;
            const roamClass = h % 2 === 0 ? 'safari-roam-a' : 'safari-roam-b';

            const styleVars = {
              left: `${leftPct}%`,
              top: `${topPct}%`,
              '--roam-duration': `${durationSec}s`,
              '--roam-delay': `${delaySec}s`,
              '--bob-duration': `${1.8 + (h % 10) / 10}s`,
            } as CSSProperties;

            return (
              <button
                key={species.id}
                type="button"
                onClick={() => onSelectPokemon(pokemon)}
                style={styleVars}
                aria-label={`Ver ${species.name} en la Zona de Cría`}
                title={`Ver ejemplares de ${species.name}`}
                className={`group absolute -translate-x-1/2 -translate-y-1/2 rounded-full p-1 transition focus:outline-none focus:ring-2 focus:ring-emerald-400 ${roamClass}`}
              >
                <div className="safari-bob relative">
                  <PokemonSprite
                    slug={species.slug}
                    name={species.name}
                    isShiny={pokemon.isShiny}
                    size={58}
                    className="drop-shadow-[0_6px_6px_rgba(0,0,0,0.65)] transition-transform group-hover:scale-115"
                  />
                  {pokemon.isShiny && (
                    <span
                      className="absolute -top-0.5 -right-0.5 rounded-full bg-amber-400 px-1 text-[10px] font-bold text-slate-950 shadow"
                      aria-label="Shiny"
                    >
                      ★
                    </span>
                  )}
                  {species.isLegendary && (
                    <span
                      className="absolute -top-0.5 -left-0.5 rounded-full bg-fuchsia-400 px-1 text-[10px] font-bold text-slate-950 shadow"
                      aria-label="Legendario"
                    >
                      ♛
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
