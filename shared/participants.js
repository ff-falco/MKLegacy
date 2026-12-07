// Regole sui partecipanti, condivise tra frontend (import da file, iscrizione)
// e server (endpoint che aggiungono o sostituiscono partecipanti).
//
// Il nickname identifica il giocatore in tutto il torneo (risultati, serie...).
// Il nickname è facoltativo: chi non ce l'ha viene identificato dal nome, che
// viene salvato anche come nickname; a schermo si vede solo il nome.

/**
 * @typedef {{ name: string, nickname?: string, seeding: number | null, line?: number }} ParticipantInput
 */

/**
 * Identificativo del giocatore: il nickname, o il nome se il nickname manca.
 * @param {{ name?: string, nickname?: string }} p
 */
export function participantKey(p) {
  return (p.nickname ?? "").trim() || (p.name ?? "").trim();
}

/**
 * Come mostrare il giocatore: "Nome (Nickname)", o solo "Nome" se non ha un nickname suo.
 * @param {{ name: string, nickname: string }} p
 */
export function participantLabel(p) {
  return p.nickname && p.nickname !== p.name ? `${p.name} (${p.nickname})` : p.name;
}

/**
 * Errori di una lista di partecipanti (vuota se va bene).
 * Regole: nome obbligatorio; identificativi (nickname, o nome se manca) unici
 * senza distinguere maiuscole; seed unici tra 1 e totalPlayers (o assenti);
 * non più di totalPlayers partecipanti. Se un elemento ha `line`, l'errore cita la riga del file.
 * @param {ParticipantInput[]} participants
 * @param {number} totalPlayers
 * @returns {string[]}
 */
export function participantListErrors(participants, totalPlayers) {
  const errors = [];
  const where = (p, index) => (p.line ? `Riga ${p.line}` : `Partecipante ${index + 1}`);

  if (participants.length > totalPlayers) {
    errors.push(`Ci sono ${participants.length} partecipanti, ma il torneo ne prevede ${totalPlayers}.`);
  }

  const keys = new Map();
  const seedings = new Map();
  participants.forEach((p, index) => {
    if (!p.name?.trim()) errors.push(`${where(p, index)}: manca il nome.`);

    const key = participantKey(p);
    if (key) {
      const previous = keys.get(key.toLowerCase());
      if (previous === undefined) keys.set(key.toLowerCase(), where(p, index).toLowerCase());
      else if (p.nickname?.trim()) errors.push(`${where(p, index)}: il nickname "${key}" è già usato (${previous}).`);
      else
        errors.push(
          `${where(p, index)}: "${key}" è già usato (${previous}). Senza nickname il giocatore è riconosciuto dal nome: aggiungi un nickname per distinguerli.`,
        );
    }

    if (p.seeding != null) {
      if (!Number.isInteger(p.seeding) || p.seeding < 1 || p.seeding > totalPlayers) {
        errors.push(`${where(p, index)}: il seed deve essere un numero da 1 a ${totalPlayers}.`);
      } else if (seedings.has(p.seeding)) {
        errors.push(`${where(p, index)}: il seed ${p.seeding} è già usato (${seedings.get(p.seeding)}).`);
      } else seedings.set(p.seeding, where(p, index).toLowerCase());
    }
  });

  return errors;
}

/**
 * Dà a chi non ha seed uno dei seed liberi (tra 1 e totalPlayers), a caso.
 * La lista deve essere già valida (vedi participantListErrors).
 * @template {{ seeding: number | null }} T
 * @param {T[]} participants
 * @param {number} totalPlayers
 * @returns {T[]}
 */
export function assignMissingSeeds(participants, totalPlayers) {
  const used = new Set(participants.map((p) => p.seeding).filter((s) => s != null));
  const free = Array.from({ length: totalPlayers }, (_, i) => i + 1).filter((s) => !used.has(s));
  for (let i = free.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [free[i], free[j]] = [free[j], free[i]];
  }
  return participants.map((p) => (p.seeding != null ? p : { ...p, seeding: free.pop() ?? null }));
}
