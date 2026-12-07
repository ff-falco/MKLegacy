// Lettura della lista partecipanti da un file .txt. Una riga per partecipante:
//
//   Nome - Nickname - Seed
//
// I campi sono sempre in quest'ordine. Nome e nickname possono contenere spazi.
// Nickname e seed sono facoltativi: si lasciano vuoti ("Mario Rossi - - 3") o,
// se sono in fondo, si omettono ("Mario Rossi - Mario", "Mario Rossi").
// Chi non ha seed ne riceve uno a caso tra quelli liberi (lo assegna il server).
// I trattini attaccati alle parole fanno parte del nome ("Anna-Maria Bianchi").
// Le righe vuote vengono ignorate.
import { participantListErrors } from "@shared/participants.js";

export interface FileParticipant {
  line: number; // riga del file, per i messaggi d'errore
  name: string;
  nickname: string; // "" = nessun nickname
  seeding: number | null; // null = da assegnare a caso
}

const DASHES = "-–—"; // trattino normale, o quelli che Word/telefono mettono al suo posto
const isDash = (char: string | undefined) => char !== undefined && DASHES.includes(char);
const isBlankOrEdge = (char: string | undefined) => char === undefined || /\s/.test(char);

/**
 * Divide una riga nei campi (da 1 a 3).
 * Separatori: i trattini con uno spazio (o un altro trattino, o l'inizio/fine riga)
 * accanto. Se non ce ne sono, vale anche il formato compatto "Nome-Nick-3".
 */
function splitFields(line: string): string[] {
  const chars = [...line];
  const separators = chars
    .map((char, i) => ({ char, i }))
    .filter(
      ({ char, i }) =>
        isDash(char) &&
        (isBlankOrEdge(chars[i - 1]) || isBlankOrEdge(chars[i + 1]) || isDash(chars[i - 1]) || isDash(chars[i + 1])),
    )
    .map(({ i }) => i);

  if (separators.length === 0) {
    const compact = line.split(new RegExp(`[${DASHES}]`));
    if (compact.length === 3 && /^#?\d+$/.test(compact[2].trim())) return compact;
    return [line]; // solo il nome (eventuali trattini fanno parte del nome)
  }

  const fields: string[] = [];
  let start = 0;
  for (const i of separators) {
    fields.push(chars.slice(start, i).join(""));
    start = i + 1;
  }
  fields.push(chars.slice(start).join(""));
  return fields;
}

/**
 * Legge il contenuto del file e controlla la lista. Restituisce i partecipanti
 * e gli errori (con il numero di riga): se ci sono errori non va importato nulla.
 */
export function parseParticipantsFile(
  text: string,
  totalPlayers: number,
): { participants: FileParticipant[]; errors: string[] } {
  const participants: FileParticipant[] = [];
  const errors: string[] = [];

  text
    .replace(/^\uFEFF/, "") // BOM dei file salvati da Blocco note
    .split(/\r?\n/)
    .forEach((raw, index) => {
      const line = index + 1;
      if (!raw.trim()) return;

      const fields = splitFields(raw.trim()).map((field) => field.trim());
      if (fields.length > 3) {
        errors.push(`Riga ${line}: troppi trattini, il formato è "Nome - Nickname - Seed".`);
        return;
      }
      const [name, nickname = "", seedText = ""] = fields;
      const seed = seedText.replace(/^#/, "");
      if (seed && !/^\d+$/.test(seed)) {
        errors.push(`Riga ${line}: il seed "${seedText}" non è un numero.`);
        return;
      }
      participants.push({ line, name, nickname, seeding: seed ? Number(seed) : null });
    });

  if (participants.length === 0 && errors.length === 0) errors.push("Il file è vuoto.");
  errors.push(...participantListErrors(participants, totalPlayers));
  return { participants, errors };
}
