// Pre-torneo: mostra i gironi della prima gara (distribuiti dal server a scaglioni
// di seed, vedi shared/groups.js), permette di scambiare i giocatori e fa impostare
// le regole (incremento per serie, soglia promozione/retrocessione, moltiplicatori
// finale) prima di avviare le gare.
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import PreTournamentGroups from "@/components/PreTournamentGroups";
import TierListPreview from "@/components/TierListPreview";
import { api, errorMessage } from "@/lib/api";
import { preTournamentGroups, serieLetter } from "@/lib/races";
import type { Participant, Tournament } from "@/types";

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
      .then(async (t) => {
        if (!t.started) return navigate(`/tournament/${code}`);
        if (t.reviewed) return navigate(`/racemanager/${code}`);
        // I tornei avviati con la versione precedente non hanno i gironi salvati
        const ready = preTournamentGroups(t.participants, t.stations) ? t : await api.distribute(code);
        setTournament(ready);
        setMultipliers(Array(Math.ceil(ready.participants.length / ready.stations)).fill(1));
      })
      .catch((err) => alert(errorMessage(err)));
  }, [code, navigate]);

  if (!tournament) {
    return <div className="flex items-center justify-center min-h-screen text-gray-600">Caricamento torneo...</div>;
  }

  const groups = preTournamentGroups(tournament.participants, tournament.stations) ?? [];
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

  // Scambio subito a schermo, poi salvataggio sul server
  const handleSwap = async (a: string, b: string) => {
    const slotOf = (nickname: string) => tournament.participants.find((p) => p.nickname === nickname)!;
    const [slotA, slotB] = [slotOf(a), slotOf(b)];
    const moved = (p: Participant): Participant =>
      p.nickname === a
        ? { ...p, nextserie: slotB.nextserie, nextposition: slotB.nextposition }
        : p.nickname === b
          ? { ...p, nextserie: slotA.nextserie, nextposition: slotA.nextposition }
          : p;
    setTournament({ ...tournament, participants: tournament.participants.map(moved) });
    try {
      setTournament(await api.swap(code, a, b));
    } catch (err) {
      alert(errorMessage(err));
      api.get(code).then(setTournament);
    }
  };

  const handleResetGroups = async () => {
    if (!window.confirm("Rifare la distribuzione iniziale? Gli scambi fatti a mano andranno persi.")) return;
    try {
      setTournament(await api.distribute(code));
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
        Questi sono i gironi della prima gara (qualifiche): ogni girone ha lo stesso numero di giocatori da ogni
        scaglione di seed. Puoi scambiare i giocatori e regolare l'incremento dei punti per serie e la soglia di
        promozione/retrocessione prima di avviare il torneo. Colori e punti accanto ai nomi sono una dimostrazione delle
        regole; l'ordine nel girone è quello di partenza delle qualifiche.
      </p>

      {/* Gironi della prima gara: si possono scambiare i giocatori */}
      <div className="flex flex-col sm:flex-row items-center gap-3 mb-4 text-sm text-gray-600">
        <span>🔀 Per scambiare due giocatori trascinane uno sopra l'altro, oppure clicca prima uno e poi l'altro.</span>
        <Button variant="outline" size="sm" onClick={handleResetGroups}>
          ↺ Ripristina distribuzione iniziale
        </Button>
      </div>
      <PreTournamentGroups
        groups={groups}
        stations={stations}
        seriesCount={seriesCount}
        seriesIncrement={seriesIncrement}
        threshold={threshold}
        onSwap={handleSwap}
      />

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

      {/* Moltiplicatori della finale, uno per serie */}
      <div className="bg-white rounded-2xl shadow-md p-4 border border-gray-200 w-full max-w-[2400px] mb-10">
        <h2 className="text-2xl font-bold text-center text-gray-800 mb-6">
          Configurazione Moltiplicatore Risultati Finali
        </h2>
        <p className="text-m text-center text-gray-800 mb-6">
          Imposta il moltiplicatore di punti per ogni serie nella gara finale, per un'ultima gara avvincente! Se non si
          vuole una finale con moltiplicatori, lasciare tutti i valori a 1.
        </p>
        <div className="flex flex-wrap justify-center gap-6 w-full mb-4">
          {multipliers.map((value, col) => (
            <div key={col} className="w-56 border border-gray-300 rounded-lg p-4 bg-gray-50 text-center">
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
