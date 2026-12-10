// Regole del torneo: cosa succede quando si conferma una gara.
// Ogni funzione riceve il documento del torneo, lo modifica e lo lascia da
// salvare a chi la chiama (vedi routes.js). Le formule dei punti e
// l'ordinamento per seeding stanno in shared/scoring.js.
//
// Prima delle gare: assignInitialGroups (all'avvio, gironi a scaglioni di seed).
// Sequenza delle gare (la sceglie il frontend, src/lib/races.ts):
//   gara 1            → closeQualifying
//   gare intermedie   → closeIntermediateRace
//   penultima gara    → prepareFinale
//   ultima gara       → closeFinale

import { initialGroups } from "../shared/groups.js";
import { byRanking, finalePoints, racePoints } from "../shared/scoring.js";

const findParticipant = (t, nickname) => t.participants.find((p) => p.nickname === nickname);

/**
 * Gironi della prima gara: seed distribuiti a giro dal più basso, dall'ultimo girone (vedi shared/groups.js).
 * Salva per ognuno girone (nextserie) e posizione nel girone (nextposition).
 */
export function assignInitialGroups(t) {
  initialGroups(t.participants, t.stations).forEach((group, groupIndex) => {
    group.forEach((p, positionIndex) => {
      p.nextserie = groupIndex + 1;
      p.nextposition = positionIndex + 1;
    });
  });
}

/** Punti di una gara intermedia: quelli manuali se impostati, altrimenti la formula. */
function intermediatePoints(t, tr) {
  if (tr.manual === true && tr.manualScore !== null) return tr.manualScore ?? 0;
  return racePoints({
    position: tr.position,
    serie: tr.serie,
    stations: t.stations,
    seriesCount: t.seriesCount,
    seriesIncrement: t.seriesIncrement,
  });
}

/** Chiude la gara: svuota i risultati temporanei, archivia le mappe e passa alla gara dopo. */
function closeRace(t) {
  t.temporaryResults = [];
  t.race += 1;
  t.chosenMaps.push(t.selectedMap);
  t.possibleMaps.push(t.temporaryMaps);
  t.temporaryMaps = [];
  t.selectedMap = "";
}

/**
 * Qualifiche (gara 1). Nessun punto: i giocatori vengono rimescolati nelle serie
 * in base al piazzamento, prima tutti i primi, poi tutti i secondi, e così via.
 * Ogni serie ha `stations` posti; dentro la serie chi entra per primo prende
 * nextposition = stations, l'ultimo 1.
 * A parità di piazzamento conta l'ordine dei risultati temporanei, cioè l'ordine
 * in cui sono state salvate le serie.
 */
export function closeQualifying(t) {
  const results = t.temporaryResults;
  results.sort((a, b) => a.position - b.position); // ordinamento stabile

  const freeSeats = Array(t.seriesCount + 1).fill(t.stations); // posti liberi per serie
  for (const tr of results) {
    const serieIndex = freeSeats.findIndex((seats) => seats > 0);
    tr.nextserie = serieIndex + 1;
    tr.nextposition = freeSeats[serieIndex];
    freeSeats[serieIndex]--;
  }

  for (const tr of results) {
    const p = findParticipant(t, tr.nickname);
    if (!p) continue;
    p.nextserie = tr.nextserie;
    p.nextposition = tr.nextposition;
    p.results.push({
      serie: tr.serie,
      station: tr.station,
      position: tr.position,
      nextposition: tr.nextposition,
      nextserie: tr.nextserie,
      points: 0,
      startingposition: tr.startingposition,
    });
  }

  closeRace(t);
}

/**
 * Gara intermedia: assegna i punti, decide promozioni/retrocessioni e la
 * posizione di partenza nella gara dopo.
 */
