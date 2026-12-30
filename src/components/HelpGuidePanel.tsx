import { useMemo, useState } from 'react';
import { filterHelpGuideSections, HELP_GUIDE_SECTIONS } from '../data/helpGuide';

export function HelpGuidePanel() {
  const [query, setQuery] = useState('');
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(() => new Set());

  const filteredSections = useMemo(() => filterHelpGuideSections(query), [query]);
  const isSearching = query.trim().length > 0;
  const allExpanded =
    filteredSections.length > 0 &&
    filteredSections.every((section) => openIds.has(section.id));

  function toggleSection(id: string) {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function handleToggleAll() {
    if (allExpanded) {
      setOpenIds(new Set());
      return;
    }
    setOpenIds(new Set(filteredSections.map((s) => s.id)));
  }

  return (
    <div className="space-y-3">
      <div className="hgss-plate space-y-2 p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-black tracking-wide text-amber-300 uppercase">
              📖 Manual de Mecánicas de PKFary
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Todas las reglas del Safari organizadas por secciones ({HELP_GUIDE_SECTIONS.length}{' '}
              guías).
            </p>
          </div>
          {!isSearching && (
            <button
              type="button"
              onClick={handleToggleAll}
              className="min-h-8 shrink-0 border border-slate-600 bg-slate-800/90 px-2.5 text-[11px] font-bold text-slate-200 hover:bg-slate-700"
            >
              {allExpanded ? 'Plegar todo' : 'Abrir todo'}
            </button>
          )}
        </div>

        <div className="relative">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar: afinidad, shiny, EVs, Ditto, PE, visitantes..."
            aria-label="Buscar en la guía de ayuda"
            className="min-h-10 w-full border border-slate-700 bg-slate-950/90 px-3 pr-9 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
          />
          {isSearching && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Limpiar búsqueda"
              className="absolute top-1/2 right-1.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center text-xs font-bold text-slate-400 hover:text-white"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {filteredSections.length === 0 ? (
        <div className="hgss-plate p-4 text-center text-xs text-slate-400">
          No hay ninguna sección que coincida con{' '}
          <span className="font-bold text-slate-200">«{query.trim()}»</span>.
        </div>
      ) : (
        <div className="space-y-2">
          {filteredSections.map((section) => {
            const isOpen = isSearching || openIds.has(section.id);
            return (
              <section
                key={section.id}
                className="hgss-plate overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleSection(section.id)}
                  aria-expanded={isOpen}
                  className="flex min-h-12 w-full items-center justify-between gap-2.5 px-3 py-2.5 text-left transition hover:bg-slate-800/60"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="shrink-0 text-base leading-none" aria-hidden="true">
                      {section.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-white">
                        {section.title}
                      </div>
                      <div className="truncate text-[11px] text-slate-400">
                        {section.subtitle}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-xs font-bold text-amber-300 transition-transform ${
                      isOpen ? 'rotate-90' : ''
                    }`}
                    aria-hidden="true"
                  >
                    ▸
                  </span>
                </button>

                {isOpen && (
                  <div className="space-y-2 border-t border-slate-700/80 bg-slate-950/60 px-3 py-3 text-xs leading-relaxed text-slate-200">
                    <ul className="space-y-2">
                      {section.bullets.map((bullet) => (
                        <li key={bullet.label} className="text-[11px] leading-relaxed text-slate-300">
                          <span className="font-extrabold text-amber-200">
                            • {bullet.label}:{' '}
                          </span>
                          <span>{bullet.text}</span>
                        </li>
                      ))}
                    </ul>

                    {section.tip && (
                      <div className="border-t border-slate-800 pt-2 text-[11px] text-emerald-200">
                        <span className="font-extrabold text-emerald-300">💡 Consejo: </span>
                        {section.tip}
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
