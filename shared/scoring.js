// Formule del torneo condivise tra server (calcolo vero dei punti) e frontend
// (anteprima nel pre-torneo, ordinamento per seeding). Se cambi qualcosa qui,
// cambia ovunque.

/** Valore usato per chi non ha seeding: finisce in fondo. */
const NO_SEEDING = Number.MAX_SAFE_INTEGER;

/**
 * Seeding da usare negli ordinamenti. Chi non ce l'ha (null, undefined o 0)
 * va dopo tutti gli altri.
 * @param {{ seeding?: number | null }} participant
 * @returns {number}
 */
export function seedRank(participant) {
  return participant.seeding && participant.seeding > 0 ? participant.seeding : NO_SEEDING;
}

/**
 * Comparatore per seeding crescente (#1 per primo, senza seeding in fondo).
 * @param {{ seeding?: number | null }} a
 * @param {{ seeding?: number | null }} b
 */
export function bySeeding(a, b) {
  return seedRank(a) - seedRank(b);
}

/**
 * Comparatore per la classifica: più punti prima, a parità decide il seeding.
 * @param {{ points?: number, seeding?: number | null }} a
 * @param {{ points?: number, seeding?: number | null }} b
 */
export function byRanking(a, b) {
  const byPoints = (b.points ?? 0) - (a.points ?? 0);
  return byPoints !== 0 ? byPoints : bySeeding(a, b);
}

/**
 * Punti di una gara intermedia (compresa quella prima della finale).
 * Il primo prende `stations` punti, l'ultimo 1, più un bonus per chi corre
 * nelle serie alte: (seriesCount - serie) × seriesIncrement.
 * Le qualifiche non danno punti.
 * @param {{ position: number, serie: number, stations: number, seriesCount: number, seriesIncrement: number }} args
 * @returns {number}
 */
export function racePoints({ position, serie, stations, seriesCount, seriesIncrement }) {
  return stations - position + 1 + (seriesCount - serie) * seriesIncrement;
}

/**
 * Punti della finale: piazzamento × moltiplicatore della serie (finaleincrement).
 * @param {{ position: number, stations: number, multiplier: number }} args
 * @returns {number}
 */
export function finalePoints({ position, stations, multiplier }) {
  return (stations - position + 1) * multiplier;
}
