import { describe, expect, it } from 'vitest';
import {
  getMaxUnlockedRegionOrder,
  getRegionSpecies,
  isEffectiveFinalStage,
  isSpeciesRegionUnlocked,
  type RegionId,
} from '../../src/data/regions';
import {
  BABY_SPECIES_IDS,
  isBabySpecies,
} from '../../src/data/speciesCatalog';
import {
  assignPokemonToBreedingZone,
  BABY_GROWTH_SECONDS,
  buyShopItem,
  canPairBreed,
  createEggFromParents,
  createPokemonInstance,
  createSeededRng,
  enforceAutoReleaseForBreedingZone,
  getBabyGrowthRequiredSeconds,
  getHabitatBreedingZones,
  getObtainableMissingDexEntries,
  getSpeciesEvolutionGuide,
  processLevelingAndEvolutionTick,
  setBreedingZoneEquippedItem,
  SOOTHE_BELL_BREEDING_SPEED_MULTIPLIER,
  unlockHabitat,
  updateBreedingZoneOptions,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';
import type { SaveState } from '../../src/types';

function getCompletedRegionIds(upToRegions: readonly RegionId[]): number[] {
  return upToRegions.flatMap((r) => getRegionSpecies(r).map((s) => s.id));
}

describe('Paso 73.0 — Cría Universal (excepto 19 Bebés por Tiempo) y Bloqueo Regional', () => {
  it('define exactamente los 19 Pokémon bebé oficiales e impide su cría mientras permite cría universal sin parejas mixtas', () => {
    expect(BABY_SPECIES_IDS.size).toBe(19);
    const rng = createSeededRng(7301);

    // Cría universal de etapas no-bebé de la misma línea
    const charmanderM = createPokemonInstance({ speciesId: 4, gender: 'M', uid: 'ch_m' }, rng);
    const charizardF = createPokemonInstance({ speciesId: 6, gender: 'F', uid: 'cz_f' }, rng);
    const eeveeM = createPokemonInstance({ speciesId: 133, gender: 'M', uid: 'ee_m' }, rng);
    const eeveeF = createPokemonInstance({ speciesId: 133, gender: 'F', uid: 'ee_f' }, rng);
    const pikachuM = createPokemonInstance({ speciesId: 25, gender: 'M', uid: 'pk_m' }, rng);
    const raichuF = createPokemonInstance({ speciesId: 26, gender: 'F', uid: 'ra_f' }, rng);
    const ditto = createPokemonInstance({ speciesId: 132, uid: 'dt' }, rng);

    expect(canPairBreed(charmanderM, charizardF)).toBe(true);
    expect(canPairBreed(eeveeM, eeveeF)).toBe(true);
    expect(canPairBreed(pikachuM, raichuF)).toBe(true);
    expect(canPairBreed(charmanderM, ditto)).toBe(true);

    // Prohibidas parejas mixtas (ramas distintas / formas regionales distintas) y distinto baseStageId
    const raichuAlolaM = createPokemonInstance({ speciesId: 10000, gender: 'M', uid: 'ra_al' }, rng);
    const vaporeonM = createPokemonInstance({ speciesId: 134, gender: 'M', uid: 'vap_m' }, rng);
    const flareonF = createPokemonInstance({ speciesId: 136, gender: 'F', uid: 'fla_f' }, rng);
    const vulpixM = createPokemonInstance({ speciesId: 37, gender: 'M', uid: 'vu_m' }, rng);
    const vulpixAlolaF = createPokemonInstance({ speciesId: 10003, gender: 'F', uid: 'vu_al' }, rng);

    expect(canPairBreed(raichuAlolaM, raichuF)).toBe(false);
    expect(canPairBreed(vaporeonM, flareonF)).toBe(false);
    expect(canPairBreed(vulpixM, vulpixAlolaF)).toBe(false);

    // Ninguno de los 19 bebés puede criar (ni entre sí ni con Ditto)
    for (const babyId of BABY_SPECIES_IDS) {
      expect(isBabySpecies(babyId)).toBe(true);
      const bM = createPokemonInstance({ speciesId: babyId, gender: 'M', uid: `bM_${babyId}` }, rng);
      const bF = createPokemonInstance({ speciesId: babyId, gender: 'F', uid: `bF_${babyId}` }, rng);
      expect(canPairBreed(bM, bF)).toBe(false);
      expect(canPairBreed(bM, ditto)).toBe(false);
    }
  });

  it('congela a los 19 bebés en Nv. 1, los evoluciona por tiempo (acelerable ×1,5 con Campana Alivio) y pausa su crecimiento en PC', () => {
    const rng = createSeededRng(7302);
    const kantoComplete = getCompletedRegionIds(['kanto']); // Johto desbloqueada

    // Pichu (#172, línea normal -> 30 min = 1800 s) en PC vs Zona de Cría (con Campana Alivio -> 1200 s)
    const pichuPc = createPokemonInstance({ speciesId: 172, level: 1, location: 'pc', uid: 'p_pc' }, rng);
    const pichuZone = createPokemonInstance({ speciesId: 172, level: 1, location: 'pc', uid: 'p_zone' }, rng);
    const pichuHab = createPokemonInstance(
      { speciesId: 172, level: 1, location: 'habitat', habitatId: 'electrico', uid: 'p_hab' },
      rng,
    );

    let state: SaveState = {
      ...createInitialSaveState(),
      money: 500_000,
      specialPoints: 500,
      discoveredSpeciesIds: kantoComplete,
      pokemon: [pichuPc, pichuZone, pichuHab],
    };
    const boughtBell = buyShopItem(state, 'campana_alivio');
    expect(boughtBell.ok).toBe(true);
    if (!boughtBell.ok) return;
    state = boughtBell.state;
    const uElec = unlockHabitat(state, 'electrico');
    expect(uElec.ok).toBe(true);
    if (!uElec.ok) return;
    state = uElec.state;
    const zoneId = getHabitatBreedingZones(state.habitats.electrico)[0].id;
    const assigned = assignPokemonToBreedingZone(state, 'electrico', zoneId, pichuZone.uid, 'breeder');
    expect(assigned.ok).toBe(true);
    if (!assigned.ok) return;
    state = assigned.state;
    const equipped = setBreedingZoneEquippedItem(state, 'electrico', zoneId, 'campana_alivio', 'special');
    expect(equipped.ok).toBe(true);
    if (!equipped.ok) return;
    state = equipped.state;

    const required = getBabyGrowthRequiredSeconds(172);
    expect(required).toBe(BABY_GROWTH_SECONDS.normal); // 1800 s (30 min)

    // Tras 1200 s (20 min): con Campana Alivio (×1,5) alcanza 1800 s y evoluciona a Pikachu Nv. 1;
    // el de Hábitat lleva 1200/1800 s y sigue en Pichu Nv. 1; el de PC sigue a 0 s.
    const tick1 = processLevelingAndEvolutionTick(state, required / SOOTHE_BELL_BREEDING_SPEED_MULTIPLIER, rng);
    const pcAfter1 = tick1.state.pokemon.find((p) => p.uid === 'p_pc')!;
    const zoneAfter1 = tick1.state.pokemon.find((p) => p.uid === 'p_zone')!;
    const habAfter1 = tick1.state.pokemon.find((p) => p.uid === 'p_hab')!;

    expect(pcAfter1.speciesId).toBe(172);
    expect(pcAfter1.level).toBe(1);
    expect(pcAfter1.babyGrowthProgress ?? 0).toBe(0);

    expect(zoneAfter1.speciesId).toBe(25); // Pikachu
    expect(zoneAfter1.level).toBe(1); // Mantiene Nv. 1 al evolucionar de bebé
    expect(zoneAfter1.babyGrowthProgress).toBeUndefined();

    expect(habAfter1.speciesId).toBe(172);
    expect(habAfter1.level).toBe(1); // Congelado en Nv. 1
    expect(habAfter1.babyGrowthProgress).toBeCloseTo(1200, 1);

    // Tras 600 s más: el de Hábitat llega a 1800 s y evoluciona a Pikachu Nv. 1
    const tick2 = processLevelingAndEvolutionTick(tick1.state, 600, rng);
    const habAfter2 = tick2.state.pokemon.find((p) => p.uid === 'p_hab')!;
    expect(habAfter2.speciesId).toBe(25);
    expect(habAfter2.level).toBe(1);
  });

  it('aplica bloqueo regional en evoluciones, etapa final efectiva (autoReleaseFinalStageOnly) y Nv. 100 sin evo retroactiva', () => {
    const rng = createSeededRng(7303);
    const kantoOnly = [41, 42, 25]; // Solo Kanto desbloqueada (maxOrder = 0)
    const johtoUnlocked = getCompletedRegionIds(['kanto']); // maxOrder = 1

    expect(getMaxUnlockedRegionOrder(kantoOnly)).toBe(0);
    expect(getMaxUnlockedRegionOrder(johtoUnlocked)).toBe(1);
    expect(isSpeciesRegionUnlocked(169, kantoOnly)).toBe(false); // Crobat (Johto)
    expect(isSpeciesRegionUnlocked(169, johtoUnlocked)).toBe(true);
    expect(isEffectiveFinalStage(42, kantoOnly)).toBe(true); // Golbat es etapa final efectiva en Kanto
    expect(isEffectiveFinalStage(42, johtoUnlocked)).toBe(false); // En Johto ya evoluciona a Crobat

    // Golbat Nv. 40 en Kanto NO evoluciona a Crobat al subir de nivel
    const golbatKanto = {
      ...createPokemonInstance({ speciesId: 42, level: 40, location: 'habitat', habitatId: 'veneno', uid: 'gb_k' }, rng),
      xpProgress: 0.999,
    };
    const tickKanto = processLevelingAndEvolutionTick(
      { ...createInitialSaveState(), discoveredSpeciesIds: kantoOnly, pokemon: [golbatKanto] },
      10,
      rng,
    );
    expect(tickKanto.state.pokemon[0].speciesId).toBe(42);
    expect(tickKanto.state.pokemon[0].level).toBe(41);

    // Con Johto desbloqueada, Golbat Nv. 41 SÍ evoluciona a Crobat (#169) al subir a Nv. 42
    const tickJohto = processLevelingAndEvolutionTick(
      {
        ...tickKanto.state,
        discoveredSpeciesIds: johtoUnlocked,
        pokemon: [{ ...tickKanto.state.pokemon[0], xpProgress: 0.999 }],
      },
      10,
      rng,
    );
    expect(tickJohto.state.pokemon[0].speciesId).toBe(169);

    // Golbat Nv. 100 con Johto desbloqueada NO evoluciona retroactivamente por nivel
    const golbat100 = createPokemonInstance(
      { speciesId: 42, level: 100, location: 'habitat', habitatId: 'veneno', uid: 'gb_100' },
      rng,
    );
    const tick100 = processLevelingAndEvolutionTick(
      { ...createInitialSaveState(), discoveredSpeciesIds: johtoUnlocked, pokemon: [golbat100] },
      3600,
      rng,
    );
    expect(tick100.state.pokemon[0].speciesId).toBe(42);
    expect(tick100.state.pokemon[0].level).toBe(100);

    // autoReleaseFinalStageOnly NO se atasca con Golbat en Kanto (se suelta al hábitat Veneno)
    let stateAuto: SaveState = {
      ...createInitialSaveState('veneno'),
      discoveredSpeciesIds: kantoOnly,
    };
    const zId = getHabitatBreedingZones(stateAuto.habitats.veneno)[0].id;
    const pM = createPokemonInstance({ speciesId: 42, level: 25, gender: 'M', ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, location: 'pc' }, rng);
    const pF = createPokemonInstance({ speciesId: 42, level: 25, gender: 'F', ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, location: 'pc' }, rng);
    const child = createPokemonInstance({ speciesId: 42, level: 22, gender: 'M', ivs: { hp: 5, atk: 5, def: 5, spa: 5, spd: 5, spe: 5 }, location: 'pc' }, rng);
    stateAuto = { ...stateAuto, pokemon: [pM, pF, child] };
    stateAuto = (assignPokemonToBreedingZone(stateAuto, 'veneno', zId, pM.uid, 'breeder') as { ok: true; state: SaveState }).state;
    stateAuto = (assignPokemonToBreedingZone(stateAuto, 'veneno', zId, pF.uid, 'breeder') as { ok: true; state: SaveState }).state;
    stateAuto = (assignPokemonToBreedingZone(stateAuto, 'veneno', zId, child.uid, 'queue') as { ok: true; state: SaveState }).state;
    stateAuto = (updateBreedingZoneOptions(stateAuto, 'veneno', zId, { autoRelease: true, autoReleaseFinalStageOnly: true }) as { ok: true; state: SaveState }).state;
    const swept = enforceAutoReleaseForBreedingZone(stateAuto, 'veneno', zId);
    expect(swept.state.pokemon.find((p) => p.uid === child.uid)?.location).toBe('habitat');
  });

  it('respeta bloqueo regional en cría: Pichu -> Pikachu en Kanto, Tauros+Ditto 100 % Tauros en Kanto / 50-50 en Johto, Hitmonlee+Ditto 50-50 en Kanto / Tyrogue en Johto', () => {
    const rng = createSeededRng(7304);
    const kantoOnly = [25, 106, 128, 132];
    const johtoUnlocked = getCompletedRegionIds(['kanto']);

    const pikaM = createPokemonInstance({ speciesId: 25, gender: 'M', uid: 'pm' }, rng);
    const pikaF = createPokemonInstance({ speciesId: 25, gender: 'F', uid: 'pf' }, rng);
    const tauros = createPokemonInstance({ speciesId: 128, gender: 'M', uid: 'tau' }, rng);
    const hitmonlee = createPokemonInstance({ speciesId: 106, gender: 'F', uid: 'hl' }, rng);
    const ditto = createPokemonInstance({ speciesId: 132, uid: 'dt' }, rng);

    // 1. Pikachu + Pikachu: en Kanto nace Pikachu (#25); en Johto nace Pichu (#172)
    expect(createEggFromParents(pikaM, pikaF, rng, null, kantoOnly).speciesId).toBe(25);
    expect(createEggFromParents(pikaM, pikaF, rng, null, johtoUnlocked).speciesId).toBe(172);

    // 2. Tauros + Ditto: en Kanto 100 % Tauros (#128); en Johto mezcla Tauros (#128) / Miltank (#241)
    const taurosKantoSpecies = new Set<number>();
    const taurosJohtoSpecies = new Set<number>();
    for (let i = 0; i < 40; i += 1) {
      taurosKantoSpecies.add(createEggFromParents(tauros, ditto, rng, null, kantoOnly).speciesId);
      taurosJohtoSpecies.add(createEggFromParents(tauros, ditto, rng, null, johtoUnlocked).speciesId);
    }
    expect(Array.from(taurosKantoSpecies)).toEqual([128]);
    expect(taurosJohtoSpecies.has(128)).toBe(true);
    expect(taurosJohtoSpecies.has(241)).toBe(true);

    // 3. Hitmonlee + Ditto: en Kanto mezcla al azar Hitmonlee (#106) / Hitmonchan (#107); en Johto 100 % Tyrogue (#236)
    const hitmonKantoSpecies = new Set<number>();
    const hitmonJohtoSpecies = new Set<number>();
    for (let i = 0; i < 40; i += 1) {
      hitmonKantoSpecies.add(createEggFromParents(hitmonlee, ditto, rng, null, kantoOnly).speciesId);
      hitmonJohtoSpecies.add(createEggFromParents(hitmonlee, ditto, rng, null, johtoUnlocked).speciesId);
    }
    expect(hitmonKantoSpecies.has(106)).toBe(true);
    expect(hitmonKantoSpecies.has(107)).toBe(true);
    expect(hitmonKantoSpecies.has(236)).toBe(false);
    expect(Array.from(hitmonJohtoSpecies)).toEqual([236]);
  });

  it('oculta en SafariDex cualquier ? y guía evolutiva de regiones aún bloqueadas', () => {
    const kantoOnly = [25, 42, 133];
    const missingKanto = getObtainableMissingDexEntries(kantoOnly);
    const missingIds = missingKanto.map((e) => e.speciesId);

    // No aparece Pichu (#172), Crobat (#169), Raichu Alola (#10000) ni Espeon/Umbreon (#196/#197)
    expect(missingIds).not.toContain(172);
    expect(missingIds).not.toContain(169);
    expect(missingIds).not.toContain(10000);
    expect(missingIds).not.toContain(196);
    expect(missingIds).not.toContain(197);
    // Sí aparecen Raichu (#26) y las 3 Eeveeluciones de Kanto (#134, #135, #136)
    expect(missingIds).toContain(26);
    expect(missingIds).toContain(134);
    expect(missingIds).toContain(135);
    expect(missingIds).toContain(136);

    // Guía evolutiva de Golbat en Kanto está vacía; en Johto muestra Crobat
    expect(getSpeciesEvolutionGuide(42, kantoOnly)).toHaveLength(0);
    const johtoUnlocked = getCompletedRegionIds(['kanto']);
    expect(getSpeciesEvolutionGuide(42, johtoUnlocked).map((e) => e.targetSpeciesId)).toEqual([169]);
  });
});
