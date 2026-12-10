// API dei tornei, montate su /api/tournament (vedi server.js).
// Ogni endpoint che modifica il torneo risponde con il torneo aggiornato.

import { Router } from "express";
import Tournament from "./models/Tournament.js";
import { assignMissingSeeds, participantKey, participantListErrors } from "../shared/participants.js";
import {
  assignInitialGroups,
  closeFinale,
  closeIntermediateRace,
  closeQualifying,
  prepareFinale,
  rewindRace,
} from "./raceLogic.js";

const router = Router();

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Per ogni rotta con :code carica il torneo in req.tournament (404 se non esiste).
router.param("code", async (req, res, next, code) => {
  try {
    const tournament = await Tournament.findOne({ code });
    if (!tournament) throw new HttpError(404, "Torneo non trovato");
    req.tournament = tournament;
    next();
  } catch (err) {
    next(err);
  }
});

// Applica `change` al torneo, lo salva e lo restituisce.
const update = (change) => async (req, res, next) => {
  try {
    await change(req.tournament, req.body ?? {});
    await req.tournament.save();
    res.json(req.tournament);
  } catch (err) {
    next(err);
  }
};

/* ---------------------------- Torneo ---------------------------- */

// Crea un torneo
router.post("/", async (req, res, next) => {
  try {
    const { code, name, date, totalPlayers, stations, tierCode, startingpositions, seriescount, maxraces, tierList } =
      req.body;
    if (await Tournament.findOne({ code })) throw new HttpError(400, "Codice torneo già esistente");

    const tournament = await Tournament.create({
      code,
      name,
      date,
      totalPlayers,
      stations,
      tierCode: tierCode || "",
      participants: [],
      stationsPositions: startingpositions || [],
      seriesCount: seriescount || 0,
      maxraces: maxraces || 3,
      tierList: tierList || [],
    });
    res.json(tournament);
  } catch (err) {
    next(err);
  }
});

router.get("/:code", (req, res) => res.json(req.tournament));

router.delete("/:code", async (req, res, next) => {
  try {
    await Tournament.findOneAndDelete({ code: req.tournament.code });
    res.json({ message: `Torneo '${req.tournament.code}' eliminato.` });
  } catch (err) {
    next(err);
  }
});

/* -------------------------- Partecipanti -------------------------- */

// Iscrizione di un giocatore. Il nickname è facoltativo: senza, il giocatore è identificato dal nome.
router.post(
  "/:code/join",
  update((t, { name, nickname, seeding }) => {
    if (!name?.trim()) throw new HttpError(400, "Il nome è obbligatorio");
    if (t.participants.length >= t.totalPlayers) throw new HttpError(400, "Il torneo è pieno");
    const key = participantKey({ name, nickname });
    if (t.participants.some((p) => p.nickname.toLowerCase() === key.toLowerCase())) {
      throw new HttpError(400, `"${key}" è già usato: scegli un nickname diverso`);
    }
    t.participants.push({ name: name.trim(), nickname: key, seeding: seeding > 0 ? seeding : null });
  }),
);

router.post(
  "/:code/seed",
  update((t, { nickname, seeding }) => {
    const participant = t.participants.find((p) => p.nickname === nickname);
    if (!participant) throw new HttpError(404, "Partecipante non trovato");
    participant.seeding = seeding > 0 ? seeding : null;
  }),
);

// Sostituisce tutti i partecipanti (import da file). Solo prima dell'avvio del torneo.
// Chi non ha nickname è identificato dal nome; chi non ha seed ne riceve uno libero a caso.
router.put(
  "/:code/participants",
  update((t, { participants }) => {
    if (t.started) throw new HttpError(400, "Il torneo è già avviato: non puoi più cambiare i partecipanti");
    if (!Array.isArray(participants)) throw new HttpError(400, "Lista partecipanti mancante");

    const list = participants.map((p) => ({
      name: String(p.name ?? "").trim(),
      nickname: String(p.nickname ?? "").trim(),
      seeding: p.seeding > 0 ? Number(p.seeding) : null,
    }));
    const errors = participantListErrors(list, t.totalPlayers);
    if (errors.length > 0) throw new HttpError(400, errors.join("\n"));
    t.participants = assignMissingSeeds(
      list.map((p) => ({ ...p, nickname: participantKey(p) })),
      t.totalPlayers,
    );
  }),
);

