export type InputMode = 'touch' | 'gamepad' | 'keyboard';

export type LogicalAction =
  | 'NAV_UP'
  | 'NAV_DOWN'
  | 'NAV_LEFT'
  | 'NAV_RIGHT'
  | 'CONFIRM'
  | 'CANCEL'
  | 'TAB_PREV'
  | 'TAB_NEXT'
  | 'QUICK_ACTION';

export interface GamepadConfig {
  deadzone: number;
  initialRepeatDelayMs: number;
  repeatIntervalMs: number;
}

export interface InputModeSnapshot {
  mode: InputMode;
  gamepadConnected: boolean;
  gamepadName: string | null;
}

export const DEFAULT_GAMEPAD_CONFIG: GamepadConfig = {
  deadzone: 0.35,
  initialRepeatDelayMs: 320,
  repeatIntervalMs: 120,
};

export type MainTab =
  | 'habitats'
  | 'expeditions'
  | 'pc'
  | 'incubators'
  | 'garden'
  | 'dex';

export const MAIN_TAB_ORDER: readonly MainTab[] = [
  'habitats',
  'expeditions',
  'pc',
  'incubators',
  'garden',
  'dex',
];
