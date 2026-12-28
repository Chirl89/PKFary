import type { ReactNode } from 'react';
import type { MainTab } from '../input';
import { ActionPrompt } from './ActionPrompt';
import {
  AlertIcon,
  CompassMapIcon,
  EggNestIcon,
  PcBoxIcon,
  PokeMartIcon,
  SafariBallIcon,
} from './PixelIcons';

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
  renderIcon: (size: number) => ReactNode;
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
      renderIcon: (size) => <SafariBallIcon size={size} />,
    },
    {
      id: 'breeding',
      label: 'Zonas de Cría',
      shortLabel: 'Cría',
      renderIcon: (size) => <EggNestIcon size={size} />,
      attentionCount: habitatsAttentionCount,
    },
    {
      id: 'expeditions',
      label: 'Expediciones',
      shortLabel: 'Explorar',
      renderIcon: (size) => <CompassMapIcon size={size} />,
      activeDot: hasActiveExpedition,
    },
    {
      id: 'pc',
      label: 'PC',
      shortLabel: 'PC',
      renderIcon: (size) => <PcBoxIcon size={size} />,
    },
    {
      id: 'shop',
      label: 'Tienda',
      shortLabel: 'Tienda',
      renderIcon: (size) => <PokeMartIcon size={size} />,
    },
  ];

  return (
    <>
      {/* Navegación superior en escritorio (estilo Pokégear NDS) */}
      <nav
        aria-label="Navegación principal"
        className="hidden border-b-2 border-[#0c121d] bg-[#192336] lg:block"
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2">
          <div className="flex items-center gap-2">
            <ActionPrompt gamepadLabel="LB" className="mr-1" />
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`hgss-btn relative flex min-h-11 items-center gap-2 px-4 text-sm font-bold tracking-wide ${
                    active ? 'hgss-btn-safari' : 'hgss-btn-steel'
                  }`}
                >
                  {item.renderIcon(18)}
                  <span>{item.label}</span>
                  {item.attentionCount !== undefined && item.attentionCount > 0 && (
                    <span
                      className="inline-flex items-center gap-1 rounded border border-amber-400/80 bg-[#141c2b] px-1.5 py-0.5 text-[10px] font-bold text-amber-300"
                      title={`${item.attentionCount} zona(s) de cría requieren atención`}
                      aria-label={`${item.attentionCount} zona(s) de cría requieren atención`}
                    >
                      <AlertIcon size={12} />
                      <span>{item.attentionCount}</span>
                    </span>
                  )}
                  {item.activeDot && (
                    <span
                      className="h-2.5 w-2.5 rounded-xs border border-[#0c121d] bg-amber-400"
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

      {/* Barra inferior fija para móvil / iOS Safari / ROG Ally X (estilo pantalla táctil NDS) */}
      <nav
        aria-label="Navegación móvil"
        className="hgss-bottom-bar fixed inset-x-0 bottom-0 z-30 pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="mx-auto grid max-w-xl grid-cols-5 gap-1 px-1.5 py-1.5">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`hgss-btn relative flex min-h-12 flex-col items-center justify-center px-1 py-1 text-[10px] font-bold tracking-wide ${
                  active ? 'hgss-btn-safari' : 'hgss-btn-steel text-slate-300'
                }`}
              >
                {item.renderIcon(18)}
                <span className="mt-0.5 truncate">{item.shortLabel}</span>
                {item.attentionCount !== undefined && item.attentionCount > 0 && (
                  <span
                    className="absolute top-0.5 right-0.5 inline-flex items-center gap-0.5 rounded border border-amber-400/80 bg-[#141c2b] px-1 py-0.5 text-[9px] font-bold leading-none text-amber-300"
                    title={`${item.attentionCount} zona(s) de cría requieren atención`}
                    aria-label={`${item.attentionCount} zona(s) de cría requieren atención`}
                  >
                    <AlertIcon size={10} />
                    <span>{item.attentionCount}</span>
                  </span>
                )}
                {item.activeDot && (
                  <span
                    className="absolute top-1.5 right-2 h-2 w-2 rounded-xs border border-[#0c121d] bg-amber-400"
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
