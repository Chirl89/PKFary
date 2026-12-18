import type { CSSProperties } from 'react';
import { getSpeciesById } from '../data/speciesCatalog';
import type { HabitatConfig, PokemonInstance } from '../types';
import { PokemonSprite } from './PokemonSprite';

interface HabitatSceneProps {
  habitat: HabitatConfig;
  pokemonList: PokemonInstance[];
  onSelectPokemon: (pokemon: PokemonInstance) => void;
}

function hashUid(uid: string): number {
  let hash = 2166136261;
  for (let i = 0; i < uid.length; i += 1) {
    hash ^= uid.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function HabitatScene({
  habitat,
  pokemonList,
  onSelectPokemon,
}: HabitatSceneProps) {
  return (
    <div
      className="relative h-64 w-full overflow-hidden rounded-2xl border border-slate-800 sm:h-72"
      style={{
        background: `radial-gradient(circle at 50% 20%, ${habitat.accentColor}38, #0f172a 72%)`,
      }}
    >
      {/* Horizonte y suelo estilizado del bioma */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 opacity-60"
        style={{
          background: `linear-gradient(180deg, transparent 0%, ${habitat.accentColor}24 45%, ${habitat.accentColor}40 100%)`,
        }}
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px opacity-40"
        style={{ backgroundColor: habitat.accentColor }}
      />

      {/* Decoración sutil de bioma */}
      <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-xl bg-slate-950/65 px-2.5 py-1 text-xs font-semibold text-slate-200 backdrop-blur-sm">
        <span aria-hidden="true">{habitat.icon}</span>
        <span>{habitat.name}</span>
      </div>

      {pokemonList.length === 0 ? (
        <div className="flex h-full flex-col items-center justify-center px-6 text-center">
          <span className="text-3xl opacity-70" aria-hidden="true">
            {habitat.icon}
          </span>
          <p className="mt-2 text-sm font-semibold text-slate-200">
            Hábitat sin Pokémon exhibidos
          </p>
          <p className="mt-1 max-w-xs text-xs text-slate-400">
            Añade especies compatibles de tipo {habitat.type} desde el panel inferior o el PC Hub para generar ingresos y satisfacción.
          </p>
        </div>
      ) : (
        <div className="relative h-full w-full">
          {pokemonList.map((pokemon, index) => {
            const species = getSpeciesById(pokemon.speciesId);
            if (!species) return null;

            const h = hashUid(pokemon.uid);
            const cols = pokemonList.length > 12 ? 5 : 4;
            const col = index % cols;
            const row = Math.floor(index / cols);
            const jitterX = (h % 9) - 4;
            const jitterY = ((h >> 4) % 9) - 4;

            const colStep = cols === 5 ? 17 : 22;
            const rowStep = cols === 5 ? 14 : 19;
            const leftPct = Math.max(8, Math.min(88, 14 + col * colStep + jitterX));
            const topPct = Math.max(22, Math.min(78, 28 + row * rowStep + jitterY));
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
                key={pokemon.uid}
                type="button"
                onClick={() => onSelectPokemon(pokemon)}
                style={styleVars}
                title={`${species.name} Nv.${pokemon.level} — Toca para abrir su familia en el PC Hub`}
                className={`group absolute -translate-x-1/2 -translate-y-1/2 rounded-xl p-1 transition focus:outline-none focus:ring-2 focus:ring-emerald-400 ${roamClass}`}
              >
                <div className="relative flex flex-col items-center">
                  <div className="safari-bob relative">
                    <PokemonSprite
                      slug={species.slug}
                      name={species.name}
                      isShiny={pokemon.isShiny}
                      size={56}
                      className="drop-shadow-[0_6px_8px_rgba(0,0,0,0.6)] transition-transform group-hover:scale-110"
                    />
                    {pokemon.isShiny && (
                      <span
                        className="absolute -top-1 -right-1 rounded-full bg-amber-400 px-1 text-[10px] font-bold text-slate-950 shadow"
                        aria-label="Shiny"
                      >
                        ★
                      </span>
                    )}
                    {species.isLegendary && (
                      <span
                        className="absolute -top-1 -left-1 rounded-full bg-fuchsia-400 px-1 text-[10px] font-bold text-slate-950 shadow"
                        aria-label="Legendario"
                      >
                        ♛
                      </span>
                    )}
                    {pokemon.pendingEvolution && (
                      <span
                        className="absolute -right-1 bottom-0 rounded-full bg-cyan-400 px-1 text-[10px] font-bold text-slate-950 shadow"
                        aria-label="Evolución pendiente"
                      >
                        ↑
                      </span>
                    )}
                  </div>
                  <span className="mt-0.5 rounded-md bg-slate-950/75 px-1.5 py-0.5 text-[10px] font-semibold text-slate-100 backdrop-blur-sm">
                    {species.name} <span className="text-slate-400">Nv.{pokemon.level}</span>
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
