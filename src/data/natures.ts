import type { NatureId } from '../types';

export type NatureStatCode = 'Atq' | 'Def' | 'AtE' | 'DfE' | 'Vel';

export interface NatureModifierInfo {
  up: NatureStatCode | null;
  down: NatureStatCode | null;
  /** Etiqueta compacta para UI y `<select>`, ej. `+Atq / -AtE` o `Neutra`. */
  shortLabel: string;
}

/**
 * Tabla oficial de las 25 naturalezas Pokémon (ES España) con sus modificadores ±10 %.
 */
export const NATURE_MODIFIERS: Readonly<Record<NatureId, NatureModifierInfo>> = {
  // Neutras
  Fuerte: { up: null, down: null, shortLabel: 'Neutra' },
  Dócil: { up: null, down: null, shortLabel: 'Neutra' },
  Seria: { up: null, down: null, shortLabel: 'Neutra' },
  Tímida: { up: null, down: null, shortLabel: 'Neutra' },
  Rara: { up: null, down: null, shortLabel: 'Neutra' },
  // +Atq
  Huraña: { up: 'Atq', down: 'Def', shortLabel: '+Atq / -Def' },
  Firme: { up: 'Atq', down: 'AtE', shortLabel: '+Atq / -AtE' },
  Pícara: { up: 'Atq', down: 'DfE', shortLabel: '+Atq / -DfE' },
  Audaz: { up: 'Atq', down: 'Vel', shortLabel: '+Atq / -Vel' },
  // +Def
  Osada: { up: 'Def', down: 'Atq', shortLabel: '+Def / -Atq' },
  Agitada: { up: 'Def', down: 'AtE', shortLabel: '+Def / -AtE' },
  Floja: { up: 'Def', down: 'DfE', shortLabel: '+Def / -DfE' },
  Plácida: { up: 'Def', down: 'Vel', shortLabel: '+Def / -Vel' },
  // +AtE
  Modesta: { up: 'AtE', down: 'Atq', shortLabel: '+AtE / -Atq' },
  Afable: { up: 'AtE', down: 'Def', shortLabel: '+AtE / -Def' },
  Alocada: { up: 'AtE', down: 'DfE', shortLabel: '+AtE / -DfE' },
  Mansa: { up: 'AtE', down: 'Vel', shortLabel: '+AtE / -Vel' },
  // +DfE
  Serena: { up: 'DfE', down: 'Atq', shortLabel: '+DfE / -Atq' },
  Amable: { up: 'DfE', down: 'Def', shortLabel: '+DfE / -Def' },
  Cauta: { up: 'DfE', down: 'AtE', shortLabel: '+DfE / -AtE' },
  Grosera: { up: 'DfE', down: 'Vel', shortLabel: '+DfE / -Vel' },
  // +Vel
  Miedosa: { up: 'Vel', down: 'Atq', shortLabel: '+Vel / -Atq' },
  Activa: { up: 'Vel', down: 'Def', shortLabel: '+Vel / -Def' },
  Alegre: { up: 'Vel', down: 'AtE', shortLabel: '+Vel / -AtE' },
  Ingenua: { up: 'Vel', down: 'DfE', shortLabel: '+Vel / -DfE' },
};

export function getNatureShortLabel(nature: NatureId): string {
  return NATURE_MODIFIERS[nature]?.shortLabel ?? 'Neutra';
}

export function formatNatureWithEffect(nature: NatureId): string {
  return `${nature} (${getNatureShortLabel(nature)})`;
}

export const NATURE_STAT_OPTIONS: ReadonlyArray<{
  code: NatureStatCode;
  label: string;
}> = [
  { code: 'Atq', label: 'Ataque' },
  { code: 'Def', label: 'Defensa' },
  { code: 'AtE', label: 'At. Esp.' },
  { code: 'DfE', label: 'Def. Esp.' },
  { code: 'Vel', label: 'Velocidad' },
] as const;

export const NEUTRAL_NATURES: readonly NatureId[] = [
  'Fuerte',
  'Dócil',
  'Seria',
  'Tímida',
  'Rara',
] as const;

export function isNeutralNature(nature: NatureId): boolean {
  const mod = NATURE_MODIFIERS[nature];
  return Boolean(mod && mod.up === null && mod.down === null);
}

export function findNatureByModifiers(
  up: NatureStatCode,
  down: NatureStatCode,
): NatureId | null {
  if (up === down) return null;
  for (const [nature, mod] of Object.entries(NATURE_MODIFIERS) as Array<
    [NatureId, NatureModifierInfo]
  >) {
    if (mod.up === up && mod.down === down) {
      return nature;
    }
  }
  return null;
}
