// Tabella della tier list del torneo: mappe per tier e probabilità per fase.
import { hasMapImage, mapDisplayName, mapImageUrl } from "@/lib/maps";
import type { TierMatrixRow } from "@/types";

const PHASES = ["Qualifica", "Gara Interna", "Finale"];

function tierColor(tierName: string): string {
  if (["Goat", "Adlitam", "Difficile"].includes(tierName)) return "text-red-700 font-bold";
  if (tierName === "Facile") return "text-green-700 font-bold";
  if (tierName === "Ban") return "text-gray-500 italic";
  return "text-gray-900";
}

export default function TierListPreview({ tierList }: { tierList: TierMatrixRow[] }) {
  if (tierList.length === 0) {
    return (
      <p className="text-gray-500 italic text-center">
        Schema Tier List non disponibile. Verrà usata la lista mappe completa.
      </p>
    );
  }

  const totalMaps = tierList.reduce((sum, tier) => sum + (tier.mapNames?.length ?? 0), 0);

  return (
    <table className="min-w-full bg-white border border-gray-300 rounded-lg shadow-sm">
      <thead>
        <tr className="bg-gray-100">
          <th className="py-1 px-2 text-left text-sm font-semibold text-gray-600 border-b">Tier</th>
          <th className="py-1 px-2 text-center text-sm font-semibold text-gray-600 border-b">Mappe ({totalMaps})</th>
          {PHASES.map((phase) => (
            <th key={phase} className="py-1 px-2 text-center text-sm font-semibold text-gray-600 border-b">
              {phase} (Probabilità)
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {tierList.map((tier) => (
          <tr key={tier.tierName} className="border-b hover:bg-gray-50 align-top">
            <td className={`py-2 px-4 text-sm font-medium ${tierColor(tier.tierName)}`}>{tier.tierName}</td>
            <td className="py-2 px-4 text-sm text-gray-700">
              <div className="flex flex-wrap gap-2 justify-center">
                {tier.mapNames.length === 0 && <span className="italic text-gray-400">Nessuna mappa</span>}
                {tier.mapNames.map((mapName) =>
                  hasMapImage(mapName) ? (
                    <img
                      key={mapName}
                      src={mapImageUrl(mapName)}
                      alt={mapDisplayName(mapName)}
                      title={mapDisplayName(mapName)}
                      className="w-14 h-12 object-cover rounded-md shadow-sm"
                    />
                  ) : (
                    <span key={mapName} className="text-xs bg-gray-100 p-1 rounded">
                      {mapDisplayName(mapName)}
                    </span>
                  ),
                )}
              </div>
            </td>
            {[tier.probQualifica, tier.probInterna, tier.probFinale].map((prob, i) => (
              <td key={i} className="py-2 px-4 text-center text-sm">
                {prob}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
