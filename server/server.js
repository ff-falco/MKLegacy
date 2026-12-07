// Avvio del backend: Express + MongoDB.
// Configurazione da variabili d'ambiente (in locale dal file .env, vedi .env.example):
//   MONGO_URI  stringa di connessione al database (obbligatoria)
//   PORT       porta del server (default 4000)

import "dotenv/config";
import cors from "cors";
import express from "express";
import mongoose from "mongoose";
import tournamentRoutes from "./routes.js";

const PORT = process.env.PORT || 4000;
const MONGO_URI = process.env.MONGO_URI;

if (!MONGO_URI) {
  console.error("❌ Manca la variabile MONGO_URI: impostala nel file .env o sull'hosting.");
  process.exit(1);
}

mongoose
  .connect(MONGO_URI)
  .then(() => console.log("✅ MongoDB connesso"))
  .catch((err) => console.error("❌ Errore connessione MongoDB:", err));

const app = express();
app.use(cors());
app.use(express.json());
app.use("/api/tournament", tournamentRoutes);

app.listen(PORT, () => console.log(`✅ Server avviato su porta ${PORT}`));
