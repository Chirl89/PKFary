import {
  DEFAULT_GAMEPAD_CONFIG,
  type GamepadConfig,
  type InputMode,
  type InputModeSnapshot,
  type LogicalAction,
} from './types';

type ActionListener = (action: LogicalAction) => void;
type ModeListener = () => void;

interface RepeatTracker {
  pressed: boolean;
  nextFireAtMs: number;
}

const REPEATABLE_ACTIONS: ReadonlySet<LogicalAction> = new Set([
  'NAV_UP',
  'NAV_DOWN',
  'NAV_LEFT',
  'NAV_RIGHT',
]);

function detectInitialInputMode(): InputMode {
  if (typeof window === 'undefined') return 'keyboard';
  if (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) {
    return 'touch';
  }
  return 'keyboard';
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export function readGamepadActions(
  gamepad: Pick<Gamepad, 'buttons' | 'axes'>,
  deadzone = DEFAULT_GAMEPAD_CONFIG.deadzone,
): Set<LogicalAction> {
  const active = new Set<LogicalAction>();
  const isPressed = (idx: number): boolean => Boolean(gamepad.buttons[idx]?.pressed);

  if (isPressed(0)) active.add('CONFIRM');
  if (isPressed(1)) active.add('CANCEL');
  if (isPressed(2)) active.add('QUICK_ACTION');
  if (isPressed(4)) active.add('TAB_PREV');
  if (isPressed(5)) active.add('TAB_NEXT');

  const axisX = gamepad.axes[0] ?? 0;
  const axisY = gamepad.axes[1] ?? 0;

  if (isPressed(12) || axisY < -deadzone) active.add('NAV_UP');
  if (isPressed(13) || axisY > deadzone) active.add('NAV_DOWN');
  if (isPressed(14) || axisX < -deadzone) active.add('NAV_LEFT');
  if (isPressed(15) || axisX > deadzone) active.add('NAV_RIGHT');

  return active;
}

export class InputManager {
  private readonly config: GamepadConfig;
  private snapshot: InputModeSnapshot;
  private readonly modeListeners = new Set<ModeListener>();
  private readonly actionListeners = new Set<ActionListener>();
  private readonly repeatState = new Map<LogicalAction, RepeatTracker>();
  private rafId: number | null = null;
  private attached = false;

  constructor(config: Partial<GamepadConfig> = {}) {
    this.config = { ...DEFAULT_GAMEPAD_CONFIG, ...config };
    this.snapshot = {
      mode: detectInitialInputMode(),
      gamepadConnected: false,
      gamepadName: null,
    };
  }

  private emitMode(): void {
    for (const listener of this.modeListeners) {
      listener();
    }
  }

  private updateSnapshot(patch: Partial<InputModeSnapshot>): void {
    const next: InputModeSnapshot = { ...this.snapshot, ...patch };
    if (
      next.mode === this.snapshot.mode &&
      next.gamepadConnected === this.snapshot.gamepadConnected &&
      next.gamepadName === this.snapshot.gamepadName
    ) {
      return;
    }
    this.snapshot = next;
    this.emitMode();
  }

  getSnapshot = (): InputModeSnapshot => this.snapshot;

  subscribeMode = (listener: ModeListener): (() => void) => {
    this.attachBrowserListeners();
    this.modeListeners.add(listener);
    return () => {
      this.modeListeners.delete(listener);
    };
  };

  subscribeAction = (listener: ActionListener): (() => void) => {
    this.attachBrowserListeners();
    this.actionListeners.add(listener);
    return () => {
      this.actionListeners.delete(listener);
    };
  };

  dispatchAction(action: LogicalAction, sourceMode?: InputMode): void {
    if (sourceMode) {
      this.updateSnapshot({ mode: sourceMode });
    }
    for (const listener of this.actionListeners) {
      listener(action);
    }
  }

  private attachBrowserListeners(): void {
    if (this.attached || typeof window === 'undefined') return;
    this.attached = true;

    window.addEventListener('pointerdown', this.handlePointerDown, { passive: true });
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('gamepadconnected', this.handleGamepadConnected);
    window.addEventListener('gamepaddisconnected', this.handleGamepadDisconnected);

    this.syncConnectedGamepads();
  }

  private handlePointerDown = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') {
      this.updateSnapshot({ mode: 'touch' });
    } else if (event.pointerType === 'mouse' && this.snapshot.mode === 'gamepad') {
      this.updateSnapshot({ mode: 'keyboard' });
    }
  };

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Shift' || event.key === 'Control' || event.key === 'Alt' || event.key === 'Meta') {
      return;
    }

    this.updateSnapshot({ mode: 'keyboard' });

    if (event.key === 'Escape') {
      this.dispatchAction('CANCEL', 'keyboard');
      return;
    }

    if (isEditableElement(event.target)) return;

    if (event.key === '[') {
      event.preventDefault();
      this.dispatchAction('TAB_PREV', 'keyboard');
    } else if (event.key === ']') {
      event.preventDefault();
      this.dispatchAction('TAB_NEXT', 'keyboard');
    }
  };

  private handleGamepadConnected = (event: GamepadEvent): void => {
    this.updateSnapshot({
      mode: 'gamepad',
      gamepadConnected: true,
      gamepadName: event.gamepad.id || 'Gamepad',
    });
    this.startPolling();
  };

  private handleGamepadDisconnected = (): void => {
    this.syncConnectedGamepads();
  };

  private syncConnectedGamepads(): void {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    const pads = Array.from(navigator.getGamepads()).filter(
      (pad): pad is Gamepad => pad !== null && pad.connected,
    );

    if (pads.length > 0) {
      this.updateSnapshot({
        gamepadConnected: true,
        gamepadName: pads[0].id || 'Gamepad',
      });
      this.startPolling();
    } else {
      this.updateSnapshot({
        gamepadConnected: false,
        gamepadName: null,
      });
      this.stopPolling();
    }
  }

  private startPolling(): void {
    if (this.rafId !== null || typeof window === 'undefined') return;
    const loop = (nowMs: number) => {
      this.pollGamepads(nowMs);
      if (this.snapshot.gamepadConnected) {
        this.rafId = window.requestAnimationFrame(loop);
      } else {
        this.rafId = null;
      }
    };
    this.rafId = window.requestAnimationFrame(loop);
  }

  private stopPolling(): void {
    if (this.rafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.repeatState.clear();
  }

  pollGamepads(nowMs: number): void {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    const pads = Array.from(navigator.getGamepads()).filter(
      (pad): pad is Gamepad => pad !== null && pad.connected,
    );

    if (pads.length === 0) {
      this.updateSnapshot({ gamepadConnected: false, gamepadName: null });
      return;
    }

    const combined = new Set<LogicalAction>();
    for (const pad of pads) {
      const actions = readGamepadActions(pad, this.config.deadzone);
      for (const action of actions) {
        combined.add(action);
      }
    }

    const allActions: LogicalAction[] = [
      'NAV_UP',
      'NAV_DOWN',
      'NAV_LEFT',
      'NAV_RIGHT',
      'CONFIRM',
      'CANCEL',
      'TAB_PREV',
      'TAB_NEXT',
      'QUICK_ACTION',
    ];

    for (const action of allActions) {
      const isDown = combined.has(action);
      const prev = this.repeatState.get(action);

      if (isDown) {
        if (!prev || !prev.pressed) {
          this.repeatState.set(action, {
            pressed: true,
            nextFireAtMs: nowMs + this.config.initialRepeatDelayMs,
          });
          this.dispatchAction(action, 'gamepad');
        } else if (REPEATABLE_ACTIONS.has(action) && nowMs >= prev.nextFireAtMs) {
          prev.nextFireAtMs = nowMs + this.config.repeatIntervalMs;
          this.dispatchAction(action, 'gamepad');
        }
      } else if (prev?.pressed) {
        this.repeatState.set(action, { pressed: false, nextFireAtMs: 0 });
      }
    }
  }
}

let singletonInputManager: InputManager | null = null;

export function getInputManager(): InputManager {
  if (!singletonInputManager) {
    singletonInputManager = new InputManager();
  }
  return singletonInputManager;
}
