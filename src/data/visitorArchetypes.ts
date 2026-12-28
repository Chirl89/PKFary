import type { HabitatId } from '../types';

export type VisitorArchetypeId =
  | 'turista'
  | 'entrenador_guay'
  | 'cazabichos'
  | 'pescador'
  | 'montanero'
  | 'ornitologo'
  | 'piromaniaco'
  | 'cientifico'
  | 'medium'
  | 'karateka'
  | 'domadragon'
  | 'chica_kimono';

export interface VisitorArchetype {
  id: VisitorArchetypeId;
  name: string;
  /**
   * Hábitats permitidos para este arquetipo.
   * - `null`: generalista (puede visitar cualquier hábitat poblado).
   * - `HabitatId[]`: especialista estricto (solo entra a estos hábitats; si se agotan, se marcha).
   */
  allowedHabitats: readonly HabitatId[] | null;
  /** Peso relativo en el sorteo entre arquetipos elegibles. */
  weight: number;
}

export const VISITOR_ARCHETYPES: readonly VisitorArchetype[] = [
  // Generalistas (siempre elegibles si hay al menos 1 hábitat poblado, peso bajo fijo)
  {
    id: 'turista',
    name: 'Turista',
    allowedHabitats: null,
    weight: 1,
  },
  {
    id: 'entrenador_guay',
    name: 'Entrenador Guay',
    allowedHabitats: null,
    weight: 1,
  },
  // Especialistas clásicos HGSS (cubren los 18 tipos de hábitat sin bonos económicos; base 5 modulada por atractivo)
  {
    id: 'cazabichos',
    name: 'Cazabichos',
    allowedHabitats: ['bicho', 'planta'],
    weight: 5,
  },
  {
    id: 'pescador',
    name: 'Pescador',
    allowedHabitats: ['agua', 'hielo'],
    weight: 5,
  },
  {
    id: 'montanero',
    name: 'Montañero',
    allowedHabitats: ['roca', 'tierra', 'acero'],
    weight: 5,
  },
  {
    id: 'ornitologo',
    name: 'Ornitólogo',
    allowedHabitats: ['volador', 'normal'],
    weight: 5,
  },
  {
    id: 'piromaniaco',
    name: 'Piromaníaco',
    allowedHabitats: ['fuego', 'veneno'],
    weight: 5,
  },
  {
    id: 'cientifico',
    name: 'Científico',
    allowedHabitats: ['electrico', 'acero', 'psiquico'],
    weight: 5,
  },
  {
    id: 'medium',
    name: 'Médium',
    allowedHabitats: ['psiquico', 'fantasma', 'siniestro'],
    weight: 5,
  },
  {
    id: 'karateka',
    name: 'Karateka',
    allowedHabitats: ['lucha', 'roca'],
    weight: 5,
  },
  {
    id: 'domadragon',
    name: 'Domadragón',
    allowedHabitats: ['dragon', 'fuego', 'volador'],
    weight: 5,
  },
  {
    id: 'chica_kimono',
    name: 'Chica Kimono',
    allowedHabitats: ['hada', 'planta', 'normal'],
    weight: 5,
  },
] as const;

export const VISITOR_ARCHETYPE_MAP: Readonly<Record<VisitorArchetypeId, VisitorArchetype>> =
  Object.fromEntries(VISITOR_ARCHETYPES.map((a) => [a.id, a])) as Record<
    VisitorArchetypeId,
    VisitorArchetype
  >;

export function getVisitorArchetypeById(
  id: VisitorArchetypeId | undefined,
): VisitorArchetype | undefined {
  return id ? VISITOR_ARCHETYPE_MAP[id] : undefined;
}
