// Riepilogo delle mappe giocate, mostrato a torneo finito.
import { motion } from "framer-motion";
import { mapDisplayName, mapImageUrl } from "@/lib/maps";

interface PlayedMapsSummaryProps {
  chosenMaps: string[]; // una per gara, in ordine
  maxRaces: number;
}

interface PlayedMap {
  mapName: string;
  raceNumber: number;
}

function MapCard({ map, index, maxRaces }: { map: PlayedMap; index: number; maxRaces: number }) {
  const title = mapDisplayName(map.mapName);
  return (
    <motion.div
      className="w-full bg-white rounded-xl shadow-lg border border-gray-200 p-3 overflow-hidden"
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ delay: index * 0.05 }}
    >
      <div
        className="w-full h-24 bg-cover bg-center rounded-lg mb-2 border border-gray-300"
        style={{ backgroundImage: `url(${mapImageUrl(map.mapName)})` }}
        title={title}
      />
      <p className="text-center font-semibold text-gray-800 text-sm break-words leading-tight">{title}</p>
      {map.raceNumber > 1 && map.raceNumber < maxRaces && (
        <p className="text-center text-xs text-gray-500">Gara {map.raceNumber}</p>
      )}
    </motion.div>
  );
}

export default function PlayedMapsSummary({ chosenMaps, maxRaces }: PlayedMapsSummaryProps) {
  if (chosenMaps.length === 0) return null;

  const played = chosenMaps.map((mapName, i) => ({ mapName, raceNumber: i + 1 }));
  const sections = [
    {
      title: "Qualifica (Gara 1)",
      color: "border-green-500 text-green-700",
      maps: played.filter((m) => m.raceNumber === 1),
    },
    {
      title: `Gare Intermedie (${played.filter((m) => m.raceNumber > 1 && m.raceNumber !== maxRaces).length})`,
      color: "border-blue-500 text-blue-700",
      maps: played.filter((m) => m.raceNumber > 1 && m.raceNumber !== maxRaces),
    },
    {
      title: `Finale (Gara ${maxRaces})`,
      color: "border-red-500 text-red-700",
      maps: played.filter((m) => m.raceNumber !== 1 && m.raceNumber === maxRaces),
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full max-w-5xl mt-6 p-6 bg-gray-50 shadow-2xl rounded-2xl border border-gray-300"
    >
      <h2 className="text-2xl font-bold mb-6 text-center text-purple-700">🗺️ Riepilogo Mappe Giocate</h2>
      <div className="space-y-6">
        {sections
          .filter((section) => section.maps.length > 0)
          .map((section) => (
            <section key={section.title}>
              <h3 className={`text-xl font-bold mb-3 border-b-2 pb-1 ${section.color}`}>{section.title}</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {section.maps.map((map, i) => (
                  <MapCard key={map.raceNumber} map={map} index={i} maxRaces={maxRaces} />
                ))}
              </div>
            </section>
          ))}
      </div>
    </motion.div>
  );
}
