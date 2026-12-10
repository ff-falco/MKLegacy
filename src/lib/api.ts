// Chiamate al backend (server/routes.js). Ogni modifica restituisce il torneo aggiornato.
import axios from "axios";
import type { TemporaryResult, Tournament } from "@/types";

const http = axios.create({ baseURL: `${import.meta.env.VITE_API_URL}/api/tournament` });

const data = <T>(request: Promise<{ data: T }>) => request.then((res) => res.data);

/** Endpoint che chiudono la gara corrente (vedi nextStep in races.ts). */
export type RaceStep = "qualify" | "next-race" | "finale-preparation" | "finale";

export interface NewTournament {
  code: string;
  name: string;
  date: string;
  totalPlayers: number;
  stations: number;
  maxraces: number;
  seriescount: number;
  startingpositions: number[];
  tierCode: string;
  tierList: Tournament["tierList"];
}

export const api = {
  create: (tournament: NewTournament) => data(http.post<Tournament>("", tournament)),
  get: (code: string) => data(http.get<Tournament>(`/${code}`)),
  remove: (code: string) => http.delete(`/${code}`),

  join: (code: string, player: { name: string; nickname: string; seeding?: number }) =>
    data(http.post<Tournament>(`/${code}/join`, player)),
  setSeeding: (code: string, nickname: string, seeding: number | null) =>
    data(http.post<Tournament>(`/${code}/seed`, { nickname, seeding })),
  leave: (code: string, nickname: string) => data(http.post<Tournament>(`/${code}/leave`, { nickname })),
  replaceParticipants: (code: string, participants: { name: string; nickname: string; seeding: number | null }[]) =>
    data(http.put<Tournament>(`/${code}/participants`, { participants })),

  start: (code: string) => data(http.patch<Tournament>(`/${code}/start`)),
  distribute: (code: string) => data(http.post<Tournament>(`/${code}/distribute`)),
  swap: (code: string, nicknameA: string, nicknameB: string) =>
    data(http.patch<Tournament>(`/${code}/swap`, { nicknames: [nicknameA, nicknameB] })),
  review: (
    code: string,
    body: {
      groups: { nickname: string }[][];
      seriesIncrement: number;
      seriesThreshold: number;
      finaleincrement: number[];
    },
  ) => data(http.patch<Tournament>(`/${code}/review`, body)),

  saveTemporaryResults: (code: string, temporaryResults: TemporaryResult[], positionsTaken?: number[]) =>
    data(http.post<Tournament>(`/${code}/temporary-results`, { temporaryResults, positionsTaken })),
  saveTemporaryMaps: (code: string, temporaryMaps: string[]) =>
    data(http.post<Tournament>(`/${code}/temporary-maps`, { temporaryMaps })),
  selectMap: (code: string, selectedMap: string) =>
    data(http.patch<Tournament>(`/${code}/temporary-map-name`, { selectedMap })),

  closeRace: (code: string, step: RaceStep) => data(http.post<Tournament>(`/${code}/${step}`)),
  rewind: (code: string) => data(http.post<Tournament>(`/${code}/rewind`)),
};

/** Messaggio leggibile da un errore delle chiamate. */
export function errorMessage(err: unknown): string {
  if (!axios.isAxiosError(err)) return "Errore imprevisto";
  if (!err.response) return "Server non raggiungibile: controlla che il backend sia avviato (npm run dev).";

  const { status, data } = err.response;
  if (typeof data?.error === "string") return data.error;
  if (status === 404) {
    return "Il server non conosce questa operazione (errore 404): sta girando una versione vecchia del backend. In locale riavvia npm run dev; online ridistribuisci il backend (Render).";
  }
  return `Il server ha risposto con un errore (${status}).`;
}
