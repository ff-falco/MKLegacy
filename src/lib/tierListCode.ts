// Codice tier list: la tier list (mappe per difficoltà + probabilità per fase)
// serializzata in JSON, compressa con pako e codificata in Base64, così si può
// copiare e incollare. Il TierListPage lo genera, la creazione del torneo lo legge.
import pako from "pako";
import type { TierlistPayload, TierMatrixRow } from "@/types";

/** Tier list usata quando non se ne indica una (o quella indicata non è valida). */
export const STANDARD_TIER_CODE =
  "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";

/** Tier con probabilità, nell'ordine dei punti dei grafici (charts[fase][indice]). */
export const PROBABILITY_TIERS = ["Facile", "Normale", "Difficile", "Goat", "Adlitam"] as const;

export function encodeTierList(payload: TierlistPayload): string {
  const compressed = pako.deflate(JSON.stringify(payload));
  let binary = "";
  for (const byte of compressed) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** Decodifica un codice; null se non è valido. */
export function decodeTierList(code: string): TierlistPayload | null {
  try {
    const binary = atob(code);
    const compressed = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return JSON.parse(pako.inflate(compressed, { to: "string" }));
  } catch {
    return null;
  }
}

/**
 * Trasforma un codice nella tabella salvata nel torneo: per ogni tier le tre
 * probabilità (charts[0] = Qualifica, charts[1] = Interna, charts[2] = Finale)
 * e i nomi file delle mappe. Ban ha sempre probabilità 0. null se il codice non è valido.
 */
export function tierMatrixFromCode(code: string): TierMatrixRow[] | null {
  const payload = decodeTierList(code);
  if (!payload?.tiers || !payload.charts) return null;

  const mapNamesOf = (tierName: string) => (payload.tiers[tierName] ?? []).map((item) => item.alt || "");

  const rows: TierMatrixRow[] = PROBABILITY_TIERS.map((tierName, index) => ({
    tierName,
    probQualifica: payload.charts[0]?.[index] || 0,
    probInterna: payload.charts[1]?.[index] || 0,
    probFinale: payload.charts[2]?.[index] || 0,
    mapNames: mapNamesOf(tierName),
  }));
  rows.push({ tierName: "Ban", probQualifica: 0, probInterna: 0, probFinale: 0, mapNames: mapNamesOf("Ban") });
  return rows;
}

/**
 * Tier list per un nuovo torneo: quella del codice indicato se valido,
 * altrimenti quella standard (usedDefault = true).
 */
export function resolveTierList(code: string): { tierList: TierMatrixRow[]; tierCode: string; usedDefault: boolean } {
  const custom = code.trim() ? tierMatrixFromCode(code.trim()) : null;
  if (custom) return { tierList: custom, tierCode: code.trim(), usedDefault: false };

  const standard = tierMatrixFromCode(STANDARD_TIER_CODE);
  if (!standard) throw new Error("Il codice tier list standard non è valido.");
  return { tierList: standard, tierCode: STANDARD_TIER_CODE, usedDefault: true };
}