router.post(
  "/:code/leave",
  update((t, { nickname }) => {
    t.participants = t.participants.filter((p) => p.nickname !== nickname);
  }),
);

/* ------------------------- Avvio torneo ------------------------- */

// Iscrizioni chiuse → pre-torneo, con i gironi iniziali già distribuiti
router.patch(
  "/:code/start",
  update((t) => {
    t.started = true;
    assignInitialGroups(t);
  }),
);

const assertPreTournament = (t) => {
  if (!t.started || t.reviewed) throw new HttpError(400, "I gironi si possono cambiare solo nel pre-torneo");
};

// Pre-torneo: rifà la distribuzione iniziale (annulla gli scambi fatti a mano)
router.post(
  "/:code/distribute",
  update((t) => {
    assertPreTournament(t);
    assignInitialGroups(t);
  }),
);

// Pre-torneo: scambia di posto due giocatori (girone e posizione nel girone)
router.patch(
  "/:code/swap",
  update((t, { nicknames }) => {
    assertPreTournament(t);
    const [a, b] = (Array.isArray(nicknames) ? nicknames : []).map((n) => t.participants.find((p) => p.nickname === n));
    if (!a || !b) throw new HttpError(404, "Partecipante non trovato");
    [a.nextserie, b.nextserie] = [b.nextserie, a.nextserie];
    [a.nextposition, b.nextposition] = [b.nextposition, a.nextposition];
  }),
);

// Fine pre-torneo: gironi definitivi (quelli mostrati nel pre-torneo) e regole.
// `groups` è una matrice di { nickname }: riga = serie, colonna = posizione.
router.patch(
  "/:code/review",
  update((t, { groups, seriesIncrement, seriesThreshold, finaleincrement }) => {
    for (const participant of t.participants) {
      const serieIndex = groups.findIndex((row) => row.some((item) => item.nickname === participant.nickname));
      const positionIndex =
        serieIndex === -1 ? -1 : groups[serieIndex].findIndex((item) => item.nickname === participant.nickname);
      participant.nextserie = serieIndex + 1;
      participant.nextposition = positionIndex + 1;
    }
    t.seriesIncrement = seriesIncrement;
    t.seriesThreshold = seriesThreshold;
    t.finaleincrement = finaleincrement;
    t.reviewed = true;
  }),
);

/* -------------------------- Gara in corso -------------------------- */

// Salva i risultati delle serie già inserite. `positionsTaken` (piazzamenti in
// ordine di postazione) arriva solo quando si salva l'ultima serie giocata:
// aggiorna lo stato delle console usato per far sedere la serie successiva.
router.post(
  "/:code/temporary-results",
  update((t, { temporaryResults, positionsTaken }) => {
    t.temporaryResults = temporaryResults;
    if (Array.isArray(positionsTaken)) t.stationsPositions = positionsTaken;
  }),
);

// Le 4 mappe proposte per la gara
router.post(
  "/:code/temporary-maps",
  update((t, { temporaryMaps }) => {
    t.temporaryMaps = temporaryMaps;
  }),
);

// La mappa scelta tra le 4 ("" = nessuna)
router.patch(
  "/:code/temporary-map-name",
  update((t, { selectedMap }) => {
    t.selectedMap = selectedMap || "";
  }),
);

/* ---------------- Conferma della gara (regole in raceLogic.js) ---------------- */

router.post("/:code/qualify", update(closeQualifying));
router.post("/:code/next-race", update(closeIntermediateRace));
router.post("/:code/finale-preparation", update(prepareFinale));
router.post("/:code/finale", update(closeFinale));

router.post(
  "/:code/rewind",
  update((t) => {
    if (t.race <= 1) throw new HttpError(400, "Sei già alla prima gara");
    rewindRace(t);
  }),
);

/* ----------------------------- Errori ----------------------------- */

router.use((err, req, res, _next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: "Errore interno" });
});

export default router;
