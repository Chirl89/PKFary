import { getSpeciesById, SPECIES_LIST } from '../data/speciesCatalog';
import {
  NATURES,
  type Egg,
  type EggShopOffer,
  type EggShopState,
  type GrowthTier,
  type HabitatId,
  type SaveState,
  type Species,
} from '../types';
import {
  BASE_SHINY_CHANCE,
  EGG_SHOP_MANUAL_REFRESH_COST,
  EGG_SHOP_REFRESH_SECONDS,
  EGG_SHOP_SIZE,
  INCUBATION_SECONDS,
  type ActionResult,
} from './constants';
import { getCompatibleHabitatIds } from './habitatEngine';
import { getMaxShopIncubators, getShopEggs } from './incubationEngine';
import { rollGender, rollRandomIvs } from './pokemonFactory';
import { defaultRng, generateUid, pickRandom, type Rng } from './rng';

const EGG_SHOP_PRICE_BY_TIER: Readonly<Record<GrowthTier, number>> = {
  fast: 2500,
  normal: 5000,
  slow: 9500,
  special: 16000,
  legendary: 50000,
};

function getEligibleShopSpecies(state: SaveState): Species[] {
  const unlockedHabitatIds = new Set<HabitatId>(
    (Object.keys(state.habitats) as HabitatId[]).filter(
      (id) => state.habitats[id].unlocked,
    ),
  );

  const compatible = SPECIES_LIST.filter((species) => {
    if (species.id !== species.baseStageId) return false;
    if (species.isLegendary || species.isDitto) return false;
    if (unlockedHabitatIds.size === 0) return true;
    return getCompatibleHabitatIds(species).some((hId) => unlockedHabitatIds.has(hId));
  });

  if (compatible.length > 0) {
    return compatible;
  }

  return SPECIES_LIST.filter(
    (s) => s.id === s.baseStageId && !s.isLegendary && !s.isDitto,
  );
}

export function generateEggShopOffers(
  state: SaveState,
  rng: Rng = defaultRng,
): EggShopOffer[] {
  const eligible = getEligibleShopSpecies(state);
  if (eligible.length === 0) return [];

  const discoveredSet = new Set(state.discoveredSpeciesIds);
  const undiscovered = eligible.filter((s) => !discoveredSet.has(s.id));
  const offers: EggShopOffer[] = [];
  const chosenIds = new Set<number>();

  for (let i = 0; i < EGG_SHOP_SIZE; i += 1) {
    // Los 2 primeros huecos priorizan especies aún no descubiertas para premiar deducir por color
    const preferUndiscovered = i < 2 && undiscovered.length > 0;
    const pool = preferUndiscovered ? undiscovered : eligible;
    const nonDuplicatePool = pool.filter((s) => !chosenIds.has(s.id));
    const finalPool = nonDuplicatePool.length > 0 ? nonDuplicatePool : pool;
    const species = pickRandom(rng, finalPool);
    chosenIds.add(species.id);

    offers.push({
      id: generateUid(rng, 'offer'),
      speciesId: species.id,
      priceMoney: EGG_SHOP_PRICE_BY_TIER[species.growthTier],
      priceSpecialPoints: 0,
      tier: species.growthTier,
      primaryType: species.types[0],
      secondaryType: species.types[1] ?? null,
      purchased: false,
    });
  }

  return offers;
}

export function createEggShopState(
  state: SaveState,
  rng: Rng = defaultRng,
): EggShopState {
  return {
    offers: generateEggShopOffers(state, rng),
    refreshSecondsRemaining: EGG_SHOP_REFRESH_SECONDS,
  };
}

export function ensureEggShopState(
  state: SaveState,
  rng: Rng = defaultRng,
): EggShopState {
  if (state.eggShop && state.eggShop.offers.length > 0) {
    return state.eggShop;
  }
  return createEggShopState(state, rng);
}

export function processEggShopTick(
  state: SaveState,
  dtSeconds: number,
  rng: Rng = defaultRng,
): SaveState {
  if (!state.eggShop || state.eggShop.offers.length === 0) {
    return {
      ...state,
      eggShop: createEggShopState(state, rng),
    };
  }

  if (dtSeconds <= 0) return state;

  const remaining = state.eggShop.refreshSecondsRemaining - dtSeconds;
  if (remaining <= 0) {
    return {
      ...state,
      eggShop: createEggShopState(state, rng),
    };
  }

  return {
    ...state,
    eggShop: {
      ...state.eggShop,
      refreshSecondsRemaining: remaining,
    },
  };
}

export function buyEggFromShop(
  state: SaveState,
  offerId: string,
  rng: Rng = defaultRng,
): ActionResult<SaveState> {
  const shop = state.eggShop;
  if (!shop) {
    return { ok: false, error: 'La Tienda de Huevos aún no tiene existencias.' };
  }

  const offer = shop.offers.find((o) => o.id === offerId);
  if (!offer) {
    return { ok: false, error: 'Ese huevo ya no está disponible en la tienda.' };
  }

  if (offer.purchased) {
    return { ok: false, error: 'Ya has comprado este huevo.' };
  }

  const maxShopIncubators = getMaxShopIncubators(state);
  const currentShopEggs = getShopEggs(state).length;
  if (currentShopEggs >= maxShopIncubators) {
    return {
      ok: false,
      error: `La incubadora de tienda está ocupada (${currentShopEggs}/${maxShopIncubators}). Espera a que eclosione para comprar otro huevo.`,
    };
  }

  if (state.money < offer.priceMoney) {
    return {
      ok: false,
      error: `Saldo insuficiente (cuesta ${offer.priceMoney} ₽, disponible ${Math.floor(state.money)} ₽).`,
    };
  }

  if (state.specialPoints < offer.priceSpecialPoints) {
    return {
      ok: false,
      error: `Puntos Especiales insuficientes (cuesta ${offer.priceSpecialPoints} PE).`,
    };
  }

  const species = getSpeciesById(offer.speciesId);
  if (!species) {
    return { ok: false, error: `Especie de huevo desconocida: #${offer.speciesId}.` };
  }

  const totalTicks = INCUBATION_SECONDS[species.growthTier];
  const egg: Egg = {
    uid: generateUid(rng, 'shop_egg'),
    speciesId: species.id,
    ivs: rollRandomIvs(rng, 4, 31),
    nature: pickRandom(rng, NATURES),
    ability: pickRandom(rng, species.abilities),
    gender: rollGender(species, rng),
    isShiny: rng.next() < BASE_SHINY_CHANCE,
    ticksRemaining: totalTicks,
    totalTicks,
    source: 'shop',
    isLegendary: species.isLegendary,
  };

  return {
    ok: true,
    state: {
      ...state,
      money: state.money - offer.priceMoney,
      specialPoints: state.specialPoints - offer.priceSpecialPoints,
      eggs: [...state.eggs, egg],
      eggShop: {
        ...shop,
        offers: shop.offers.map((o) =>
          o.id === offerId ? { ...o, purchased: true } : o,
        ),
      },
    },
  };
}

export function refreshEggShop(
  state: SaveState,
  rng: Rng = defaultRng,
): ActionResult<SaveState> {
  if (state.money < EGG_SHOP_MANUAL_REFRESH_COST) {
    return {
      ok: false,
      error: `Necesitas ${EGG_SHOP_MANUAL_REFRESH_COST} ₽ para renovar la Tienda de Huevos.`,
    };
  }

  return {
    ok: true,
    state: {
      ...state,
      money: state.money - EGG_SHOP_MANUAL_REFRESH_COST,
      eggShop: createEggShopState(state, rng),
    },
  };
}
