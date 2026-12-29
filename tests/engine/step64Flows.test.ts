import { describe, expect, it } from 'vitest';
import { getRegionSpecies, type RegionId } from '../../src/data/regions';
import {
  assignFamilyToBreedingZone,
  createPokemonInstance,
  createSeededRng,
  executeBulkSendPcToHabitats,
  getFamilyMissingDexInfo,
  getHabitatBreedingZones,
  getObtainableMissingDexEntries,
  previewBulkSendPcToHabitats,
  resetBreedingZoneOptionsToInherited,
  resolveEffectiveZoneSettings,
  setBreedingZoneEquippedItem,
  updateBreedingZoneOptions,
  updateGlobalBreedingSettings,
  updateHabitatBreedingSettingsOverride,
  vacateBreedingZone,
} from '../../src/engine';
import { createInitialSaveState } from '../../src/persistence/localSaveRepository';
import type { SaveState } from '../../src/types';

function makeUnlockedState(): SaveState {
  const base = createInitialSaveState();
  return {
    ...base,
    habitats: {
      ...base.habitats,
      bicho: { ...base.habitats.bicho, unlocked: true, capacity: 6 },
      planta: { ...base.habitats.planta, unlocked: true, capacity: 6 },
      fuego: { ...base.habitats.fuego, unlocked: true, capacity: 6 },
    },
    habitatOrder: ['bicho', 'planta', 'fuego'],
  };
}

