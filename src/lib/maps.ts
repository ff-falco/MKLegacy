// Immagini delle mappe. Stanno tutte in Mappecontorneo2/ con nome "<coppa>-<nome>.png":
// per aggiungerne una basta mettere lì il PNG. Il nome file è l'identificativo
// della mappa nelle tier list e nel torneo, quindi rinominarlo rompe i codici già creati.
import type { MapImage } from "@/types";

// Vite include le immagini nel build e restituisce l'URL di ognuna.
const files = import.meta.glob<string>("/Mappecontorneo2/*.{png,jpg,jpeg,gif}", {
  eager: true,
  import: "default",
});

/** Nome leggibile dal nome file: "4-mushroomgorge.png" → "mushroomgorge". */
export function mapDisplayName(fileName: string): string {
  if (!fileName) return "N/D";
  const dot = fileName.lastIndexOf(".");
  const base = dot > 0 ? fileName.slice(0, dot) : fileName;
  const dash = base.indexOf("-");
  return dash !== -1 ? base.slice(dash + 1).trim() : base;
}

/** Ordinamento alfabetico per nome leggibile. */
export function compareMaps(a: MapImage, b: MapImage): number {
  return mapDisplayName(a.alt).localeCompare(mapDisplayName(b.alt), undefined, { sensitivity: "base" });
}

/** Tutte le mappe, in ordine alfabetico. */
export const ALL_MAPS: MapImage[] = Object.entries(files)
  .map(([path, url], index) => ({ id: index + 1, src: url, alt: path.split("/").pop() ?? "" }))
  .sort(compareMaps);

const byFileName = new Map(ALL_MAPS.map((map) => [map.alt, map]));

/** URL dell'immagine di una mappa, o un segnaposto con il nome se il file non c'è. */
export function mapImageUrl(fileName: string): string {
  return (
    byFileName.get(fileName)?.src ??
    `https://placehold.co/300x160/999999/FFFFFF?text=${encodeURIComponent(mapDisplayName(fileName))}`
  );
}

/** true se esiste un'immagine per questo nome file. */
export const hasMapImage = (fileName: string) => byFileName.has(fileName);
