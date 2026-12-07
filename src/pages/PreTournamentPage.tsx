// Pre-torneo: mostra le serie iniziali (per seeding) e fa impostare le regole
// (incremento per serie, soglia promozione/retrocessione, moltiplicatori finale)
// prima di avviare le gare.
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import TierListPreview from "@/components/TierListPreview";
import { api, errorMessage } from "@/lib/api";
import { groupsBySeeding, serieLetter } from "@/lib/races";
import { participantLabel } from "@shared/participants.js";
import { racePoints } from "@shared/scoring.js";
import type { Tournament } from "@/types";

const inputClass =
  "bg-white text-black w-40 text-center border border-gray-300 rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-blue-400";

export default function PreTournamentPage() {
  const { code = "" } = useParams<{ code: string }>();
  const navigate = useNavigate();

  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [seriesIncrement, setSeriesIncrement] = useState(1);
  const [threshold, setThreshold] = useState(1);
  const [multipliers, setMultipliers] = useState<number[]>([]);

  useEffect(() => {
    if (!code) return;
    api
      .get(code)
      .then((t) => {
        if (!t.started) return navigate(`/tournament/${code}`);
        setTournament(t);
        setMultipliers(Array(Math.ceil(t.participants.length / t.stations)).fill(1));
      })
      .catch((err) => alert(errorMessage(err)));
  }, [code, navigate]);

  if (!tournament) {
    return <div className="flex items-center justify-center min-h-screen text-gray-600">Caricamento torneo...</div>;
  }

  const groups = groupsBySeeding(tournament.participants, tournament.stations);
  const { stations, seriesCount } = tournament;
  const maxThreshold = Math.floor(stations / 2);

  const handleStart = async () => {
    if (!window.confirm("Vuoi avviare il torneo?")) return;
    try {
      await api.review(code, {
        groups: groups.map((group) => group.map((p) => ({ nickname: p.nickname }))),
        seriesIncrement,
        seriesThreshold: threshold,
        finaleincrement: multipliers,
      });
      navigate(`/racemanager/${code}`);
    } catch (err) {
      alert(errorMessage(err));
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Vuoi davvero cancellare questo torneo?")) return;
    await api.remove(code);
    navigate("/");
  };

  return (
    <div className="min-h-screen w-full flex flex-col items-center bg-gradient-to-b from-white to-blue-50 p-6">
      <h1 className="text-3xl font-bold mb-2">{tournament.name} — Pre-torneo</h1>
      <p className="text-gray-600 mb-6">
        <strong>Codice:</strong> {tournament.code} — <strong>Postazioni:</strong> {stations} —{" "}
        <strong>Giocatori:</strong> {tournament.participants.length}
      </p>
      <p className="text-gray-700 mb-6 max-w-2xl text-center">
        Qui puoi visualizzare i gruppi generati in base ai partecipanti iscritti. Puoi regolare l'incremento dei punti
        per serie e la soglia di promozione/retrocessione prima di avviare il torneo. L'incremento e le soglie sono una
        dimostrazione, il posizionamento attuale indica l'ordine per le qualifiche.
      </p>

      {/* Serie iniziali, con i punti che prenderebbe ogni posizione */}
      <div className="grid gap-6 w-full max-w-[1400px] mb-10 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {groups.map((group, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="bg-white rounded-2xl shadow-md p-4 border border-gray-200"
          >
            <h3 className="text-lg font-semibold mb-3 text-center">🎮 Elenco {i + 1}</h3>
            <ul className="space-y-2">
              {group.map((p, index) => {
                const promoted = index < threshold && i !== 0;
                const relegated = index >= group.length - threshold && i !== seriesCount - 1;
                const bgColor = promoted ? "bg-green-100" : relegated ? "bg-red-100" : "bg-white";
                const points = racePoints({
                  position: index + 1,
                  serie: i + 1,
                  stations,
                  seriesCount,
                  seriesIncrement,
                });
                return (
                  <li
                    key={p.nickname}
                    className={`p-2 rounded-md ${bgColor} text-gray-800 flex justify-between items-center border border-gray-200`}
                  >
                    <span>
                      <strong>{p.seeding ? `#${p.seeding}` : "—"}</strong> {participantLabel(p)}
                    </span>
                    <span className="text-sm text-green-700">+ {points}</span>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        ))}
      </div>

      {/* Moltiplicatori della finale, uno per serie */}
      <div className="bg-white rounded-2xl shadow-md p-4 border border-gray-200 w-full max-w-[1400px]">
        <h2 className="text-2xl font-bold text-center text-gray-800 mb-6">
          Configurazione Moltiplicatore Risultati Finali
        </h2>
        <p className="text-m text-center text-gray-800 mb-6">
          Imposta il moltiplicatore di punti per ogni serie nella gara finale, per un'ultima gara avvincente! Se non si
          vuole una finale con moltiplicatori, lasciare tutti i valori a 1.
        </p>
        <div
          className="grid gap-6 w-full max-w-[1400px] mb-10"
          style={{ gridTemplateColumns: `repeat(${multipliers.length}, 1fr)` }}
        >
          {multipliers.map((value, col) => (
            <div key={col} className="border border-gray-300 rounded-lg p-4 bg-gray-50 text-center">
              <h3 className="text-gray-700 font-semibold text-center mb-3">
                Incremento Finale Serie {serieLetter(col)}
              </h3>
              <input
                type="number"
                min={1}
                step={1}
                value={value || 1}
                onChange={(e) => {
                  const newValue = Math.max(1, Number(e.target.value));
                  setMultipliers((prev) => prev.map((m, i) => (i === col ? newValue : m)));
                }}
                className={inputClass}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Incremento per serie e soglia */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-6 my-8">
        <div className="flex flex-col items-center">
          <label className="text-gray-700 font-medium mb-1">Incremento per serie</label>
          <input
            type="number"
            min={0}
            value={seriesIncrement}
            onChange={(e) => {
              const value = Number(e.target.value);
              if (value >= 0) setSeriesIncrement(value);
            }}
            className={inputClass}
          />
          <p className="text-xs text-gray-400 mt-1">(Quanto i punti aumentano in base alla serie)</p>
        </div>

        <div className="flex flex-col items-center">
          <label className="text-gray-700 font-medium mb-1">Soglia promozione/retrocessione</label>
          <input
            type="number"
            min={0}
            max={maxThreshold}
            value={threshold}
            disabled={seriesCount <= 1}
            onChange={(e) => {
              const value = Number(e.target.value);
              if (value >= 0 && value <= maxThreshold) setThreshold(value);
            }}
            className={`${inputClass} disabled:opacity-50`}
          />
          <p className="text-xs text-gray-400 mt-1">
            {seriesCount <= 1
              ? "(Con una sola serie nessuno sale o scende)"
              : "(Seleziona i giocatori che salgono o scendono di gruppo in base al risultato)"}
          </p>
        </div>
      </div>

      <div className="w-full max-w-4xl mb-10">
        <h2 className="text-2xl font-bold text-center text-purple-700 mb-4">Schema Tier List Applicato</h2>
        <div className="bg-white rounded-2xl shadow-xl p-6 border border-purple-200">
          <TierListPreview tierList={tournament.tierList} />
        </div>
      </div>

      <div className="flex gap-4">
        <Button variant="destructive" onClick={handleDelete}>
          ❌ Cancella torneo
        </Button>
        <Button variant="default" onClick={handleStart}>
          🏁 Avvia torneo
        </Button>
      </div>
    </div>
  );
}
