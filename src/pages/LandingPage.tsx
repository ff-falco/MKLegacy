// Pagina iniziale: crea un nuovo torneo o riprende uno esistente dal codice.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { resolveTierList } from "@/lib/tierListCode";

type Modal = "create" | "resume" | null;

const emptyForm = { name: "", players: "", stations: "", date: "", races: "" };
const inputClass =
  "w-full border px-3 py-2 rounded-md bg-white text-black focus:outline-none focus:ring-2 focus:ring-blue-500";

/** Codice torneo casuale di 6 caratteri, es. "K3F9QZ". */
const randomCode = () => Math.random().toString(36).substring(2, 8).toUpperCase();

export default function LandingPage() {
  const navigate = useNavigate();
  const [modal, setModal] = useState<Modal>(null);
  const [form, setForm] = useState(emptyForm);
  const [tierCode, setTierCode] = useState("");
  const [tierCodeError, setTierCodeError] = useState<string | null>(null);
  const [tournamentCode, setTournamentCode] = useState("");
  const [showInfo, setShowInfo] = useState(false);

  const closeModal = () => {
    setModal(null);
    setForm(emptyForm);
    setTournamentCode("");
    setTierCode("");
    setTierCodeError(null);
  };

  const field = (key: keyof typeof emptyForm) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value }),
    className: inputClass,
  });

  const handleCreate = async () => {
    setTierCodeError(null);
    if (!form.name || !form.players || !form.stations || !form.date || !form.races) {
      return alert("Per favore, compila tutti i campi obbligatori.");
    }

    // Tier list del codice inserito, o quella standard se manca o non è valido
    let tierList;
    try {
      tierList = resolveTierList(tierCode);
    } catch (err) {
      console.error(err);
      return alert("Errore critico: impossibile caricare lo schema Tier List standard.");
    }
    if (tierList.usedDefault && tierCode.trim()) {
      setTierCodeError("Codice Tier List non valido. Usato lo schema standard.");
    }

    const players = Number(form.players);
    const stations = Number(form.stations);
    try {
      const created = await api.create({
        code: randomCode(),
        name: form.name,
        date: form.date,
        totalPlayers: players,
        stations,
        maxraces: Number(form.races),
        seriescount: Math.ceil(players / stations),
        startingpositions: Array.from({ length: stations }, (_, i) => i + 1),
        tierCode: tierList.tierCode,
        tierList: tierList.tierList,
      });
      navigate(`/tournament/${created.code}`, { state: { tournament: created } });
    } catch (err) {
      console.error(err);
      alert("Errore nella creazione del torneo! Riprova più tardi.");
    }
  };

  // Riprende il torneo dalla pagina giusta in base alla fase
  const handleResume = async () => {
    const code = tournamentCode.trim().toUpperCase();
    if (!code) return alert("Inserisci un codice torneo");
    try {
      const t = await api.get(code);
      if (t.reviewed) navigate(`/racemanager/${t.code}`);
      else if (t.started) navigate(`/pretournament/${t.code}`);
      else navigate(`/tournament/${t.code}`);
    } catch {
      alert("Torneo non trovato!");
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-between bg-gradient-to-b from-blue-50 to-white text-gray-800">
      <header className="w-full py-6 shadow-sm bg-white/70 backdrop-blur-sm">
        <h1 className="text-3xl font-bold text-center">MK Legacy Tournament Maker</h1>
      </header>

      <main className="flex flex-col items-center text-center px-6 mt-10 flex-grow">
        <motion.h2
          className="text-2xl md:text-4xl font-semibold mb-6"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          Organizza e gestisci tornei in modo semplice e veloce
        </motion.h2>
        <motion.p
          className="max-w-xl text-gray-600 mb-10"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2 }}
        >
          Crea un nuovo torneo da zero o riprendi quello che hai già iniziato.
        </motion.p>
        <div className="flex flex-col sm:flex-row gap-4">
          <Button variant="default" onClick={() => setModal("create")}>
            🏆 Crea Torneo
          </Button>
          <Button variant="outline" onClick={() => setModal("resume")}>
            🔁 Riprendi Torneo
          </Button>
        </div>
      </main>

      <footer className="py-4 text-sm text-gray-500">
        © {new Date().getFullYear()} MK Legacy — Tutti i diritti riservati
      </footer>

      {modal && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white rounded-lg p-6 w-96 shadow-lg space-y-4">
            {modal === "create" ? (
              <>
                <h3 className="text-lg font-bold text-center">Crea un nuovo torneo</h3>
                <input type="text" placeholder="Nome torneo" {...field("name")} />
                <input type="number" placeholder="Numero di giocatori" {...field("players")} />
                <input type="number" placeholder="Numero di postazioni" {...field("stations")} />
                <input type="number" placeholder="Numero gare" {...field("races")} />
                <input type="date" {...field("date")} />

                <div className="relative w-full">
                  <div className="flex items-center gap-2 mb-1">
                    <label className="text-sm font-medium text-gray-700">Codice Tier List (Opzionale)</label>
                    <div
                      className="relative cursor-pointer text-blue-500 font-bold"
                      onMouseEnter={() => setShowInfo(true)}
                      onMouseLeave={() => setShowInfo(false)}
                      onClick={() => setShowInfo((v) => !v)}
                    >
                      i
                      <AnimatePresence>
                        {showInfo && (
                          <motion.div
                            initial={{ opacity: 0, y: -5 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -5 }}
                            className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-48 bg-white border border-gray-300 rounded-md p-3 shadow-lg text-sm z-50 text-left"
                          >
                            Per creare una nuova Tier List con la difficoltà delle mappe clicca{" "}
                            <a
                              href="/tierlist"
                              className="text-blue-600 underline"
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Crea Tier List
                            </a>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                  <textarea
                    placeholder="Incolla qui il codice Tier List autogenerato (Base64 compresso)..."
                    value={tierCode}
                    onChange={(e) => setTierCode(e.target.value)}
                    rows={4}
                    className={`w-full border px-3 py-2 rounded-md bg-white text-black focus:outline-none focus:ring-2 ${
                      tierCodeError ? "border-red-500" : "focus:ring-blue-500"
                    }`}
                  />
                  {tierCodeError && <p className="text-red-500 text-xs mt-1">{tierCodeError}</p>}
                </div>

                <div className="flex justify-between gap-4">
                  <Button variant="default" onClick={handleCreate} className="flex-1">
                    OK
                  </Button>
                  <Button variant="outline" onClick={closeModal} className="flex-1">
                    Cancella
                  </Button>
                </div>
              </>
            ) : (
              <>
                <h3 className="text-lg font-bold text-center">Riprendi torneo</h3>
                <input
                  type="text"
                  maxLength={6}
                  placeholder="Codice torneo"
                  value={tournamentCode}
                  onChange={(e) => setTournamentCode(e.target.value)}
                  className={inputClass}
                />
                <div className="flex justify-between gap-4">
                  <Button variant="default" onClick={handleResume} className="flex-1">
                    OK
                  </Button>
                  <Button variant="outline" onClick={closeModal} className="flex-1">
                    Cancella
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
