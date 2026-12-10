// Una serie della gara in corso: un giocatore per postazione, con il piazzamento
// da inserire e (dalla gara 2) l'eventuale punteggio manuale.
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { serieLetter, type SeriesPlayer } from "@/lib/races";
import { participantLabel } from "@shared/participants.js";

interface SeriesCardProps {
  index: number;
  group: SeriesPlayer[];
  saved: boolean; // risultati salvati
  locked: boolean; // salvata e non in modifica
  waiting: boolean; // la serie precedente non è ancora salvata
  showManualScore: boolean;
  showSeeding: boolean; // il seed ha senso solo nelle qualifiche
  onEdit: () => void;
  onRandomize: () => void;
  onChangePlayer: (nickname: string, change: Partial<SeriesPlayer>) => void;
  onSave: () => void;
}

export default function SeriesCard({
  index,
  group,
  saved,
  locked,
  waiting,
  showManualScore,
  showSeeding,
  onEdit,
  onRandomize,
  onChangePlayer,
  onSave,
}: SeriesCardProps) {
  const disabled = locked || waiting;
  const allPositionsFilled = group.every((p) => p.currentPosition !== "");
  const taken = group.map((p) => p.currentPosition).filter((v) => v !== "");

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`w-full sm:w-96 rounded-2xl shadow-md p-4 border border-gray-200 relative ${locked ? "bg-gray-100" : "bg-white"}`}
    >
      <div className="flex justify-between items-center mb-3">
        <h3 className="text-xl font-semibold">
          ♦️ Serie {serieLetter(index)} {saved && "✅"}
        </h3>
        {saved && (
          <button onClick={onEdit} className="text-blue-600 hover:text-blue-800" title="Modifica risultati">
            ✏️
          </button>
        )}
      </div>

      <Button
        variant="outline"
        onClick={onRandomize}
        disabled={locked}
        className={`w-full mb-3 text-sm border-dashed ${locked ? "opacity-50 cursor-not-allowed" : "hover:bg-yellow-50"}`}
      >
        🎲 Assegna Risultati Casuali
      </Button>

      <ul className="space-y-2">
        {group.map((p, row) => (
          <motion.li
            key={p.nickname}
            layout
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
            className="p-2 rounded-md bg-blue-50 flex items-start gap-2"
          >
            <span className="shrink-0 whitespace-nowrap text-xs text-gray-500 pt-1.5" title="Postazione">
              🎮{row + 1}
            </span>
            <span className="flex-1 min-w-0 pt-1 break-words">
              {showSeeding && p.seeding ? <strong>#{p.seeding} </strong> : null}
              {participantLabel(p)}
            </span>

            <div className="shrink-0 flex gap-2 items-start">
              <select
                value={p.currentPosition}
                disabled={disabled}
                onChange={(e) =>
                  onChangePlayer(p.nickname, { currentPosition: e.target.value ? Number(e.target.value) : "" })
                }
                className={`border rounded px-2 py-1 text-sm ${
                  disabled
                    ? "bg-gray-300 text-gray-600 cursor-not-allowed"
                    : "bg-blue-500 text-white hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-400"
                }`}
              >
                <option value="">Posizione</option>
                {group.map((_, j) => {
                  const position = j + 1;
                  const available = !taken.includes(position) || p.currentPosition === position;
                  return available ? (
                    <option key={position} value={position}>
                      {position}
                    </option>
                  ) : null;
                })}
              </select>

              {showManualScore && (
                <div className="flex flex-col items-end gap-1">
                  <label className="bg-white text-black flex items-center cursor-pointer select-none text-sm whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={p.isManualScore}
                      disabled={disabled}
                      onChange={() =>
                        onChangePlayer(p.nickname, {
                          isManualScore: !p.isManualScore,
                          manualScore: p.isManualScore ? null : p.manualScore,
                        })
                      }
                      className="mr-1"
                    />
                    Manuale
                  </label>
                  {p.isManualScore && (
                    <input
                      type="number"
                      placeholder="Punti"
                      value={p.manualScore ?? ""}
                      disabled={disabled}
                      onChange={(e) =>
                        onChangePlayer(p.nickname, {
                          manualScore: e.target.value === "" ? null : Number(e.target.value),
                        })
                      }
                      className="bg-white text-black border rounded px-2 py-1 text-sm w-24"
                    />
                  )}
                </div>
              )}
            </div>
          </motion.li>
        ))}
      </ul>

      <Button
        variant="default"
        onClick={onSave}
        disabled={!allPositionsFilled || disabled}
        className={`mt-4 w-full ${!allPositionsFilled || disabled ? "opacity-50 cursor-not-allowed" : ""}`}
      >
        💾 Salva risultati
      </Button>
    </motion.div>
  );
}
