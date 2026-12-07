// Estrazione delle 4 mappe proposte per ogni gara, in base alla tier list del torneo.
import type { TierMatrixRow } from "@/types";

const MAPS_PER_RACE = 4;

/** Peso di una tier nella gara: probQualifica in gara 1, probFinale nell'ultima, probInterna nelle altre. */
export function tierWeight(tier: TierMatrixRow, race: number, maxraces: number): number {
  if (race === 1) return tier.probQualifica;
  if (race === maxraces) return tier.probFinale;
  return tier.probInterna;
}

/** Toglie e restituisce un elemento a caso. */
function takeRandom<T>(list: T[]): T {
  return list.splice(Math.floor(Math.random() * list.length), 1)[0];
}

/**
 * Estrae le mappe della gara, escluse quelle già giocate:
 * 1. sceglie una tier a caso in proporzione al suo peso per questa fase,
 *    poi una mappa a caso di quella tier;
 * 2. se le tier con peso restano senza mappe, pesca dal Ban;
 * 3. se finisce anche il Ban, pesca tra tutte le mappe rimaste, così il torneo non si blocca.
 */
export function drawMaps(tierList: TierMatrixRow[], race: number, maxraces: number, playedMaps: string[]): string[] {
  const played = new Set(playedMaps);
  const pools = tierList.map((tier) => ({
    isBan: tier.tierName === "Ban",
    weight: tier.tierName === "Ban" ? 0 : tierWeight(tier, race, maxraces),
    maps: (tier.mapNames ?? []).filter((name) => !played.has(name)),
  }));
  const drawn: string[] = [];

  // 1. Estrazione pesata
  while (drawn.length < MAPS_PER_RACE) {
    const candidates = pools.filter((pool) => pool.weight > 0 && pool.maps.length > 0);
    const totalWeight = candidates.reduce((sum, pool) => sum + pool.weight, 0);
    if (totalWeight === 0) break;

    let ticket = Math.random() * totalWeight;
    const chosen = candidates.find((pool) => (ticket -= pool.weight) < 0) ?? candidates[candidates.length - 1];
    drawn.push(takeRandom(chosen.maps));
  }

  // 2. e 3. Riserve: prima il Ban, poi qualunque mappa rimasta
  const reserves = [pools.filter((pool) => pool.isBan), pools.filter((pool) => !pool.isBan)];
  for (const reserve of reserves) {
    const maps = reserve.flatMap((pool) => pool.maps);
    while (drawn.length < MAPS_PER_RACE && maps.length > 0) drawn.push(takeRandom(maps));
  }

  return drawn;
}
