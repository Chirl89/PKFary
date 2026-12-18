import { useEffect } from 'react';
import {
  activateFocusedElement,
  getInputManager,
  moveSpatialFocus,
  type LogicalAction,
} from '../input';

export interface GamepadNavHandlers {
  onTabPrev?: () => void;
  onTabNext?: () => void;
  onCancel?: () => void;
  onQuickAction?: () => void;
}

export function useGamepadNav(handlers: GamepadNavHandlers): void {
  const { onTabPrev, onTabNext, onCancel, onQuickAction } = handlers;

  useEffect(() => {
    const manager = getInputManager();

    return manager.subscribeAction((action: LogicalAction) => {
      switch (action) {
        case 'NAV_UP':
          moveSpatialFocus('up');
          break;
        case 'NAV_DOWN':
          moveSpatialFocus('down');
          break;
        case 'NAV_LEFT':
          moveSpatialFocus('left');
          break;
        case 'NAV_RIGHT':
          moveSpatialFocus('right');
          break;
        case 'CONFIRM':
          activateFocusedElement();
          break;
        case 'CANCEL':
          onCancel?.();
          break;
        case 'TAB_PREV':
          onTabPrev?.();
          break;
        case 'TAB_NEXT':
          onTabNext?.();
          break;
        case 'QUICK_ACTION':
          onQuickAction?.();
          break;
      }
    });
  }, [onTabPrev, onTabNext, onCancel, onQuickAction]);
}
