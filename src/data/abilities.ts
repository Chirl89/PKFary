import rawDescriptions from './abilityDescriptions.json';

const ABILITY_DESCRIPTIONS: Readonly<Record<string, string>> = rawDescriptions;

export function getAbilityDescription(abilityName: string): string | null {
  return ABILITY_DESCRIPTIONS[abilityName] ?? null;
}

export function getAllAbilityDescriptions(): Readonly<Record<string, string>> {
  return ABILITY_DESCRIPTIONS;
}
