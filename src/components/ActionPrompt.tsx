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
      className={`inline-flex items-center justify-center rounded-md border border-slate-600/80 bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-slate-200 shadow-xs ${className}`}
    >
      {label}
    </kbd>
  );
}