describe('Paso 64.0 — Settings en cascada, Dex obtenibles (?) y flujos PC ↔ Cría ↔ Hábitats', () => {
  it('resuelve herencia Global → Hábitat → Zona y preserva zonas legacy personalizadas', () => {
    let state = makeUnlockedState();
    const zoneId = getHabitatBreedingZones(state.habitats.planta)[0].id;

    // 1. Por defecto hereda de Global
    expect(
      resolveEffectiveZoneSettings(state, 'planta', getHabitatBreedingZones(state.habitats.planta)[0]),
    ).toMatchObject({
      source: 'global',
      settings: { autoRelease: false, autoReplaceBreeders: false },
    });

    // 2. Actualizar Global se propaga a la zona heredada
    state = updateGlobalBreedingSettings(state, {
      autoRelease: true,
      autoReleaseFinalStageOnly: true,
    });
    expect(
      resolveEffectiveZoneSettings(state, 'planta', getHabitatBreedingZones(state.habitats.planta)[0]),
    ).toMatchObject({
      source: 'global',
      settings: { autoRelease: true, autoReleaseFinalStageOnly: true },
    });

    // 3. Override por Hábitat anula Global para las zonas heredadas de ese hábitat
    state = updateHabitatBreedingSettingsOverride(state, 'planta', {
      autoRelease: true,
      autoReleaseFinalStageOnly: false,
      autoReplaceBreeders: true,
    });
    expect(
      resolveEffectiveZoneSettings(state, 'planta', getHabitatBreedingZones(state.habitats.planta)[0]),
    ).toMatchObject({
      source: 'habitat',
      settings: { autoRelease: true, autoReleaseFinalStageOnly: false, autoReplaceBreeders: true },
    });

    // 4. Override por Zona anula Hábitat y puede restablecerse
    const customRes = updateBreedingZoneOptions(state, 'planta', zoneId, {
      autoRelease: false,
    });
    expect(customRes.ok).toBe(true);
    if (!customRes.ok) return;
    state = customRes.state;
    expect(
      resolveEffectiveZoneSettings(state, 'planta', getHabitatBreedingZones(state.habitats.planta)[0]),
    ).toMatchObject({
      source: 'zone',
      settings: { autoRelease: false, autoReplaceBreeders: true },
    });

    const resetRes = resetBreedingZoneOptionsToInherited(state, 'planta', zoneId);
    expect(resetRes.ok).toBe(true);
    if (!resetRes.ok) return;
    state = resetRes.state;
    expect(
      resolveEffectiveZoneSettings(state, 'planta', getHabitatBreedingZones(state.habitats.planta)[0]),
    ).toMatchObject({
      source: 'habitat',
      settings: { autoRelease: true, autoReplaceBreeders: true },
    });
  });

  it('muestra (?) respetando el bloqueo regional para Pikachu (1 en Kanto, +Pichu en Johto, +Raichu Alola en Alola) y 1 salto para Caterpie', () => {
    // En Kanto solo aparece Raichu (#26), ocultando Pichu (Johto) y Raichu Alola (Alola)
    const pikachuKanto = getObtainableMissingDexEntries([25]);
    expect(pikachuKanto.map((e) => e.speciesId)).toEqual([26]);

    // Con Kanto completa (Johto desbloqueada), aparece Pichu (#172) por cría de Pikachu
    const kantoIds = getRegionSpecies('kanto').map((s) => s.id);
    const johtoMissing = getObtainableMissingDexEntries(kantoIds);
    const pichuEntry = johtoMissing.find((e) => e.speciesId === 172);
    expect(pichuEntry?.kind).toBe('breeding');
    expect(pichuEntry?.hintLabel).toContain('Pikachu');
    expect(pichuEntry?.hintLabel).not.toContain('Pichu');

    // Con Alola desbloqueada (Kanto..Kalos 100 % completas), aparece Raichu Alola (#10000)
    const preAlolaRegions: RegionId[] = ['kanto', 'johto', 'hoenn', 'sinnoh', 'teselia', 'kalos'];
    const preAlolaIds = preAlolaRegions.flatMap((r) => getRegionSpecies(r).map((s) => s.id));
    const alolaMissing = getObtainableMissingDexEntries(preAlolaIds);
    const raichuAlolaEntry = alolaMissing.find((e) => e.speciesId === 10000);
    expect(raichuAlolaEntry?.kind).toBe('evolution');
    expect(raichuAlolaEntry?.hintLabel).toContain('Pikachu');
    expect(raichuAlolaEntry?.hintLabel).not.toContain('Raichu');

    // Con solo Caterpie (#10), aparece Metapod (#11) pero no Butterfree (#12)
    const caterpieMissing = getObtainableMissingDexEntries([10]);
    expect(caterpieMissing.map((e) => e.speciesId)).toEqual([11]);
  });

  it('detecta líneas evolutivas faltantes en Dex y evoluciones específicas por hábitat respetando bloqueo regional', () => {
    // Línea Bulbasaur completa (#1, #2, #3)
    expect(getFamilyMissingDexInfo(3, [1, 2, 3], 'planta')).toEqual({
      missingCount: 0,
      hasHabitatSpecificMissing: false,
    });
    // Solo Bellsprout (#69) → faltan #70 y #71
    expect(getFamilyMissingDexInfo(71, [69], 'planta')).toEqual({
      missingCount: 2,
      hasHabitatSpecificMissing: false,
    });
    // Solo Pikachu (#25) en Kanto → falta solo Raichu (#26); Raichu Alola aún está bloqueado
    const pikaPsyKanto = getFamilyMissingDexInfo(25, [25], 'psiquico');
    expect(pikaPsyKanto.missingCount).toBe(1);
    expect(pikaPsyKanto.hasHabitatSpecificMissing).toBe(false);

    // Con Alola desbloqueada (Kanto..Kalos completas), en Psíquico falta Raichu Alola (#10000)
    const preAlolaRegions: RegionId[] = ['kanto', 'johto', 'hoenn', 'sinnoh', 'teselia', 'kalos'];
    const preAlolaIds = preAlolaRegions.flatMap((r) => getRegionSpecies(r).map((s) => s.id));
    const pikaPsyAlola = getFamilyMissingDexInfo(25, preAlolaIds, 'psiquico');
    expect(pikaPsyAlola.missingCount).toBe(1);
    expect(pikaPsyAlola.hasHabitatSpecificMissing).toBe(true);
  });

  it('asigna familia en modo mejor pareja + excedentes a cola y libera zona ocupada devolviendo objetos', () => {
    const rng = createSeededRng(6401);
    let state = makeUnlockedState();
    const zoneId = getHabitatBreedingZones(state.habitats.planta)[0].id;

    // Creamos 4 Bulbasaur (#1) en PC: 2 machos y 2 hembras
    const mons = [
      { ...createPokemonInstance({ speciesId: 1, level: 5, location: 'pc' }, rng), gender: 'M' as const },
      { ...createPokemonInstance({ speciesId: 1, level: 5, location: 'pc' }, rng), gender: 'F' as const },
      { ...createPokemonInstance({ speciesId: 1, level: 5, location: 'pc' }, rng), gender: 'M' as const },
      { ...createPokemonInstance({ speciesId: 1, level: 5, location: 'pc' }, rng), gender: 'F' as const },
    ];
    state = {
      ...state,
      pokemon: mons,
      unlockedItems: ['lazo_destino'],
      ownedZoneItems: { lazo_destino: 1 },
    };

    const assigned = assignFamilyToBreedingZone(state, 'planta', zoneId, 3, {
      mode: 'best_pair',
      overflowAction: 'to_queue',
    });
    expect(assigned.ok).toBe(true);
    if (!assigned.ok) return;
    expect(assigned.state.assignedBreeders).toBe(2);
    expect(assigned.state.assignedQueue).toBe(2);
    state = assigned.state.state;

    // Equipamos Lazo Destino y luego desalojamos la zona
    const equipped = setBreedingZoneEquippedItem(state, 'planta', zoneId, 'lazo_destino', 'special');
    expect(equipped.ok).toBe(true);
    if (!equipped.ok) return;
    state = equipped.state;

    const vacated = vacateBreedingZone(state, 'planta', zoneId);
    expect(vacated.ok).toBe(true);
    if (!vacated.ok) return;
    const zAfter = getHabitatBreedingZones(vacated.state.habitats.planta)[0];
    expect(zAfter.groupId).toBeNull();
    expect(zAfter.equippedSpecialItemId).toBeNull();
    expect(vacated.state.pokemon.every((p) => p.location === 'pc')).toBe(true);

    // Completar con Ditto cuando solo hay un género o especie sin pareja
    const soloMale = {
      ...createPokemonInstance({ speciesId: 1, level: 5, location: 'pc' }, rng),
      gender: 'M' as const,
    };
    const ditto = createPokemonInstance({ speciesId: 132, level: 5, location: 'pc' }, rng);
    const stateSolo: SaveState = {
      ...vacated.state,
      pokemon: [soloMale, ditto],
    };
    const withDitto = assignFamilyToBreedingZone(stateSolo, 'planta', zoneId, 3, {
      mode: 'pair_with_ditto',
      overflowAction: 'leave_pc',
    });
    expect(withDitto.ok).toBe(true);
    if (!withDitto.ok) return;
    expect(withDitto.state.assignedBreeders).toBe(2);
    const zDitto = getHabitatBreedingZones(withDitto.state.state.habitats.planta)[0];
    expect(zDitto.breederUids).toEqual([soloMale.uid, ditto.uid]);
  });

  it('preview/execute de envío masivo protege Top 2 por género, Ditto y separa Shinies sobrantes', () => {
    const rng = createSeededRng(6402);
    let state = makeUnlockedState();

    // 3 Bulbasaur ♂ (uno de ellos Shiny sobrante con peores IVs) + 1 Bulbasaur ♀ + 1 Ditto
    const bestMale = {
      ...createPokemonInstance({ speciesId: 1, level: 10, location: 'pc' }, rng),
      gender: 'M' as const,
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      isShiny: false,
    };
    const normalExtraMale = {
      ...createPokemonInstance({ speciesId: 1, level: 5, location: 'pc' }, rng),
      gender: 'M' as const,
      ivs: { hp: 10, atk: 10, def: 10, spa: 10, spd: 10, spe: 10 },
      isShiny: false,
    };
    const shinyExtraMale = {
      ...createPokemonInstance({ speciesId: 1, level: 5, location: 'pc' }, rng),
      gender: 'M' as const,
      ivs: { hp: 5, atk: 5, def: 5, spa: 5, spd: 5, spe: 5 },
      isShiny: true,
    };
    const bestFemale = {
      ...createPokemonInstance({ speciesId: 1, level: 10, location: 'pc' }, rng),
      gender: 'F' as const,
      isShiny: false,
    };
    const ditto = createPokemonInstance({ speciesId: 132, level: 5, location: 'pc' }, rng);

    state = {
      ...state,
      pokemon: [bestMale, normalExtraMale, shinyExtraMale, bestFemale, ditto],
    };

    const preview = previewBulkSendPcToHabitats(state);
    expect(preview.protectedCount).toBe(3); // bestMale, bestFemale, ditto
    expect(preview.normalCandidates.map((c) => c.uid)).toEqual([normalExtraMale.uid]);
    expect(preview.specialCandidates.map((c) => c.uid)).toEqual([shinyExtraMale.uid]);

    // Ejecutando sin aprobar el Shiny: solo mueve el normalExtraMale
    const execRes = executeBulkSendPcToHabitats(state, []);
    expect(execRes.ok).toBe(true);
    if (!execRes.ok) return;
    expect(execRes.state.movedCount).toBe(1);
    const shinyAfter = execRes.state.state.pokemon.find((p) => p.uid === shinyExtraMale.uid);
    const normalAfter = execRes.state.state.pokemon.find((p) => p.uid === normalExtraMale.uid);
    expect(shinyAfter?.location).toBe('pc');
    expect(normalAfter?.location).toBe('habitat');
    expect(normalAfter?.habitatId).toBe('planta');
  });
});
