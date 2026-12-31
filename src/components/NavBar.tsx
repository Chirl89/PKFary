import type { ReactNode } from 'react';
import type { MainTab } from '../input';
import { ActionPrompt } from './ActionPrompt';
import {
  BackpackIcon,
  BattleTeamIcon,
  CompassMapIcon,
  SafariBallIcon,
} from './PixelIcons';

interface NavBarProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
  hasActiveExpedition: boolean;
  hasPendingDailyChallenge?: boolean;
  battleTeamCount: number;
  trainingAttentionCount?: number;
  tutorialAllowedTabs?: readonly MainTab[] | null;
  tutorialHighlightTab?: MainTab | null;
}

interface NavItem {
  id: MainTab;
  label: string;
  shortLabel: string;
  renderIcon: (size: number) => ReactNode;
  activeDot?: boolean;
  attention?: boolean;
}

export function NavBar({
  activeTab,
  onSelectTab,
  hasActiveExpedition,
  hasPendingDailyChallenge = false,
  battleTeamCount,
  trainingAttentionCount = 0,
  tutorialAllowedTabs = null,
  tutorialHighlightTab = null,
}: NavBarProps) {
  const navItems: NavItem[] = [
    {
      id: 'habitats',
      label: 'Hábitats',
      shortLabel: 'Hábitats',
      renderIcon: (size) => <SafariBallIcon size={size} />,
    },
    {
      id: 'world',
      label: 'Mundo',
      shortLabel: 'Mundo',
      renderIcon: (size) => <CompassMapIcon size={size} />,
      activeDot: hasActiveExpedition || hasPendingDailyChallenge,
    },
    {
      id: 'team',
      label: battleTeamCount > 0 ? `Equipo (${battleTeamCount}/6)` : 'Equipo',
      shortLabel: 'Equipo',
      renderIcon: (size) => <BattleTeamIcon size={size} />,
      attention: trainingAttentionCount > 0,
    },
    {
      id: 'bag',
      label: 'Mochila',
      shortLabel: 'Mochila',
      renderIcon: (size) => <BackpackIcon size={size} />,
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
              const isLocked =
                tutorialAllowedTabs !== null && !tutorialAllowedTabs.includes(item.id);
              const isHighlighted = tutorialHighlightTab === item.id && !active;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={isLocked}
                  onClick={() => onSelectTab(item.id)}
                  title={
                    isLocked
                      ? 'Completa el paso actual del tutorial (o pulsa Omitir)'
                      : undefined
                  }
                  className={`hgss-btn relative flex min-h-11 items-center gap-2 px-4 text-sm font-bold tracking-wide ${
                    active ? 'hgss-btn-safari' : 'hgss-btn-steel'
                  } ${isHighlighted ? 'tutorial-highlight' : ''} ${
                    isLocked ? 'tutorial-locked cursor-not-allowed' : ''
                  }`}
                >
                  {item.renderIcon(18)}
                  <span>{item.label}</span>
                  {item.activeDot && (
                    <span
                      className="h-2.5 w-2.5 rounded-xs border border-[#0c121d] bg-amber-400"
                      aria-label="Expedición activa"
                    />
                  )}
                  {item.attention && (
                    <span
                      className="text-xs leading-none text-amber-300"
                      aria-label="Entrenamiento completado"
                      title="Entrenamiento completado al máximo"
                    >
                      ⚠️
                    </span>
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
        <div className="mx-auto grid max-w-xl grid-cols-4 gap-1.5 px-2 py-1.5">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            const isLocked =
              tutorialAllowedTabs !== null && !tutorialAllowedTabs.includes(item.id);
            const isHighlighted = tutorialHighlightTab === item.id && !active;
            return (
              <button
                key={item.id}
                type="button"
                disabled={isLocked}
                onClick={() => onSelectTab(item.id)}
                className={`hgss-btn relative flex min-h-12 flex-col items-center justify-center px-1 py-1 text-[10px] font-bold tracking-wide ${
                  active ? 'hgss-btn-safari' : 'hgss-btn-steel text-slate-300'
                } ${isHighlighted ? 'tutorial-highlight' : ''} ${
                  isLocked ? 'tutorial-locked cursor-not-allowed' : ''
                }`}
              >
                {item.renderIcon(18)}
                <span className="mt-0.5 truncate">{item.shortLabel}</span>
                {item.activeDot && (
                  <span
                    className="absolute top-1.5 right-2 h-2 w-2 rounded-xs border border-[#0c121d] bg-amber-400"
                    aria-label="Expedición activa"
                  />
                )}
                {item.attention && (
                  <span
                    className="absolute top-1 right-1.5 text-[10px] leading-none text-amber-300"
                    aria-label="Entrenamiento completado"
                  >
                    ⚠️
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
