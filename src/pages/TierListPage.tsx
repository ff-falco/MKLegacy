// Editor della tier list: si trascinano le mappe nelle tier e si regolano le
// probabilità di ogni tier per fase. Il risultato è un codice da incollare
// quando si crea il torneo (vedi src/lib/tierListCode.ts).
import { useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ALL_MAPS, compareMaps, mapImageUrl } from "@/lib/maps";
import { decodeTierList, encodeTierList } from "@/lib/tierListCode";
import type { MapImage, TierName, TierlistPayload } from "@/types";

const TIERS: { label: TierName; emoji: string }[] = [
  { label: "Facile", emoji: "👶🏼" },
  { label: "Normale", emoji: "😐" },
  { label: "Difficile", emoji: "😡" },
  { label: "Goat", emoji: "🐐" },
  { label: "Adlitam", emoji: "👹" },
  { label: "Ban", emoji: "❌" },
];

// Punti dei grafici: una probabilità per tier, Ban escluso
const pointNames = TIERS.filter((tier) => tier.label !== "Ban").map((tier) => tier.emoji);
const chartNames = ["Qualifica", "Normale", "Finale"];

// Probabilità iniziali (0–5). Righe: fasi; colonne: Facile, Normale, Difficile, Goat, Adlitam
const DEFAULT_CHARTS = [
  [3, 2, 4, 0, 1],
  [1, 3, 2, 0, 1],
  [2, 4, 3, 0, 1],
];

const emptyTiers = (): Record<TierName, MapImage[]> => ({
  Facile: [],
  Normale: [],
  Difficile: [],
  Goat: [],
  Adlitam: [],
  Ban: [],
});

type DragSource = TierName | "available";

