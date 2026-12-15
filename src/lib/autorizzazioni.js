import { PERMESSI_DEFAULT } from "@/lib/permissions";

// Azioni gestibili per ogni sezione dell'app.
export const AZIONI = ["vedere", "creare", "modificare", "eliminare"];

// Sezioni per cui si può scegliere se la modifica vale solo nel giorno del
// record (fine giornata italiana) oppure sempre.
export const SEZIONI_LIMITE_GIORNATA = ["rapportini", "timbratura"];

// Limiti salvati sul ruolo: { sezione: true } = solo entro la giornata.
// Senza scelta salvata il limite resta attivo, come è sempre stato.
export function limitiRuoloDaRecord(record) {
  return record?.limiti_giornata || {};
}

export function limiteGiornataRuolo(limiti, sezioneKey) {
  if (!SEZIONI_LIMITE_GIORNATA.includes(sezioneKey)) return false;
  return limiti?.[sezioneKey] !== false;
}

// Azioni concesse di default a un ruolo su una sezione.
// - Il magazzino resta in sola consultazione finché l'amministratore non
//   assegna esplicitamente la gestione (permesso "magazzino").
// - L'ospite parte sempre in sola lettura.
export function azioniDefault(ruolo, sezioneKey) {
  if (ruolo === "admin") return [...AZIONI];
  if (sezioneKey === "inventario" || ruolo === "ospite") return ["vedere"];
  if (ruolo === "responsabile_tecnico") return [...AZIONI];
  if (ruolo === "capocantiere") return ["vedere", "creare", "modificare"];
  return ["vedere", "creare"];
}

// Matrice di default di un ruolo: { sezione: [azioni] }
export function matriceRuoloDefault(ruolo) {
  const out = {};
  (PERMESSI_DEFAULT[ruolo] || []).forEach((key) => {
    out[key] = azioniDefault(ruolo, key);
  });
  return out;
}

// Matrice salvata su PermessoSezione. I record vecchi hanno solo
// "sezioni_permesse": in quel caso le azioni derivano dal ruolo.
export function matriceRuoloDaRecord(record, ruolo) {
  if (record?.azioni && Object.keys(record.azioni).length > 0) return record.azioni;
  const sezioni = record?.sezioni_permesse || PERMESSI_DEFAULT[ruolo] || [];
  const out = {};
  sezioni.forEach((key) => {
    out[key] = azioniDefault(ruolo, key);
  });
  return out;
}

// Permessi effettivi = matrice del ruolo + eccezioni della singola persona.
export function risolviPermessi({ matrice, override }) {
  const effettivi = {};
  Object.entries(matrice || {}).forEach(([sezione, azioni]) => {
    if (Array.isArray(azioni) && azioni.includes("vedere")) {
      effettivi[sezione] = [...azioni];
    }
  });
  if (!override) return effettivi;

  (override.sezioni_negate || []).forEach((sezione) => {
    delete effettivi[sezione];
  });
  (override.sezioni_extra || []).forEach((sezione) => {
    if (!effettivi[sezione]) effettivi[sezione] = ["vedere"];
  });
  Object.entries(override.azioni_extra || {}).forEach(([sezione, azioni]) => {
    if (!Array.isArray(azioni) || azioni.length === 0) return;
    const unite = Array.from(new Set([...(effettivi[sezione] || []), ...azioni]));
    effettivi[sezione] = unite.includes("vedere") ? unite : ["vedere", ...unite];
  });
  Object.entries(override.azioni_negate || {}).forEach(([sezione, azioni]) => {
    if (!effettivi[sezione] || !Array.isArray(azioni)) return;
    const restanti = effettivi[sezione].filter((a) => !azioni.includes(a));
    if (restanti.length === 0 || !restanti.includes("vedere")) {
      delete effettivi[sezione];
    } else {
      effettivi[sezione] = restanti;
    }
  });
  return effettivi;
}

// Differenza tra permessi effettivi e matrice del ruolo: è ciò che serve
// salvare come eccezione personale.
export function calcolaOverride({ effettivi, matrice }) {
  const sezioni_extra = [];
  const sezioni_negate = [];
  const azioni_extra = {};
  const azioni_negate = {};
  const chiavi = new Set([...Object.keys(matrice || {}), ...Object.keys(effettivi || {})]);

  chiavi.forEach((sezione) => {
    const ruoloAzioni = matrice?.[sezione] || [];
    const personaAzioni = effettivi?.[sezione] || [];
    if (personaAzioni.length > 0 && ruoloAzioni.length === 0) sezioni_extra.push(sezione);
    if (personaAzioni.length === 0 && ruoloAzioni.length > 0) sezioni_negate.push(sezione);
    const inPiu = personaAzioni.filter((a) => !ruoloAzioni.includes(a));
    const inMeno = ruoloAzioni.filter((a) => !personaAzioni.includes(a));
    if (inPiu.length > 0 && personaAzioni.length > 0) azioni_extra[sezione] = inPiu;
    if (inMeno.length > 0 && personaAzioni.length > 0) azioni_negate[sezione] = inMeno;
  });

  return { sezioni_extra, sezioni_negate, azioni_extra, azioni_negate };
}

// Riepilogo leggibile dei permessi effettivi.
export function sintesiPermessi(effettivi) {
  const sezioni = Object.keys(effettivi || {});
  const scrittura = sezioni.filter((s) => (effettivi[s] || []).some((a) => a !== "vedere"));
  return { sezioni: sezioni.length, scrittura: scrittura.length };
}