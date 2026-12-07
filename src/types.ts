// Tipi condivisi dal frontend. Rispecchiano lo schema in server/models/Tournament.js.

/** Ordine delle tier: Facile → Adlitam hanno una probabilità, Ban no. */
export type TierName = "Facile" | "Normale" | "Difficile" | "Goat" | "Adlitam" | "Ban";

/** Immagine di una mappa. `alt` è il nome del file ed è l'identificativo usato ovunque. */
export interface MapImage {
  id: number;
  src: string;
  alt: string;
}

/** Una riga della tier list salvata nel torneo. */
export interface TierMatrixRow {
  tierName: string;
  probQualifica: number;
  probInterna: number;
  probFinale: number;
  mapNames: string[];
}

/** Contenuto del codice tier list (compresso con pako e codificato in Base64). */
export interface TierlistPayload {
  tiers: Record<string, MapImage[]>;
  charts: number[][]; // [Qualifica, Interna, Finale] × [Facile, Normale, Difficile, Goat, Adlitam]
  visiblePoints: boolean[][];
  timestamp?: number;
}

export interface RaceResult {
  serie: number;
  station?: number;
  position: number;
  startingposition?: number;
  nextserie?: number;
  nextposition?: number;
  points: number;
  manual?: boolean;
}

export interface Participant {
  name: string;
  nickname: string;
  seeding: number | null;
  nextserie: number;
  nextposition: number;
  points: number;
  results: RaceResult[];
}

export interface TemporaryResult {
  nickname: string;
  serie: number;
  station?: number;
  position: number;
  startingposition: number;
  manual: boolean;
  manualScore: number | null;
}

export interface Tournament {
  code: string;
  name: string;
  date: string;
  totalPlayers: number;
  stations: number;
  maxraces: number;
  participants: Participant[];
  started: boolean;
  reviewed: boolean;
  race: number;
  seriesCount: number;
  seriesIncrement: number;
  seriesThreshold: number;
  finaleincrement: number[];
  temporaryResults: TemporaryResult[];
  stationsPositions: number[];
  tierList: TierMatrixRow[];
  tierCode: string;
  temporaryMaps: string[];
  selectedMap: string;
  chosenMaps: string[];
  possibleMaps: string[][];
}
