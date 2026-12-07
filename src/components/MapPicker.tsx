// Le 4 mappe proposte per la gara: cliccandone una la si sceglie, ricliccandola la si toglie.
import { motion } from "framer-motion";
import { mapDisplayName, mapImageUrl } from "@/lib/maps";

interface MapPickerProps {
  mapNames: string[];
  selectedMap: string;
  onSelect: (mapName: string) => void; // "" = nessuna mappa
}

export default function MapPicker({ mapNames, selectedMap, onSelect }: MapPickerProps) {
  return (
    <div className="w-full max-w-[1400px] mx-auto p-4">
      <h2 className="text-2xl font-bold text-center text-gray-800 mb-6">Seleziona la Mappa per la Gara Corrente</h2>

      {mapNames.length === 0 && (
        <p className="text-center text-gray-500 italic">Nessuna mappa disponibile da proporre.</p>
      )}

      <div className="flex justify-center gap-4 flex-wrap">
        {mapNames.map((mapName) => {
          const isSelected = selectedMap === mapName;
          const title = mapDisplayName(mapName);
          return (
            <motion.div
              key={mapName}
              className="relative flex flex-col items-center justify-center w-full sm:w-[calc(50%-8px)] lg:w-[calc(25%-12px)] p-2 rounded-xl shadow-lg cursor-pointer transition-all border-2"
              whileHover={{
                scale: 1.03,
                boxShadow: isSelected ? "0 0 15px rgba(50, 200, 50, 0.8)" : "0 5px 15px rgba(0,0,0,0.2)",
              }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onSelect(isSelected ? "" : mapName)}
              style={{
                backgroundColor: isSelected ? "#D1FAE5" : "#f3f4f6",
                borderColor: isSelected ? "#34D399" : "#e5e7eb",
              }}
            >
              <div
                className="w-full h-40 bg-cover bg-center rounded-lg mb-3 border border-gray-300"
                style={{ backgroundImage: `url(${mapImageUrl(mapName)})` }}
                title={title}
              />
              <div className={`text-lg font-semibold text-center ${isSelected ? "text-green-800" : "text-gray-800"}`}>
                {title}
              </div>
              {isSelected && (
                <motion.span
                  className="absolute top-2 right-2 text-2xl"
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1 }}
                >
                  ✅
                </motion.span>
              )}
            </motion.div>
          );
        })}
      </div>

      <p className="mt-8 text-center text-gray-600">
        Mappa Selezionata:
        <span className="font-bold text-lg text-purple-600 ml-2">
          {selectedMap ? mapDisplayName(selectedMap) : "Nessuna"}
        </span>
      </p>
    </div>
  );
}
