// Iscrizioni: aggiunta/rimozione dei partecipanti e seeding (anche da file .txt),
// poi passaggio al pre-torneo.
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api";
import { parseParticipantsFile } from "@/lib/participantsFile";
import { participantKey, participantLabel } from "@shared/participants.js";
import type { Tournament } from "@/types";

const inputClass =
  "w-full bg-white text-black border px-3 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500";

/** Mescola un array (Fisher-Yates). */
function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function TournamentPage() {
  const navigate = useNavigate();
  const { code = "" } = useParams<{ code: string }>();
  // Appena creato, il torneo arriva già dalla pagina iniziale: lo mostriamo subito
  const justCreated = (useLocation().state as { tournament?: Tournament } | null)?.tournament ?? null;

  const [tournament, setTournament] = useState<Tournament | null>(justCreated);
  const [notFound, setNotFound] = useState(false);
  const [newPlayer, setNewPlayer] = useState({ nickname: "", name: "" });
  const [showForm, setShowForm] = useState(false);
  const [draggingFile, setDraggingFile] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!code) return;
    api
      .get(code)
      .then(setTournament)
      .catch(() => setNotFound(true));
  }, [code]);

  if (!tournament) {
    return (
      <div className="flex items-center justify-center min-h-screen text-gray-600">
        {notFound ? "Torneo non trovato." : "Caricamento torneo..."}
      </div>
    );
  }

  const { participants, totalPlayers } = tournament;
  const isFull = participants.length >= totalPlayers;
  const slots = Array.from({ length: totalPlayers }, (_, i) => participants[i] ?? null);

  const handleChangeSeeding = (nickname: string, seeding: number | null) =>
    api
      .setSeeding(code, nickname, seeding)
      .then(setTournament)
      .catch((err) => alert(errorMessage(err)));

  const handleAddParticipant = async () => {
    const name = newPlayer.name.trim();
    const nickname = newPlayer.nickname.trim(); // facoltativo: senza, il giocatore è identificato dal nome
    if (!name) return alert("❌ Il nome non può essere vuoto.");
    if (isFull) return alert("❌ Il torneo è pieno. Non puoi aggiungere altri partecipanti.");
    const key = participantKey({ name, nickname });
    if (participants.some((p) => p.nickname.toLowerCase() === key.toLowerCase())) {
      return alert(`❌ "${key}" è già usato da un altro partecipante. Scegli un nickname diverso.`);
    }
    try {
      setTournament(await api.join(code, { name, nickname }));
      setShowForm(false);
      setNewPlayer({ nickname: "", name: "" });
    } catch (err) {
      alert(errorMessage(err));
    }
  };

  // Riempie i posti liberi con giocatori finti e seeding casuali (per provare il torneo)
  const handleAddMockParticipants = async () => {
    const freeSlots = totalPlayers - participants.length;
    if (freeSlots <= 0) return alert("Il torneo è già pieno!");

    const usedSeedings = new Set(participants.map((p) => p.seeding).filter((s) => s != null));
    const freeSeedings = shuffle(
      Array.from({ length: totalPlayers }, (_, i) => i + 1).filter((s) => !usedSeedings.has(s)),
    );

    try {
      let updated = tournament;
      for (let i = 0; i < freeSlots; i++) {
        const n = participants.length + i + 1;
        updated = await api.join(code, { name: `Giocatore ${n}`, nickname: `nick${n}`, seeding: freeSeedings[i] });
      }
      setTournament(updated);
      alert("Giocatori mock aggiunti con successo con seeding casuale!");
    } catch (err) {
      alert(errorMessage(err));
    }
  };

  const handleRemoveParticipant = async (nickname: string) => {
    if (!window.confirm(`Sei sicuro di voler rimuovere ${nickname}?`)) return;
    api
      .leave(code, nickname)
      .then(setTournament)
      .catch((err) => alert(errorMessage(err)));
  };

  // Sostituisce tutti i partecipanti con quelli di un file .txt ("Nome - Nickname - Seed" per riga)
  const handleImportFile = async (file: File) => {
    if (tournament.started) return alert("Il torneo è già avviato: non puoi più cambiare i partecipanti.");
    if (!file.name.toLowerCase().endsWith(".txt")) return alert(`❌ "${file.name}" non è un file .txt`);

    const { participants: imported, errors } = parseParticipantsFile(await file.text(), totalPlayers);
    if (errors.length > 0) {
      const more = errors.length > 10 ? `\n...e altri ${errors.length - 10} errori` : "";
      return alert(`❌ "${file.name}" non è stato importato:\n\n${errors.slice(0, 10).join("\n")}${more}`);
    }
    const replace = `Sostituire i ${participants.length} partecipanti attuali con i ${imported.length} del file?`;
    if (participants.length > 0 && !window.confirm(replace)) return;

    try {
      const list = imported.map(({ name, nickname, seeding }) => ({ name, nickname, seeding }));
      const updated = await api.replaceParticipants(code, list);
      setTournament(updated);

      // Seed estratti a caso per chi non li aveva nel file
      const drawn = imported
        .filter((p) => p.seeding == null)
        .map((p) => updated.participants.find((u) => u.nickname === participantKey(p)))
        .filter((p) => p !== undefined)
        .map((p) => `${participantLabel(p)} → #${p.seeding}`);
      const missing = totalPlayers - imported.length;
      alert(
        `✅ Importati ${imported.length} partecipanti.` +
          (missing > 0 ? ` Mancano ancora ${missing} posti.` : "") +
          (drawn.length > 0 ? `\n\nSeed estratti a caso:\n${drawn.join("\n")}` : ""),
      );
    } catch (err) {
      alert(errorMessage(err));
    }
  };

  // Trascinamento di un file sulla lista dei partecipanti
  const draggingFiles = (e: React.DragEvent) => e.dataTransfer.types.includes("Files");

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!draggingFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = tournament.started ? "none" : "copy";
    if (!tournament.started) setDraggingFile(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDraggingFile(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (!draggingFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    setDraggingFile(false);
    const file = e.dataTransfer.files[0];
    if (file) handleImportFile(file);
  };

  // Un file lasciato fuori dalla lista non deve far aprire il file al browser
  const ignoreFileDrop = (e: React.DragEvent) => {
    if (!draggingFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "none";
  };

  const handleStart = async () => {
    if (!window.confirm("Vuoi andare al pre-torneo?")) return;
    try {
      await api.start(code);
      navigate(`/pretournament/${code}`);
    } catch (err) {
      alert(errorMessage(err));
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Sei sicuro di voler cancellare il torneo? Questa azione non è reversibile.")) return;
    try {
      await api.remove(code);
      alert("Torneo cancellato!");
      navigate("/");
    } catch (err) {
      alert(errorMessage(err));
    }
  };

  return (
    <div
      className="w-screen h-screen flex items-center justify-center bg-gradient-to-b from-blue-50 to-white p-4"
      onDragOver={ignoreFileDrop}
      onDrop={ignoreFileDrop}
    >
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl p-8 flex flex-col items-center text-center max-h-[90vh] overflow-hidden">
        <h1 className="text-3xl font-bold mb-2">{tournament.name}</h1>
        <p className="text-gray-600 mb-4">
          <strong>Data:</strong> {tournament.date} — <strong>Giocatori previsti:</strong> {totalPlayers}
          <strong> — Numero Gare:</strong> {tournament.maxraces}
        </p>

        <div className="mb-6 text-center">
          <span className="text-sm font-medium text-gray-600 uppercase">Codice Torneo:</span>
          <span className="ml-2 inline-block bg-blue-100 text-blue-800 text-2xl font-bold px-4 py-1 rounded-full">
            {tournament.code}
          </span>
        </div>

        {/* Posti: occupati o in attesa. Ci si può trascinare sopra un file .txt */}
        <div
          className="relative w-full flex-1 min-h-0 flex flex-col mb-2"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div className="flex-1 overflow-y-auto border border-gray-200 rounded-xl p-4 shadow-inner bg-gray-50">
            <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
              {slots.map((p, i) => (
                <motion.div
                  key={p?.nickname ?? `slot-${i}`}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className={`rounded-xl border p-4 shadow-sm min-h-[120px] flex flex-col justify-center items-center ${
                    p ? "bg-blue-100" : "bg-gray-100 text-gray-400"
                  }`}
                >
                  {p ? (
                    <>
                      <span className="font-semibold text-gray-800">{p.name}</span>
                      {p.nickname !== p.name && <span className="text-sm text-gray-500">{p.nickname}</span>}
                      <select
                        className="mt-2 border rounded-md px-2 py-1 text-sm text-black bg-blue-500 hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-400"
                        value={p.seeding ?? ""}
                        onChange={(e) =>
                          handleChangeSeeding(p.nickname, e.target.value ? Number(e.target.value) : null)
                        }
                      >
                        <option value="">Seeding</option>
                        {Array.from({ length: totalPlayers }, (_, j) => j + 1)
                          .filter(
                            (s) => !participants.some((other) => other.seeding === s && other.nickname !== p.nickname),
                          )
                          .map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                      </select>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleRemoveParticipant(p.nickname)}
                        className="mt-2"
                      >
                        ❌
                      </Button>
                    </>
                  ) : (
                    <motion.div
                      className="flex flex-col items-center justify-center gap-1 text-gray-400"
                      animate={{ opacity: [0.3, 1, 0.3] }}
                      transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                    >
                      <span>In attesa...</span>
                      <span>• • •</span>
                    </motion.div>
                  )}
                </motion.div>
              ))}
            </div>
          </div>
          {draggingFile && (
            <div className="absolute inset-0 z-10 flex items-center justify-center rounded-xl border-4 border-dashed border-blue-400 bg-blue-50/90 text-xl font-semibold text-blue-700 pointer-events-none">
              📄 Rilascia il file per sostituire i partecipanti
            </div>
          )}
        </div>
        {!tournament.started && (
          <p className="text-xs text-gray-500 mb-4">
            📄 Puoi trascinare sulla lista un file .txt con un partecipante per riga:{" "}
            <code className="bg-gray-100 px-1 rounded">Nome - Nickname - Seed</code> (nickname e seed facoltativi).
            Sostituisce i partecipanti attuali.
          </p>
        )}

        {showForm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-lg p-6 w-80 space-y-4">
              <h3 className="text-lg font-semibold mb-3">Nuovo partecipante</h3>
              <input
                type="text"
                placeholder="Nome"
                value={newPlayer.name}
                onChange={(e) => setNewPlayer({ ...newPlayer, name: e.target.value })}
                className={inputClass}
              />
              <input
                type="text"
                placeholder="Nickname (facoltativo)"
                value={newPlayer.nickname}
                onChange={(e) => setNewPlayer({ ...newPlayer, nickname: e.target.value })}
                className={inputClass}
              />
              <div className="flex gap-4 mt-4">
                <Button variant="default" onClick={handleAddParticipant} className="flex-1">
                  ✅ Aggiungi
                </Button>
                <Button variant="outline" onClick={() => setShowForm(false)} className="flex-1">
                  ❌ Annulla
                </Button>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center gap-2">
          {isFull ? (
            <p className="text-lg font-semibold text-green-600 sm:mr-2">✅ Torneo Pieno!</p>
          ) : (
            <>
              <Button variant="default" onClick={() => setShowForm(true)}>
                ➕ Aggiungi partecipante
              </Button>
              <Button variant="secondary" onClick={handleAddMockParticipants}>
                🧩 Aggiungi partecipanti di test
              </Button>
            </>
          )}
          {!tournament.started && (
            <Button variant="outline" onClick={() => fileInput.current?.click()}>
              📄 Importa da file .txt
            </Button>
          )}
          <input
            ref={fileInput}
            type="file"
            accept=".txt,text/plain"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = ""; // così si può riscegliere lo stesso file
              if (file) handleImportFile(file);
            }}
          />
        </div>

        <div className="flex flex-col sm:flex-row justify-center gap-4 mt-4">
          <Button
            variant="default"
            disabled={!isFull || tournament.started}
            onClick={handleStart}
            className={!isFull || tournament.started ? "opacity-50 cursor-not-allowed" : ""}
          >
            🏁 Avvia torneo
          </Button>
          <Button variant="destructive" onClick={handleDelete}>
            ❌ Cancella torneo
          </Button>
        </div>
      </div>
    </div>
  );
}
