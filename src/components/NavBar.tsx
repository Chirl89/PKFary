import type { MainTab } from '../input';
import { ActionPrompt } from './ActionPrompt';

interface NavBarProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
  habitatsAttentionCount: number;
  hasActiveExpedition: boolean;
}

interface NavItem {
  id: MainTab;
  label: string;
  shortLabel: string;
  icon: string;
  attentionCount?: number;
  activeDot?: boolean;
}

export function NavBar({
  activeTab,
  onSelectTab,
  habitatsAttentionCount,
  hasActiveExpedition,
}: NavBarProps) {
  const navItems: NavItem[] = [
    {
      id: 'habitats',
      label: 'Hábitats',
      shortLabel: 'Hábitats',
      icon: '🌿',
      attentionCount: habitatsAttentionCount,
    },
    {
      id: 'expeditions',
      label: 'Expediciones',
      shortLabel: 'Explorar',
      icon: '🧭',
      activeDot: hasActiveExpedition,
    },
    {
      id: 'pc',
      label: 'PC',
      shortLabel: 'PC',
      icon: '📦',
    },
    { id: 'shop', label: 'Tienda', shortLabel: 'Tienda', icon: '🏪' },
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
            <ActionPrompt gamepadLabel="LB" className="mr-1" />
            {navItems.map((item) => {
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
                  {item.attentionCount !== undefined && item.attentionCount > 0 && (
                    <span
                      className="inline-flex items-center gap-0.5 rounded-full border border-amber-400/70 bg-slate-950 px-1.5 py-0.5 text-[10px] font-bold text-amber-300"
                      title={`${item.attentionCount} zona(s) de cría requieren atención`}
                      aria-label={`${item.attentionCount} zona(s) de cría requieren atención`}
                    >
                      ⚠️ {item.attentionCount}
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
            <ActionPrompt gamepadLabel="RB" className="ml-1" />
          </div>
        </div>
      </nav>

      {/* Barra inferior fija para móvil / iOS Safari / ROG Ally X (4 pestañas) */}
      <nav
        aria-label="Navegación móvil"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-800 bg-slate-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <div className="mx-auto grid max-w-xl grid-cols-4 gap-1 px-1.5 py-1.5">
          {navItems.map((item) => {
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
                {item.attentionCount !== undefined && item.attentionCount > 0 && (
                  <span
                    className="absolute top-1 right-1 rounded-full border border-amber-400/70 bg-slate-950 px-1 py-0.5 text-[9px] leading-none font-bold text-amber-300"
                    title={`${item.attentionCount} zona(s) de cría requieren atención`}
                    aria-label={`${item.attentionCount} zona(s) de cría requieren atención`}
                  >
                    ⚠️{item.attentionCount > 1 ? item.attentionCount : ''}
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
