// Logica delle gare lato frontend: fasi del torneo, composizione delle serie
// e postazione in cui siede ogni giocatore. Le regole di punti e promozioni
// stanno nel server (server/raceLogic.js).
import type { RaceStep } from "./api";
import type { Participant, TemporaryResult, Tournament } from "@/types";

/* ----------------------------- Fasi ----------------------------- */

/** Endpoint che conferma la gara corrente. L'ordine dei controlli conta. */
export function nextStep(race: number, maxraces: number): RaceStep {
  if (race === maxraces) return "finale";
  if (race === 1) return "qualify";
  if (race === maxraces - 1) return "finale-preparation";
  return "next-race";
}

export function nextButtonLabel(race: number, maxraces: number): string {
  if (race === maxraces - 1) return "🏆 Vai alla Finale";
  if (race === maxraces) return "✅ Termina Torneo";
  if (race > maxraces) return "✅ Torneo Terminato";
  return "⏭ Prossima Gara";
}

/** Nome della gara per l'intestazione. */
export function raceLabel(race: number, maxraces: number): string {
  if (race > maxraces) return "Terminato";
  if (race === 1) return "Qualifiche";
  if (race === maxraces) return "Finale";
  return `${race} / ${maxraces}`;
}

export const isFinished = (t: Tournament) => t.race > t.maxraces;

/** 0 → "A", 1 → "B", ... */
export const serieLetter = (index: number) => String.fromCharCode(65 + index);

/* ----------------------------- Serie ----------------------------- */

/**
 * Gironi del pre-torneo come salvati nel torneo: per girone (nextserie) e posizione
 * (nextposition). null se non sono validi (torneo avviato con la versione
 * precedente, che non li salvava): vanno ridistribuiti.
 */
export function preTournamentGroups(participants: Participant[], stations: number): Participant[][] | null {
  const groupCount = Math.ceil(participants.length / stations);
  const groups: Participant[][] = Array.from({ length: groupCount }, () => []);
  const slots = new Set<string>();
  for (const p of participants) {
    const slot = `${p.nextserie}-${p.nextposition}`;
    if (p.nextserie < 1 || p.nextserie > groupCount || slots.has(slot)) return null;
    slots.add(slot);
    groups[p.nextserie - 1].push(p);
  }
  if (groups.some((group) => group.length === 0 || group.length > stations)) return null;
  return groups.map((group) => [...group].sort((a, b) => a.nextposition - b.nextposition));
}

/** Giocatore in una serie della gara in corso, con il risultato che si sta inserendo. */
export interface SeriesPlayer extends Participant {
  currentPosition: number | "";
  isManualScore: boolean;
  manualScore: number | null;
}

/**
 * Fa sedere i giocatori di una serie alle postazioni. `stationsPositions` dice
 * come è arrivato chi c'era prima a ogni postazione: alla postazione k siede chi
 * ha nextposition uguale al piazzamento fatto lì nella serie precedente.
 * Chi non trova posto così (succede quando le serie hanno dimensioni diverse)
 * va nelle postazioni rimaste, in ordine di nextposition: nessuno resta fuori.
 */
export function seatByStations<T extends { nextposition: number }>(players: T[], stationsPositions: number[]): T[] {
  const remaining = [...players];
  const seated: T[] = [];
  for (const arrival of stationsPositions) {
    const index = remaining.findIndex((p) => p.nextposition === arrival);
    if (index !== -1) seated.push(...remaining.splice(index, 1));
  }
  return [...seated, ...sortByNextPosition(remaining)];
}

/** Ordine "senza console" (Salta riordino): per nextposition crescente. */
export function sortByNextPosition<T extends { nextposition: number }>(players: T[]): T[] {
  return [...players].sort((a, b) => (a.nextposition ?? 9999) - (b.nextposition ?? 9999));
}

/** Piazzamenti di una serie in ordine di postazione (= ordine della lista). */
export const positionsTaken = (group: SeriesPlayer[]) => group.map((p) => Number(p.currentPosition));

/** Risultati temporanei di una serie, pronti da salvare. La postazione è la riga. */
export function groupResults(group: SeriesPlayer[], serieIndex: number): TemporaryResult[] {
  return group.map((p, row) => ({
    nickname: p.nickname,
    serie: serieIndex + 1,
    station: row + 1,
    position: Number(p.currentPosition),
    manual: p.isManualScore,
    manualScore: p.isManualScore ? (p.manualScore ?? 0) : null,
    startingposition: p.nextposition || 0,
  }));
}

/**
 * Serie della gara in corso, ricostruite dal torneo salvato.
 * - Serie già salvate: nell'ordine di postazione in cui hanno corso.
 * - Serie da giocare: sedute in base a come è finita la serie precedente
 *   (o, per la prima, all'ultima serie della gara prima: stationsPositions).
 */
export function buildRaceGroups(t: Tournament): { groups: SeriesPlayer[][]; savedGroups: number[] } {
  const initialStations =
    t.stationsPositions?.length > 0 ? t.stationsPositions : Array.from({ length: t.stations }, (_, i) => i + 1);
  const serieCount = Math.max(0, ...t.participants.map((p) => p.nextserie || 1));

  const groups: SeriesPlayer[][] = [];
  const savedGroups: number[] = [];
  let stationsBefore = initialStations;

  for (let serie = 1; serie <= serieCount; serie++) {
    const results = t.temporaryResults.filter((r) => r.serie === serie);
    const resultOf = (p: Participant) => results.find((r) => r.nickname === p.nickname);

    const players: SeriesPlayer[] = t.participants
      .filter((p) => (p.nextserie || 1) === serie)
      .map((p) => {
        const tr = resultOf(p);
        return {
          ...p,
          currentPosition: tr?.position ?? "",
          isManualScore: tr?.manual ?? false,
          manualScore: tr?.manualScore ?? null,
        };
      });

    const saved = players.length > 0 && players.every((p) => p.currentPosition !== "");
    const knownStations = saved && players.every((p) => resultOf(p)?.station);

    const group = knownStations
      ? [...players].sort((a, b) => resultOf(a)!.station! - resultOf(b)!.station!)
      : seatByStations(players, stationsBefore);

    groups.push(group);
    if (saved) savedGroups.push(serie - 1);
    // Risultati senza postazione (salvati con la versione precedente): si usa lo stato salvato
    stationsBefore = knownStations ? positionsTaken(group) : initialStations;
  }

  return { groups, savedGroups };
}
