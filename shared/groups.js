// Gironi della prima gara (qualifiche). Il server li calcola all'avvio del torneo
// e li salva; nel pre-torneo si possono poi scambiare i giocatori a mano.
import { bySeeding } from "./scoring.js";

/**
 * Divide i partecipanti nei gironi della prima gara.
 *
 * I gironi sono ceil(giocatori / postazioni). I giocatori vengono distribuiti
 * a giro partendo dal seed più basso e dall'ultimo girone, ripartendo ogni volta
 * dall'ultimo: con 32 giocatori e 4 gironi, seed 32 → D, 31 → C, 30 → B, 29 → A,
 * 28 → D... Chi non ha seed conta come il più basso di tutti.
 *
 * Così ogni scaglione di seed (tanti scaglioni quanti i gironi) è spartito in parti
 * uguali tra i gironi: nell'esempio ogni girone ha 2 seed tra 1-8, 2 tra 9-16,
 * 2 tra 17-24 e 2 tra 25-32.
 *
 * Dentro ogni girone l'ordine (= posizione di partenza delle qualifiche) va dal
 * seed più basso al più alto: i più forti partono nelle posizioni più in basso.
 * Nell'esempio il girone A è 29, 25, 21, 17, 13, 9, 5, 1 e il girone D
 * 32, 28, 24, 20, 16, 12, 8, 4.
 * Quando i numeri non si dividono esattamente gli ultimi gironi hanno un giocatore
 * in più, e nessuno supera le postazioni.
 * @template {{ seeding?: number | null }} T
 * @param {T[]} participants
 * @param {number} stations
 * @returns {T[][]}
 */
export function initialGroups(participants, stations) {
  const fromLowestSeed = [...participants].sort(bySeeding).reverse();
  const groupCount = Math.ceil(fromLowestSeed.length / stations);
  /** @type {T[][]} */
  const groups = Array.from({ length: groupCount }, () => []);
  fromLowestSeed.forEach((participant, index) => groups[groupCount - 1 - (index % groupCount)].push(participant));
  return groups;
}
