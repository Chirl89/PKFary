import type { MainTab } from '../input';
import { ActionPrompt } from './ActionPrompt';

interface NavBarProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
  evaluationBadge: number;
  eggBadge: number;
  gardenBadge: number;
  hasActiveExpedition: boolean;
}

interface NavItem {
  id: MainTab;
  label: string;
  shortLabel: string;
  icon: string;
  badge?: number;
  activeDot?: boolean;
}

export function NavBar({
  activeTab,
  onSelectTab,
  evaluationBadge,
  eggBadge,
  gardenBadge,
  hasActiveExpedition,
}: NavBarProps) {
  const mobileItems: NavItem[] = [
    { id: 'habitats', label: 'Hábitats', shortLabel: 'Hábitats', icon: '🌿' },
    {
      id: 'expeditions',
      label: 'Expediciones',
      shortLabel: 'Explorar',
      icon: '🧭',
      activeDot: hasActiveExpedition,
    },
    {
      id: 'pc',
      label: 'PC Hub',
      shortLabel: 'PC',
      icon: '🖥️',
      badge: evaluationBadge,
    },
    {
      id: 'incubators',
      label: 'Incubadoras',
      shortLabel: 'Huevos',
      icon: '🥚',
      badge: eggBadge,
    },
    {
      id: 'garden',
      label: 'Huerto',
      shortLabel: 'Huerto',
      icon: '🌱',
      badge: gardenBadge,
    },
  ];

  const desktopItems: NavItem[] = [
    ...mobileItems,
    { id: 'dex', label: 'SafariDex', shortLabel: 'Dex', icon: '📖' },
  ];

  return (
    <>
      {/* Navegación superior en escritorio */}
      <nav
        aria-label="Navegación principal"
        className="hidden border-b border-slate-800/80 bg-slate-950/90 lg:block"
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2">
          <div className="flex items-center gap-1.5">
            <ActionPrompt gamepadLabel="LB" keyboardLabel="[" className="mr-1" />
            {desktopItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition ${
                    active
                      ? 'bg-emerald-500 text-slate-950 shadow-sm'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <span aria-hidden="true">{item.icon}</span>
                  <span>{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        active
                          ? 'bg-slate-950 text-emerald-300'
                          : 'bg-amber-400 text-slate-950'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                  {item.activeDot && (
                    <span
                      className="h-2 w-2 rounded-full bg-amber-400"
                      aria-label="Expedición activa"
                    />
                  )}
                </button>
              );
            })}
            <ActionPrompt gamepadLabel="RB" keyboardLabel="]" className="ml-1" />
          </div>
        </div>
      </nav>

      {/* Barra inferior fija para móvil / iOS Safari / ROG Ally X (5 pestañas amplias; SafariDex en cabecera) */}
      <nav
        aria-label="Navegación móvil"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-800 bg-slate-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <div className="mx-auto grid max-w-xl grid-cols-5 gap-1 px-1.5 py-1.5">
          {mobileItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative flex min-h-12 flex-col items-center justify-center rounded-xl px-1 py-1 text-[10px] font-semibold transition ${
                  active
                    ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/50'
                    : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                }`}
              >
                <span className="text-base leading-none" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="mt-1 truncate">{item.shortLabel}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute top-1 right-1.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] leading-none font-bold text-slate-950">
                    {item.badge}
                  </span>
                )}
                {item.activeDot && (
                  <span
                    className="absolute top-1.5 right-2 h-2 w-2 rounded-full bg-amber-400"
                    aria-label="Expedición activa"
                  />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
