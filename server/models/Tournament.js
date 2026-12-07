import mongoose from "mongoose";

// Risultato definitivo di un giocatore in una gara (storico in participant.results).
const ResultSchema = new mongoose.Schema({
  serie: Number, // serie in cui ha corso (1 = Serie A)
  station: Number, // postazione (console) in cui ha corso
  position: Number, // piazzamento
  startingposition: Number, // nextposition che aveva a inizio gara (serve al rewind)
  nextserie: Number, // dove è stato mandato per la gara dopo
  nextposition: Number,
  points: Number,
  manual: { type: Boolean, default: false }, // punteggio inserito a mano
});

// Risultato della gara in corso, non ancora confermato con "Prossima gara".
const TemporaryResultSchema = new mongoose.Schema({
  nickname: String,
  serie: Number,
  station: Number, // postazione (riga della serie) in cui ha corso
  position: Number,
  startingposition: Number,
  nextposition: Number, // usati solo durante il calcolo delle qualifiche
  nextserie: Number,
  manual: { type: Boolean, default: false },
  manualScore: { type: Number, default: null }, // null = non impostato
});

const ParticipantSchema = new mongoose.Schema({
  name: String,
  nickname: String, // identifica il giocatore in tutto il torneo: deve essere unico
  seeding: { type: Number, default: null }, // null = senza seeding
  results: { type: [ResultSchema], default: [] },
  nextserie: { type: Number, default: 1 }, // serie della prossima gara
  nextposition: { type: Number, default: 1 }, // posizione di partenza della prossima gara
  points: { type: Number, default: 0 },
});

const TierSchema = new mongoose.Schema({
  tierName: { type: String, required: true },
  probQualifica: { type: Number, required: true }, // peso nella gara 1
  probInterna: { type: Number, required: true }, // peso nelle gare intermedie
  probFinale: { type: Number, required: true }, // peso nell'ultima gara
  mapNames: { type: [String], default: [] }, // nomi file delle mappe
});

const TournamentSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  date: { type: String, required: true },
  totalPlayers: { type: Number, required: true },
  stations: { type: Number, required: true }, // postazioni = giocatori per serie
  maxraces: { type: Number, default: 2 }, // gara 1 = qualifiche, ultima = finale
  participants: { type: [ParticipantSchema], default: [] },

  // Fasi: creato → started (pre-torneo) → reviewed (gare in corso)
  started: { type: Boolean, default: false },
  reviewed: { type: Boolean, default: false },
  race: { type: Number, default: 1 }, // gara corrente; > maxraces = torneo finito

  // Regole impostate nel pre-torneo
  seriesCount: { type: Number, default: 0 },
  seriesIncrement: { type: Number, default: 0 }, // bonus punti per serie
  seriesThreshold: { type: Number, default: 0 }, // quanti salgono/scendono per serie
  finaleincrement: { type: [Number], default: [] }, // moltiplicatore finale per serie

  // Gara in corso
  temporaryResults: { type: [TemporaryResultSchema], default: [] },
  // Piazzamenti alle postazioni nell'ultima serie giocata ("stato delle console"):
  // decide in che postazione siede ognuno nella serie successiva.
  stationsPositions: { type: [Number], default: [] },

  // Mappe
  tierList: { type: [TierSchema], default: [] },
  tierCode: { type: String, default: "" }, // codice tier list usato alla creazione
  temporaryMaps: { type: [String], default: [] }, // le 4 proposte per la gara in corso
  selectedMap: { type: String, default: "" }, // quella scelta
  chosenMaps: { type: [String], default: [] }, // mappe giocate, una per gara
  possibleMaps: { type: [[String]], default: [] }, // proposte delle gare passate (per il rewind)
});

export default mongoose.model("Tournament", TournamentSchema);