export function closeIntermediateRace(t) {
  const { stations, seriesCount, seriesThreshold } = t;

  for (const tr of t.temporaryResults) {
    const p = findParticipant(t, tr.nickname);
    if (!p) continue;
    const currentSerie = p.nextserie;

    // Promozione (i primi `seriesThreshold`) o retrocessione (gli ultimi `seriesThreshold`)
    let newSerie = currentSerie;
    if (tr.position <= seriesThreshold && currentSerie > 1) newSerie = currentSerie - 1;
    else if (tr.position > stations - seriesThreshold && currentSerie < seriesCount) newSerie = currentSerie + 1;

    // Posizione di partenza: di norma inversa al piazzamento (il primo prende `stations`).
    // "Momentum": chi sale dalla Serie B alla A, o scende nell'ultima serie, tiene il piazzamento.
    let newPosition = stations - tr.position + 1;
    if (seriesThreshold > 0) {
      const relegatedIntoLast = currentSerie === seriesCount - 1 && newSerie === seriesCount;
      const promotedIntoFirst = currentSerie === 2 && newSerie === 1;
      if (relegatedIntoLast || promotedIntoFirst) newPosition = tr.position;
    }

    const points = intermediatePoints(t, tr);
    p.results.push({
      serie: tr.serie,
      station: tr.station,
      position: tr.position,
      nextposition: newPosition,
      nextserie: newSerie,
      points,
      manual: tr.manual,
      startingposition: tr.startingposition,
    });
    p.nextserie = newSerie;
    p.nextposition = newPosition;
    p.points += points;
  }

  closeRace(t);
}

/**
 * Penultima gara: assegna i punti come una gara intermedia, poi rifà le serie
 * della finale in base alla classifica generale: i primi `stations` in Serie A,
 * i successivi in Serie B, ecc. Il primo di ogni serie parte con nextposition = stations.
 */
export function prepareFinale(t) {
  for (const tr of t.temporaryResults) {
    const p = findParticipant(t, tr.nickname);
    if (!p) continue;
    const points = intermediatePoints(t, tr);
    p.results.push({
      serie: tr.serie,
      station: tr.station,
      position: tr.position,
      points,
      manual: tr.manual,
      startingposition: tr.startingposition,
    });
    p.points += points;
  }

  const ranking = [...t.participants].sort(byRanking);
  ranking.forEach((p, index) => {
    const serie = Math.floor(index / t.stations) + 1;
    const position = t.stations - (index % t.stations);
    p.nextserie = serie;
    p.nextposition = position;
    const lastResult = p.results[p.results.length - 1];
    if (lastResult) {
      lastResult.nextserie = serie;
      lastResult.nextposition = position;
    }
  });

  closeRace(t);
}

/** Finale: punti = piazzamento × moltiplicatore della serie. Chiude il torneo. */
export function closeFinale(t) {
  for (const tr of t.temporaryResults) {
    const p = findParticipant(t, tr.nickname);
    if (!p) continue;

    const points =
      tr.manual === true && tr.manualScore !== null
        ? (tr.manualScore ?? 0)
        : finalePoints({
            position: tr.position,
            stations: t.stations,
            multiplier: t.finaleincrement?.[tr.serie - 1] || 1,
          });

    p.results.push({
      serie: tr.serie,
      station: tr.station,
      position: tr.position,
      nextposition: 0, // non c'è una gara dopo
      nextserie: 0,
      points,
      manual: tr.manual,
      startingposition: tr.startingposition,
    });
    p.nextserie = 0;
    p.nextposition = 0;
    p.points += points;
  }

  t.participants.sort(byRanking); // la classifica finale resta salvata in ordine
  closeRace(t);
}

/**
 * Piazzamenti di una serie in ordine di postazione. Per i risultati salvati prima
 * che esistesse il campo `station`, la postazione coincide con il piazzamento.
 */
function positionsByStation(results) {
  return [...results].sort((a, b) => (a.station ?? a.position) - (b.station ?? b.position)).map((r) => r.position);
}

/**
 * Torna alla gara precedente: toglie l'ultimo risultato a tutti e lo rimette
 * tra i risultati temporanei, così la gara si può correggere e riconfermare.
 */
export function rewindRace(t) {
  t.race -= 1;

  const restored = [];
  for (const p of t.participants) {
    const last = p.results.pop();
    if (!last) continue;
    restored.push({
      nickname: p.nickname,
      serie: last.serie,
      station: last.station,
      position: last.position,
      manual: last.manual,
      manualScore: last.points,
      startingposition: last.startingposition,
      nextposition: p.nextposition,
      nextserie: p.nextserie,
    });
    p.nextserie = last.serie;
    p.nextposition = last.startingposition;
    p.points -= last.points;
  }
  t.temporaryResults = restored;

  // Le console tornano allo stato dopo l'ultima serie della gara ripristinata
  const lastSerie = Math.max(0, ...restored.map((r) => r.serie));
  t.stationsPositions = positionsByStation(restored.filter((r) => r.serie === lastSerie));

  t.temporaryMaps = t.possibleMaps.pop() ?? [];
  t.selectedMap = t.chosenMaps.pop() ?? "";
}
