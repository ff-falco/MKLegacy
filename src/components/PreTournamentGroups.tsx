// Gironi della prima gara nel pre-torneo. Per scambiare due giocatori si trascina
// uno sopra l'altro, oppure si clicca il primo e poi il secondo (va anche col touch).
import { useState } from "react";
import { motion } from "framer-motion";
import { serieLetter } from "@/lib/races";
import { participantLabel } from "@shared/participants.js";
import { racePoints } from "@shared/scoring.js";
import type { Participant } from "@/types";

interface PreTournamentGroupsProps {
  groups: Participant[][];
  stations: number;
  seriesCount: number;
  seriesIncrement: number;
  threshold: number;
  onSwap: (nicknameA: string, nicknameB: string) => void;
}

// Tipo dei dati trascinati: distingue un giocatore da un file o da altro
const DRAG_TYPE = "application/x-mklegacy-player";

export default function PreTournamentGroups({
  groups,
  stations,
  seriesCount,
  seriesIncrement,
  threshold,
  onSwap,
}: PreTournamentGroupsProps) {
  const [selected, setSelected] = useState<string | null>(null); // primo giocatore cliccato
  const [dragged, setDragged] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);

  const swap = (a: string, b: string) => {
    setSelected(null);
    setDragged(null);
    setDropTarget(null);
    if (a !== b) onSwap(a, b);
  };

  const handleClick = (nickname: string) => {
    if (selected === null) setSelected(nickname);
    else if (selected === nickname) setSelected(null);
    else swap(selected, nickname);
  };

  return (
    <div className="flex flex-wrap justify-center gap-6 w-full max-w-[2400px] mb-10">
      {groups.map((group, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="w-full sm:w-64 bg-white rounded-2xl shadow-md p-4 border border-gray-200"
        >
          <h3 className="text-lg font-semibold mb-3 text-center">🎮 Girone {serieLetter(i)}</h3>
          <ul className="space-y-2">
            {group.map((p, index) => {
              // Anteprima: chi salirebbe/scenderebbe e quanti punti prenderebbe in questa posizione
              const promoted = index < threshold && i !== 0;
              const relegated = index >= group.length - threshold && i !== seriesCount - 1;
              const points = racePoints({ position: index + 1, serie: i + 1, stations, seriesCount, seriesIncrement });

              const isSelected = selected === p.nickname;
              const isTarget = dropTarget === p.nickname && dragged !== p.nickname;
              const background = isTarget
                ? "bg-purple-100"
                : promoted
                  ? "bg-green-100"
                  : relegated
                    ? "bg-red-100"
                    : "bg-white";
              const ring = isSelected
                ? "ring-2 ring-blue-500"
                : isTarget
                  ? "ring-2 ring-purple-500"
                  : "border border-gray-200";

              return (
                <li
                  key={p.nickname}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData(DRAG_TYPE, p.nickname);
                    e.dataTransfer.effectAllowed = "move";
                    setDragged(p.nickname);
                    setSelected(null);
                  }}
                  onDragEnd={() => {
                    setDragged(null);
                    setDropTarget(null);
                  }}
                  onDragOver={(e) => {
                    if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dropTarget !== p.nickname) setDropTarget(p.nickname);
                  }}
                  onDragLeave={() => setDropTarget((current) => (current === p.nickname ? null : current))}
                  onDrop={(e) => {
                    const from = e.dataTransfer.getData(DRAG_TYPE);
                    if (!from) return;
                    e.preventDefault();
                    swap(from, p.nickname);
                  }}
                  onClick={() => handleClick(p.nickname)}
                  title="Trascina su un altro giocatore, o clicca qui e poi sull'altro, per scambiarli"
                  className={`p-2 rounded-md ${background} ${ring} text-gray-800 flex justify-between items-center cursor-grab select-none transition ${
                    dragged === p.nickname ? "opacity-40" : ""
                  }`}
                >
                  <span>
                    <strong>{p.seeding ? `#${p.seeding}` : "—"}</strong> {participantLabel(p)}
                  </span>
                  <span className="text-sm text-green-700 whitespace-nowrap ml-2 shrink-0">+ {points}</span>
                </li>
              );
            })}
          </ul>
        </motion.div>
      ))}
    </div>
  );
}
