import { describe, expect, it } from 'vitest';
import { InputManager, readGamepadActions, type LogicalAction } from '../../src/input';

function createMockGamepad(
  pressedButtons: number[],
  axes: [number, number] = [0, 0],
): Pick<Gamepad, 'buttons' | 'axes'> {
  const buttons = Array.from({ length: 16 }, (_, idx) => ({
    pressed: pressedButtons.includes(idx),
    touched: pressedButtons.includes(idx),
    value: pressedButtons.includes(idx) ? 1 : 0,
  })) as GamepadButton[];
  return { buttons, axes };
}

describe('inputManager & Gamepad API', () => {
  it('mapea botones estándar Xbox/ROG Ally X (A, B, X, LB, RB, D-Pad) y respeta deadzone del stick', () => {
    const pad = createMockGamepad([0, 4, 12], [0.2, 0.1]);
    const actions = readGamepadActions(pad, 0.35);

    expect(actions.has('CONFIRM')).toBe(true);
    expect(actions.has('TAB_PREV')).toBe(true);
    expect(actions.has('NAV_UP')).toBe(true);
    expect(actions.has('NAV_RIGHT')).toBe(false);
    expect(actions.has('NAV_DOWN')).toBe(false);

    const stickPad = createMockGamepad([], [0.8, -0.7]);
    const stickActions = readGamepadActions(stickPad, 0.35);
    expect(stickActions.has('NAV_RIGHT')).toBe(true);
    expect(stickActions.has('NAV_UP')).toBe(true);
  });

  it('cambia modo de entrada automáticamente al despachar acciones lógicas', () => {
    const manager = new InputManager();
    const fired: LogicalAction[] = [];
    const unsubscribe = manager.subscribeAction((a) => fired.push(a));

    manager.dispatchAction('TAB_NEXT', 'gamepad');
    expect(manager.getSnapshot().mode).toBe('gamepad');
    expect(fired).toEqual(['TAB_NEXT']);

    manager.dispatchAction('CANCEL', 'keyboard');
    expect(manager.getSnapshot().mode).toBe('keyboard');
    expect(fired).toEqual(['TAB_NEXT', 'CANCEL']);

    unsubscribe();
  });
});
