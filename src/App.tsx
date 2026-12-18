import { useEffect, useMemo, useState } from 'react';
import { HABITATS } from './data/habitats';
import { SPECIES_LIST } from './data/speciesCatalog';
import {
  APP_VERSION,
  createInitialSaveState,
  LocalSaveRepository,
} from './persistence/localSaveRepository';
import { POKEMON_TYPES, type PokemonType, type SaveState } from './types';
import { PokemonSprite } from './components/PokemonSprite';
import { TypeBadge } from './components/TypeBadge';

type ActiveTab = 'catalog' | 'habitats' | 'save';
type QuickFilter = 'all' | 'final' | 'branched' | 'regional' | 'legendary' | 'ditto';

const PAGE_SIZE = 60;

export function App() {
  const repository = useMemo(() => new LocalSaveRepository(), []);

  const [saveState, setSaveState] = useState<SaveState>(() => {
    const existing = repository.load();
    if (existing) return existing;
    const initial = createInitialSaveState();
    repository.save(initial);
    return initial;
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('catalog');
  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState<PokemonType | 'ALL'>('ALL');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);

  const [jsonBuffer, setJsonBuffer] = useState('');
  const [saveFeedback, setSaveFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(
    null,
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const filteredSpecies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SPECIES_LIST.filter((species) => {
      if (selectedType !== 'ALL' && !species.types.includes(selectedType)) {
        return false;
      }
      if (quickFilter === 'final' && !species.isFinalStage) return false;
      if (quickFilter === 'branched' && !species.isBranchedEvolution) return false;
      if (quickFilter === 'regional' && !species.isRegionalForm) return false;
      if (quickFilter === 'legendary' && !species.isLegendary) return false;
      if (quickFilter === 'ditto' && !species.isDitto) return false;

      if (!q) return true;
      return (
        species.name.toLowerCase().includes(q) ||
        String(species.id).includes(q) ||
        species.abilities.some((ab) => ab.toLowerCase().includes(q))
      );
    });
  }, [search, selectedType, quickFilter]);

  const visibleSpecies = filteredSpecies.slice(0, visibleCount);
  const unlockedHabitatsCount = Object.values(saveState.habitats).filter((h) => h.unlocked).length;

  function handleTestSaveIncrement() {
    const next: SaveState = {
      ...saveState,
      money: saveState.money + 250,
      updatedAt: new Date().toISOString(),
    };
    repository.save(next);
    setSaveState(next);
    setSaveFeedback({ kind: 'ok', text: `Guardado local actualizado (${next.money} ₽).` });
  }

  function handleResetSave() {
    repository.clear();
    const initial = createInitialSaveState();
    repository.save(initial);
    setSaveState(initial);
    setJsonBuffer('');
    setSaveFeedback({ kind: 'ok', text: 'Partida reiniciada al estado inicial (Hábitat Bicho).' });
  }

  function handleExportJson() {
    const exported = repository.exportJson(saveState);
    setJsonBuffer(exported);
    setSaveFeedback({
      kind: 'ok',
      text: 'JSON de partida generado. Puedes copiarlo o descargarlo.',
    });
  }

  function handleDownloadJson() {
    const exported = repository.exportJson(saveState);
    setJsonBuffer(exported);
    const blob = new Blob([exported], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pkfary-save-v${APP_VERSION}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setSaveFeedback({ kind: 'ok', text: 'Archivo JSON de partida descargado.' });
  }

  function handleImportJson() {
    const result = repository.importJson(jsonBuffer);
    if (!result.ok) {
      setSaveFeedback({ kind: 'error', text: result.error });
      return;
    }
    setSaveState(result.state);
    setSaveFeedback({
      kind: 'ok',
      text: `Partida importada correctamente (${result.state.money} ₽, versión ${result.state.saveVersion}).`,
    });
  }

  return (
    <div className="min-h-dvh bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-800/90 bg-slate-950/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <img
              src="/icons/icon.svg"
              alt="PKFary"
              className="h-9 w-9 rounded-xl border border-slate-700"
            />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-white">PKFary</h1>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-semibold text-emerald-300">
                  v{APP_VERSION}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    isOnline
                      ? 'bg-sky-500/15 text-sky-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {isOnline ? 'Online · PWA' : 'Offline · PWA'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Catálogo ChirlGold ({SPECIES_LIST.length} especies) · {unlockedHabitatsCount}/18 hábitats ·{' '}
                <span className="font-semibold text-amber-300">{saveState.money} ₽</span>
              </p>
            </div>
          </div>

          <nav className="flex gap-1.5" aria-label="Secciones de diagnóstico">
            {(
              [
                ['catalog', 'Catálogo'],
                ['habitats', '18 Hábitats'],
                ['save', 'Guardado'],
              ] as const
            ).map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`min-h-11 rounded-xl px-3.5 text-sm font-semibold transition ${
                  activeTab === tab
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5">
        {activeTab === 'catalog' && (
          <section className="space-y-4">
            <div className="grid gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-300">
                Buscar por nombre, ID (ej. 10000) o habilidad
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  placeholder="Ej. Eevee, 132, 10000, Levitación..."
                  className="min-h-11 rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-medium text-slate-300">
                Filtrar por tipo
                <select
                  value={selectedType}
                  onChange={(e) => {
                    setSelectedType(e.target.value as PokemonType | 'ALL');
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className="min-h-11 rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white focus:border-emerald-400 focus:outline-none"
                >
                  <option value="ALL">Todos los tipos (18)</option>
                  {POKEMON_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex flex-col gap-1 sm:col-span-2 lg:col-span-1">
                <span className="text-xs font-medium text-slate-300">Filtros rápidos</span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['all', 'Todos'],
                      ['final', 'Finales'],
                      ['branched', 'Ramificadas'],
                      ['regional', '10000+'],
                      ['legendary', 'Legendarios'],
                      ['ditto', 'Ditto'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setQuickFilter(key);
                        setVisibleCount(PAGE_SIZE);
                      }}
                      className={`min-h-9 rounded-lg px-2.5 text-xs font-semibold transition ${
                        quickFilter === key
                          ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/60'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>
                Mostrando <strong className="text-white">{visibleSpecies.length}</strong> de{' '}
                <strong className="text-white">{filteredSpecies.length}</strong> especies
              </span>
              <span>Sprites Gen 5 · Caché PWA Cache-First</span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {visibleSpecies.map((species) => (
                <article
                  key={species.id}
                  className="flex flex-col gap-2.5 rounded-2xl border border-slate-800 bg-slate-900/75 p-3.5 transition hover:border-slate-700"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <PokemonSprite slug={species.slug} name={species.name} size={56} />
                      <div>
                        <span className="font-mono text-xs text-slate-400">
                          #{species.id >= 10000 ? species.id : String(species.id).padStart(3, '0')}
                        </span>
                        <h2 className="text-sm font-bold text-white">{species.name}</h2>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {species.types.map((t) => (
                            <TypeBadge key={t} type={t} />
                          ))}
                        </div>
                      </div>
                    </div>

                    <span className="rounded-lg bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                      {species.hasGender ? '♂/♀' : 'Sin género'}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1 text-[11px]">
                    {species.isFinalStage && (
                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-medium text-emerald-300">
                        Etapa final
                      </span>
                    )}
                    {species.isBranchedEvolution && (
                      <span className="rounded bg-fuchsia-500/20 px-1.5 py-0.5 font-medium text-fuchsia-300">
                        Ramificada ({species.evolvesTo.length})
                      </span>
                    )}
                    {species.isRegionalForm && (
                      <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 font-medium text-cyan-300">
                        Regional
                      </span>
                    )}
                    {species.isLegendary && (
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-medium text-amber-300">
                        Legendario
                      </span>
                    )}
                    {species.isDitto && (
                      <span className="rounded bg-pink-500/20 px-1.5 py-0.5 font-medium text-pink-300">
                        Criador Universal
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 border-t border-slate-800/90 pt-2 text-xs text-slate-300">
                    <div>
                      <span className="text-amber-300">★ Naturalezas:</span>{' '}
                      {species.bestNatures.join(', ')}
                    </div>
                    <div>
                      <span className="text-amber-300">★ Habilidad:</span>{' '}
                      {species.bestAbilities.length > 0 ? species.bestAbilities.join(', ') : '—'}
                    </div>
                    {species.evolvesTo.length > 0 && (
                      <div className="text-[11px] text-slate-400">
                        Evoluciona:{' '}
                        {species.evolvesTo.map((ev) => `#${ev.id} (Nv.${ev.level})`).join(' · ')}
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>

            {visibleCount < filteredSpecies.length && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="min-h-11 rounded-xl border border-slate-700 bg-slate-900 px-6 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  Cargar más ({filteredSpecies.length - visibleCount} restantes)
                </button>
              </div>
            )}
          </section>
        )}

        {activeTab === 'habitats' && (
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {HABITATS.map((habitat) => {
              const state = saveState.habitats[habitat.id];
              return (
                <article
                  key={habitat.id}
                  className="flex flex-col justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/75 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-10 w-10 items-center justify-center rounded-xl text-xl"
                        style={{ backgroundColor: `${habitat.accentColor}26` }}
                      >
                        {habitat.icon}
                      </span>
                      <div>
                        <h2 className="text-sm font-bold text-white">{habitat.name}</h2>
                        <TypeBadge type={habitat.type} />
                      </div>
                    </div>
                    <span
                      className={`rounded-lg px-2 py-1 text-xs font-semibold ${
                        state?.unlocked
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {state?.unlocked ? 'Desbloqueado' : `${habitat.cost.toLocaleString('es-ES')} ₽`}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">{habitat.description}</p>
                  <p
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${
                      habitat.hm
                        ? 'bg-amber-500/10 text-amber-200'
                        : 'bg-slate-950/70 text-slate-400'
                    }`}
                  >
                    {habitat.hm ? `Desbloquea ${habitat.hm}` : 'Hábitat base · Mejoras de área en fase futura'}
                  </p>
                </article>
              );
            })}
          </section>
        )}

        {activeTab === 'save' && (
          <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
            <div>
              <h2 className="text-base font-bold text-white">
                Persistencia Local (`LocalSaveRepository`)
              </h2>
              <p className="text-xs text-slate-400">
                Clave versionada <code>pkfary_save_v1</code> · Esquema v{saveState.saveVersion} ·
                Última actualización: {new Date(saveState.updatedAt).toLocaleString('es-ES')}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleTestSaveIncrement}
                className="min-h-11 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
              >
                +250 ₽ y Guardar
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="min-h-11 rounded-xl bg-sky-500/20 px-4 text-sm font-semibold text-sky-200 ring-1 ring-sky-400/40 hover:bg-sky-500/30"
              >
                Exportar a texto
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="min-h-11 rounded-xl bg-slate-800 px-4 text-sm font-semibold text-slate-100 hover:bg-slate-700"
              >
                Descargar .json
              </button>
              <button
                type="button"
                onClick={handleResetSave}
                className="min-h-11 rounded-xl bg-rose-500/20 px-4 text-sm font-semibold text-rose-200 ring-1 ring-rose-400/40 hover:bg-rose-500/30"
              >
                Reiniciar partida
              </button>
            </div>

            {saveFeedback && (
              <div
                className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                  saveFeedback.kind === 'ok'
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                    : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                }`}
              >
                {saveFeedback.text}
              </div>
            )}

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-300">
                JSON de partida (Exportar / Pegar para Importar)
              </label>
              <textarea
                value={jsonBuffer}
                onChange={(e) => setJsonBuffer(e.target.value)}
                rows={10}
                placeholder="Pulsa 'Exportar a texto' o pega aquí un JSON de partida válido..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-200 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleImportJson}
                className="min-h-11 rounded-xl bg-amber-400 px-4 text-sm font-semibold text-slate-950 hover:bg-amber-300"
              >
                Importar JSON pegado
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default App;