export default function TierListPage() {
  const [charts, setCharts] = useState(DEFAULT_CHARTS);
  const [visiblePoints, setVisiblePoints] = useState(DEFAULT_CHARTS.map((row) => row.map(() => true)));
  const [available, setAvailable] = useState<MapImage[]>(ALL_MAPS);
  const [tiers, setTiers] = useState(emptyTiers);

  const [showCode, setShowCode] = useState(false);
  const [uniqueCode, setUniqueCode] = useState("");
  const [showFinalChoice, setShowFinalChoice] = useState(false);
  const [inputCode, setInputCode] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);

  /* ------------------------- Grafici ------------------------- */

  const togglePoint = (chartIndex: number, pointIndex: number) =>
    setVisiblePoints((prev) =>
      prev.map((row, c) => (c === chartIndex ? row.map((v, p) => (p === pointIndex ? !v : v)) : row)),
    );

  const handleValueChange = (chartIndex: number, pointIndex: number, delta: number) =>
    setCharts((prev) =>
      prev.map((row, c) =>
        c === chartIndex ? row.map((v, p) => (p === pointIndex ? Math.max(0, Math.min(5, v + delta)) : v)) : row,
      ),
    );

  /* ---------------------- Drag & drop ---------------------- */

  const handleDragStart = (e: React.DragEvent<HTMLElement>, item: MapImage, from: DragSource) => {
    e.dataTransfer.setData("text/plain", JSON.stringify({ item, from }));
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => e.preventDefault();

  const readDrop = (e: React.DragEvent<HTMLDivElement>): { item: MapImage; from: DragSource } | null => {
    e.preventDefault();
    try {
      return JSON.parse(e.dataTransfer.getData("text/plain"));
    } catch {
      return null;
    }
  };

  const removeFromTier = (from: DragSource, item: MapImage) => {
    if (from === "available") return;
    setTiers((prev) => ({ ...prev, [from]: prev[from].filter((i) => i.id !== item.id) }));
  };

  const handleDropOnTier = (e: React.DragEvent<HTMLDivElement>, tier: TierName) => {
    const drop = readDrop(e);
    if (!drop || tiers[tier].some((i) => i.id === drop.item.id)) return;
    removeFromTier(drop.from, drop.item);
    setTiers((prev) => ({ ...prev, [tier]: [...prev[tier], drop.item] }));
    if (drop.from === "available") setAvailable((prev) => prev.filter((i) => i.id !== drop.item.id));
  };

  const handleDropOnAvailable = (e: React.DragEvent<HTMLDivElement>) => {
    const drop = readDrop(e);
    if (!drop || available.some((i) => i.id === drop.item.id)) return;
    removeFromTier(drop.from, drop.item);
    setAvailable((prev) => [...prev, drop.item].sort(compareMaps));
  };

  /* ------------------------- Codice ------------------------- */

  // Le mappe non assegnate finiscono in `defaultTier`, poi si genera il codice
  const saveTierlist = (defaultTier: TierName) => {
    const finalTiers = { ...tiers, [defaultTier]: [...tiers[defaultTier], ...available] };
    setTiers(finalTiers);
    const payload: TierlistPayload = { tiers: finalTiers, charts, visiblePoints, timestamp: Date.now() };
    setUniqueCode(encodeTierList(payload));
    setShowFinalChoice(false);
    setShowCode(true);
    setAvailable([]);
  };

  const handleConfirm = () => (available.length > 0 ? setShowFinalChoice(true) : saveTierlist("Normale"));

  const handleCancel = () => {
    setTiers(emptyTiers());
    setAvailable(ALL_MAPS);
  };

  const handleLoadCode = () => {
    setLoadError(null);
    if (!inputCode.trim()) return setLoadError("Inserisci il codice per caricare la Tier List.");

    const payload = decodeTierList(inputCode.trim());
    if (!payload) {
      return setLoadError("Codice non valido o Tier List corrotta. Assicurati di aver copiato l'intera stringa.");
    }
    // Le immagini si ricollegano per nome file: l'URL salvato nel codice può essere vecchio
    const loaded = emptyTiers();
    for (const tier of TIERS) {
      loaded[tier.label] = (payload.tiers[tier.label] ?? []).map((item) => ({ ...item, src: mapImageUrl(item.alt) }));
    }
    setTiers(loaded);
    setCharts(payload.charts);
    setVisiblePoints(payload.visiblePoints);
    setAvailable([]);
    setInputCode("");
  };

  return (
    <div className="min-h-screen w-screen flex flex-col items-center justify-start bg-gradient-to-b from-purple-100 to-white overflow-x-hidden">
      <div className="flex flex-col items-center justify-start w-full px-4 sm:px-6 lg:px-10 py-6 flex-grow">
        <h1 className="text-3xl sm:text-4xl md:text-6xl font-extrabold text-purple-700 text-center mb-8 leading-tight">
          🏅 MK Legacy Tier List Maker
        </h1>
        <p className="text-gray-600 text-xl text-center max-w-3xl mb-10">
          Il codice generato contiene tutti i dati per ricostruire la tua Tier List in qualsiasi momento!
        </p>

        {/* --- SEZIONE CARICAMENTO CODICE --- */}
        <div className="w-full max-w-4xl bg-white p-6 rounded-xl shadow-lg mb-8 border border-purple-200">
          <h2 className="text-2xl font-bold text-purple-700 mb-4 text-center">⬇️ Carica Tier List da Codice</h2>
          <div className="flex flex-col sm:flex-row gap-3">
            <textarea
              value={inputCode}
              onChange={(e) => {
                setInputCode(e.target.value);
                setLoadError(null);
              }}
              placeholder="Incolla qui il codice Tier List..."
              rows={2}
              className={`flex-1 p-2 border rounded-lg resize-none font-mono text-sm ${loadError ? "border-red-500" : "border-gray-300"}`}
            />
            <button
              onClick={handleLoadCode}
              className="w-full sm:w-auto px-6 py-2 bg-purple-500 text-white rounded-lg hover:bg-purple-600 transition self-stretch"
            >
              Carica
            </button>
          </div>
          {loadError && <p className="mt-2 text-sm text-red-500 text-center font-medium">{loadError}</p>}
        </div>
        {/* --- FINE SEZIONE CARICAMENTO --- */}

        {/* CONTAINER PRINCIPALE TIERS + SIDEBAR */}
        <div className="w-full max-w-6xl flex flex-col md:flex-row gap-6">
          {/* --- CATEGORIE TIERS --- */}
          <div className="flex-1 space-y-4 flex flex-col">
            {TIERS.map((tier) => (
              <div key={tier.label} className="flex flex-col gap-2">
                <h3 className="text-xl font-bold text-center">
                  {tier.label}
                  <span className="block text-2xl mt-1">{tier.emoji}</span>
                </h3>

                <div
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDropOnTier(e, tier.label)}
                  className="flex flex-wrap justify-center gap-2 sm:gap-3 bg-white border border-gray-200 rounded-lg min-h-[90px] p-3 transition-all"
                >
                  {tiers[tier.label].length === 0 ? (
                    <div className="text-sm text-gray-400 italic">Trascina qui</div>
                  ) : (
                    tiers[tier.label].map((it) => (
                      <img
                        key={it.id}
                        src={it.src}
                        alt={it.alt ?? ""}
                        draggable
                        onDragStart={(e) => handleDragStart(e, it, tier.label)}
                        className="w-16 sm:w-20 md:w-24 h-auto object-cover rounded-md cursor-grab shadow hover:scale-105 transition-transform"
                      />
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* --- SIDEBAR DESTRO: IMMAGINI DISPONIBILI --- */}
          <div className="w-full md:w-60 flex-shrink-0">
            <div className="md:sticky md:top-6 flex flex-col max-h-[90vh]">
              <h2 className="text-lg font-semibold mb-3 text-center">Mappe disponibili</h2>
              <div
                onDragOver={handleDragOver}
                onDrop={handleDropOnAvailable}
                className="flex flex-col gap-3 bg-white border border-dashed border-gray-300 rounded-lg p-4 overflow-y-auto max-h-[80vh] flex-grow"
              >
                {available.length === 0 ? (
                  <div className="text-sm text-gray-400 italic">Nessuna immagine disponibile</div>
                ) : (
                  available.map((img) => (
                    <img
                      key={img.id}
                      src={img.src}
                      alt={img.alt ?? ""}
                      draggable
                      onDragStart={(e) => handleDragStart(e, img, "available")}
                      className="w-24 h-24 object-cover rounded-md cursor-grab shadow hover:scale-105 transition-transform"
                    />
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* --- TITOLO SEMPLICE SOPRA I GRAFICI --- */}
        <div className="w-full text-center mt-12">
          <h2 className="text-xl sm:text-2xl font-bold text-purple-700">📊 Scelta delle Probabilità</h2>
          <p className="text-gray-600 text-sm">Controlla e regola le difficoltà nelle fasi del torneo.</p>
        </div>

        {/* --- CONTAINER GRAFICI --- */}
        <div className="mt-8 w-full max-w-5xl flex flex-row gap-4 overflow-x-auto">
          {charts.map((points, chartIndex) => {
            const data = points.map((y, i) => ({
              name: pointNames[i],
              value: visiblePoints[chartIndex][i] ? y : null,
            }));

            return (
              <div key={chartIndex} className="p-4 bg-purple-50 rounded-2xl shadow-md min-w-[180px] flex-1">
                <h3 className="text-lg font-semibold mb-2 text-purple-800">{chartNames[chartIndex]}</h3>

                <div className="h-40">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis domain={[0, 5]} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="value"
                        stroke="#8b5cf6"
                        strokeWidth={3}
                        dot={{ r: 6 }}
                        activeDot={{ r: 8 }}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex justify-between mt-3">
                  {points.map((_, pointIndex) => (
                    <div key={pointIndex} className="flex flex-col items-center">
                      <input
                        type="checkbox"
                        checked={visiblePoints[chartIndex][pointIndex]}
                        onChange={() => togglePoint(chartIndex, pointIndex)}
                        className="accent-purple-600 h-4 w-4"
                      />
                      <span className="text-xs mt-1">{pointNames[pointIndex]}</span>
                      <div className="flex mt-1 gap-1">
                        <button
                          onClick={() => handleValueChange(chartIndex, pointIndex, +1)}
                          className="bg-purple-200 hover:bg-purple-300 text-xs rounded px-2"
                        >
                          ↑
                        </button>
                        <button
                          onClick={() => handleValueChange(chartIndex, pointIndex, -1)}
                          className="bg-purple-200 hover:bg-purple-300 text-xs rounded px-2"
                        >
                          ↓
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* ACTIONS */}
        <div className="flex flex-col sm:flex-row gap-3 sm:gap-6 mt-8">
          <button
            onClick={handleConfirm}
            className="w-full sm:w-auto px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition"
          >
            OK
          </button>
          <button onClick={handleCancel} className="px-6 py-2 bg-gray-200 rounded-lg hover:bg-gray-300">
            Annulla
          </button>
        </div>
      </div>

      {/* 1. POPUP CODICE UNIVOCO */}
      {showCode && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/50 z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-lg mx-4 flex flex-col gap-4">
            <h3 className="text-lg font-semibold text-purple-700">Il tuo codice univoco </h3>
            <textarea
              readOnly
              value={uniqueCode}
              rows={6}
              className="w-full p-2 border rounded text-xs text-gray-800 font-mono resize-none overflow-y-scroll bg-white text-black"
              onFocus={(e) => e.target.select()}
              style={{ overflowWrap: "break-word" }}
            />
            <p className="mt-2 text-sm text-gray-500 text-center">
              Conserva questo codice: incollalo nella casella "Carica Tier List" per ricostruirla o alla creazione del
              torneo per usarla.
            </p>
            <button
              onClick={() => setShowCode(false)}
              className="mt-2 px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700 transition"
            >
              Chiudi
            </button>
          </div>
        </div>
      )}

      {/* 2. POPUP DI SCELTA FINALE */}
      {showFinalChoice && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/50 z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-80 flex flex-col gap-4">
            <h3 className="text-xl font-semibold text-purple-700 text-center">Mappe non selezionate</h3>
            <p className="text-gray-600 text-center">
              Ci sono <strong>{available.length}</strong> mappe rimanenti. Dove vuoi inserirle?
            </p>

            <div className="flex justify-between gap-3">
              <button
                onClick={() => saveTierlist("Normale")}
                className="flex-1 px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 transition"
              >
                Normale 😐
              </button>
              <button
                onClick={() => saveTierlist("Ban")}
                className="flex-1 px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 transition"
              >
                Ban ❌
              </button>
            </div>
            <button
              onClick={() => setShowFinalChoice(false)}
              className="mt-2 text-sm text-gray-500 hover:text-gray-700"
            >
              Torna Indietro
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
