import { useInputMode } from '../hooks/useInputMode';

interface ActionPromptProps {
  gamepadLabel: string;
  keyboardLabel?: string;
  className?: string;
}

/**
 * Muestra un indicador contextual de botón (ej. LB, RB, A, B, X)
 * automáticamente cuando el usuario está usando Gamepad (ROG Xbox Ally X)
 * o teclado (si se especifica keyboardLabel). En modo táctil permanece oculto.
 */
export function ActionPrompt({
  gamepadLabel,
  keyboardLabel,
  className = '',
}: ActionPromptProps) {
  const { mode } = useInputMode();

  if (mode === 'touch') return null;
  const label = mode === 'gamepad' ? gamepadLabel : keyboardLabel;
  if (!label) return null;

  return (
    <kbd
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded border-2 border-[#0c121d] bg-[#2c3e5c] px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-amber-200 shadow-[0_2px_0_#0c121d] ${className}`}
    >
      {label}
    </kbd>
  );
}
