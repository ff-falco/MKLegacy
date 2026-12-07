// Gestione delle gare: scelta della mappa, inserimento dei piazzamenti serie per
// serie e conferma della gara. Le regole (punti, promozioni) le applica il server
// quando si conferma la gara: vedi server/raceLogic.js.
import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import MapPicker from "@/components/MapPicker";
import PlayedMapsSummary from "@/components/PlayedMapsSummary";
import SeriesCard from "@/components/SeriesCard";
import { api, errorMessage } from "@/lib/api";
import { drawMaps } from "@/lib/mapDraw";
import { mapDisplayName } from "@/lib/maps";
import {
  buildRaceGroups,
  groupResults,
  isFinished,
  nextButtonLabel,
  nextStep,
  positionsTaken,
  raceLabel,
  seatByStations,
  sortByNextPosition,
  type SeriesPlayer,
} from "@/lib/races";
import { participantLabel } from "@shared/participants.js";
import type { Tournament } from "@/types";

/** Permutazione casuale di 1..size. */
function randomPositions(size: number): number[] {
  const positions = Array.from({ length: size }, (_, i) => i + 1);
  for (let i = positions.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [positions[i], positions[j]] = [positions[j], positions[i]];
  }
  return positions;
}

export default function RaceManagerPage() {
  const { code = "" } = useParams<{ code: string }>();

  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [groups, setGroups] = useState<SeriesPlayer[][]>([]);
  const [savedGroups, setSavedGroups] = useState<number[]>([]);
  const [editableGroups, setEditableGroups] = useState<number[]>([]);
  const drawnForRace = useRef<string | null>(null); // evita di estrarre due volte le mappe della stessa gara

  useEffect(() => {
    if (!code) return;
    api
      .get(code)
      .then((t) => {
        setTournament(t);
        const { groups, savedGroups } = buildRaceGroups(t);
        setGroups(groups);
        setSavedGroups(savedGroups);

        // Le mappe della gara si estraggono una volta sola, poi restano salvate nel torneo
        const raceKey = `${t.code}-${t.race}`;
        if (t.temporaryMaps.length === 0 && !isFinished(t) && drawnForRace.current !== raceKey) {
          drawnForRace.current = raceKey;
          const maps = drawMaps(t.tierList, t.race, t.maxraces, t.chosenMaps);
          api
            .saveTemporaryMaps(code, maps)
            .then(setTournament)
            .catch((err) => alert(errorMessage(err)));
        }
      })
      .catch((err) => alert(errorMessage(err)));
  }, [code]);

  if (!tournament) {
    return <div className="flex items-center justify-center min-h-screen text-gray-600">Caricamento torneo...</div>;
  }

  const finished = isFinished(tournament);
  const ranking = [...tournament.participants].sort((a, b) => (b.points ?? 0) - (a.points ?? 0));
  const allGroupsSaved = savedGroups.length === groups.length;

  /* --------------------------- Mappa --------------------------- */

  const handleSelectMap = (mapName: string) => {
    setTournament({ ...tournament, selectedMap: mapName });
    api.selectMap(code, mapName).catch(() => alert("Errore nel salvataggio della mappa. Riprova."));
  };

  /* --------------------------- Serie --------------------------- */

  const updateGroup = (groupIndex: number, change: (group: SeriesPlayer[]) => SeriesPlayer[]) =>
    setGroups((prev) => prev.map((group, i) => (i === groupIndex ? change(group) : group)));

  const handleChangePlayer = (groupIndex: number, nickname: string, change: Partial<SeriesPlayer>) =>
    updateGroup(groupIndex, (group) => group.map((p) => (p.nickname === nickname ? { ...p, ...change } : p)));

  const handleRandomize = (groupIndex: number) =>
    updateGroup(groupIndex, (group) => {
      const positions = randomPositions(group.length);
      return group.map((p, i) => {
        const isManual = Math.random() < 0.2; // 20% di punteggi manuali, per provare
        return {
          ...p,
          currentPosition: positions[i],
          isManualScore: isManual,
          manualScore: isManual ? Math.floor(Math.random() * 100) : null,
        };
      });
    });

  const handleSaveGroup = async (groupIndex: number) => {
    if (!tournament.selectedMap) {
      alert("ATTENZIONE: Nessuna mappa selezionata! La mappa non verrà registrata con questi risultati.");
    }
    const group = groups[groupIndex];
    const serie = groupIndex + 1;
    const temporaryResults = [
      ...tournament.temporaryResults.filter((r) => r.serie !== serie),
      ...groupResults(group, groupIndex),
    ];
    // Lo stato delle console cambia solo se questa è l'ultima serie giocata:
    // correggere una serie vecchia non deve rimescolare quelle già giocate dopo.
    const isLatestSerie = !tournament.temporaryResults.some((r) => r.serie > serie);
    const arrivals = positionsTaken(group);

    try {
      const updated = await api.saveTemporaryResults(code, temporaryResults, isLatestSerie ? arrivals : undefined);
      setTournament(updated);
      setSavedGroups((prev) => [...new Set([...prev, groupIndex])]);
      setEditableGroups((prev) => prev.filter((g) => g !== groupIndex));
      // La serie dopo si siede in base a come è finita questa
      if (isLatestSerie) updateGroup(groupIndex + 1, (next) => seatByStations(next, arrivals));
    } catch (err) {
      alert(errorMessage(err));
    }
  };

  const toggleEditGroup = (groupIndex: number) => {
    if (editableGroups.includes(groupIndex)) {
      setEditableGroups((prev) => prev.filter((i) => i !== groupIndex));
    } else {
      setEditableGroups((prev) => [...prev, groupIndex]);
      setSavedGroups((prev) => prev.filter((i) => i !== groupIndex));
    }
  };

  // LAN interrotta: le serie non ancora salvate si siedono per nextposition invece che in base alle console
  const handleSkipReordering = () => {
    const ok = window.confirm(
      "⚠️ Sei sicuro di voler saltare il riordino? La lista dei partecipanti per tutte le serie non ancora salvate sarà riordinata in base alla posizione di partenza prevista (nextposition).",
    );
    if (!ok) return;
    setGroups((prev) => prev.map((group, i) => (savedGroups.includes(i) ? group : sortByNextPosition(group))));
    alert("✅ Riordino saltato! Le serie non salvate sono state allineate per posizione di partenza.");
  };

  /* ------------------------ Avanzamento ------------------------ */

  const handleNextRace = async () => {
    if (finished) return alert("Il torneo è già terminato.");
    if (!tournament.selectedMap) return alert("Devi selezionare una mappa prima di avanzare.");

    const isFinale = tournament.race === tournament.maxraces;
    const ok = window.confirm(
      isFinale
        ? "⚠️ Sei sicuro di voler terminare il torneo? Tutti i risultati verranno salvati in modo definitivo e la classifica finale sarà stabilita."
        : "⚠️ Sei sicuro di voler passare alla prossima gara? Tutti i risultati correnti verranno salvati in modo definitivo.",
    );
    if (!ok) return;

    try {
      const step = nextStep(tournament.race, tournament.maxraces);
      await api.closeRace(code, step);
      alert(
        step === "finale"
          ? "✅ Torneo terminato! La classifica finale è disponibile."
          : step === "finale-preparation"
            ? "✅ Tutti i risultati sono stati salvati! Si passa alla Finale."
            : "✅ Tutti i risultati sono stati salvati! Si passa alla prossima gara.",
      );
      window.location.reload();
    } catch (err) {
      alert(`❌ ${errorMessage(err)}`);
    }
  };

  const handleRewind = async () => {
    const ok = window.confirm(
      "⚠️ Sei sicuro di voler tornare indietro? Tutti i risultati di questa gara verranno persi definitivamente.",
    );
    if (!ok) return;
    try {
      await api.rewind(code);
      alert("✅ Tutti i risultati sono stati ripristinati");
      window.location.reload();
    } catch (err) {
      alert(`❌ ${errorMessage(err)}`);
    }
  };

  /* --------------------------- Pagina --------------------------- */

  const canAdvance = Boolean(tournament.selectedMap) && allGroupsSaved;

  return (
    <div className="min-h-screen w-full flex flex-col items-center bg-gradient-to-b from-white to-blue-50 p-6">
      <h1 className="text-3xl font-bold mb-2">{tournament.name} — Race Manager</h1>
      <p className="text-gray-600 mb-6">
        <strong>Codice:</strong> {tournament.code} — <strong>Postazioni:</strong> {tournament.stations} —{" "}
        <strong>Giocatori:</strong> {tournament.participants.length}
        <strong>{finished ? " — " : " — Gara: "}</strong>
        {raceLabel(tournament.race, tournament.maxraces)}
        {tournament.selectedMap && (
          <span className="ml-4 font-bold text-lg text-purple-600">
            — Mappa: {mapDisplayName(tournament.selectedMap)}
          </span>
        )}
      </p>

      {!finished && (
        <>
          <div className="w-full max-w-5xl mb-6 p-4 bg-yellow-50 rounded-xl shadow-lg border border-yellow-300">
            <MapPicker
              mapNames={tournament.temporaryMaps}
              selectedMap={tournament.selectedMap}
              onSelect={handleSelectMap}
            />
            {!tournament.selectedMap && (
              <p className="mt-4 text-center text-red-700 font-semibold">
                ⚠️ Devi selezionare una mappa per poter avanzare alla prossima gara.
              </p>
            )}
          </div>

          <div
            className="grid gap-6 w-full max-w-5xl"
            style={{ gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))" }}
          >
            {groups.map((group, i) => {
              const saved = savedGroups.includes(i);
              return (
                <SeriesCard
                  key={i}
                  index={i}
                  group={group}
                  saved={saved}
                  locked={saved && !editableGroups.includes(i)}
                  waiting={i > 0 && !savedGroups.includes(i - 1)}
                  showManualScore={tournament.race > 1}
                  onEdit={() => toggleEditGroup(i)}
                  onRandomize={() => handleRandomize(i)}
                  onChangePlayer={(nickname, change) => handleChangePlayer(i, nickname, change)}
                  onSave={() => handleSaveGroup(i)}
                />
              );
            })}
          </div>
        </>
      )}

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-3xl mt-10 p-4 bg-white shadow-md rounded-2xl border border-gray-200"
      >
        <h2 className="text-xl font-bold mb-4">🏆 Classifica Generale</h2>
        <ul className="columns-2 md:columns-4 gap-x-6">
          {ranking.map((p, idx) => (
            <li key={p.nickname} className="flex justify-between p-2 rounded-lg bg-gray-50 break-inside-avoid mb-2">
              <span className="font-semibold">
                {idx + 1}. {participantLabel(p)}
              </span>
              <span className="text-blue-600 font-bold">{p.points ?? 0} pts</span>
            </li>
          ))}
        </ul>
      </motion.div>

      {finished && <PlayedMapsSummary chosenMaps={tournament.chosenMaps} maxRaces={tournament.maxraces} />}

      <div className="flex justify-center gap-4 mt-8">
        <button
          className="bg-gray-400 text-white px-6 py-2 rounded disabled:opacity-50"
          disabled={tournament.race === 1}
          onClick={handleRewind}
        >
          ⬅️ Torna indietro
        </button>

        {!finished && (
          <>
            <Button
              variant="outline"
              onClick={handleSkipReordering}
              disabled={allGroupsSaved}
              className={`bg-red-500 text-white hover:bg-red-600 border-red-700 disabled:opacity-50 ${allGroupsSaved ? "cursor-not-allowed" : ""}`}
            >
              🚫 Salta riordino (LAN interrotta)
            </Button>
            <Button
              variant="default"
              disabled={!canAdvance}
              className={canAdvance ? "" : "opacity-50 cursor-not-allowed"}
              onClick={handleNextRace}
            >
              {nextButtonLabel(tournament.race, tournament.maxraces)}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
