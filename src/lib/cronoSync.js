import { base44 } from '@/api/base44Client';

// Tutte le letture e scritture del cronoprogramma passano da qui:
// i dati veri stanno nell'app WorkFlow, questa app non ne tiene una copia.
async function chiama(body) {
  const res = await base44.functions.invoke('crono_api', body);
  const dati = res.data;
  if (dati?.error) {
    const dettaglio = String(dati?.detail?.error || dati.error);
    if (/x-api-key/i.test(dettaglio)) {
      throw new Error('chiave di collegamento non valida (CRONO_API_KEY diversa da quella di WorkFlow)');
    }
    throw new Error(dettaglio);
  }
  return dati;
}

// WorkFlow usa nomi di campo diversi dai nostri: qui si traducono in entrambe
// le direzioni, così l'interfaccia resta identica e i dati restano coerenti.
const daHub = (c) => ({
  ...c,
  persone: c.num_persone,
  ore_giornaliere: c.ore_giornaliere_persona,
  data_confermata: c.confermato === true,
});

const perHub = (c) => {
  const {
    persone, ore_giornaliere, data_confermata,
    num_persone, ore_giornaliere_persona, confermato, ...resto
  } = c;
  return {
    ...resto,
    num_persone: Number(persone ?? num_persone) || 0,
    ore_giornaliere_persona: Number(ore_giornaliere ?? ore_giornaliere_persona) || 0,
    confermato: data_confermata === true || confermato === true,
  };
};

// Restituisce { cantieri, programmazioni, supervisori, conteggi }
export const caricaCronoprogramma = async () => {
  const dati = await chiama({ mode: 'read' });
  return { ...dati, cantieri: (dati.cantieri || []).map(daHub) };
};

const senzaMetadati = (record) => {
  const {
    id, created_date, updated_date, created_by_id, created_by, is_sample, piano, ...campi
  } = record;
  return campi;
};

export const salvaCantiere = (cantiere) =>
  cantiere.id
    ? chiama({
        mode: 'write',
        operazione: 'update',
        entita: 'cantiere',
        id: cantiere.id,
        data: perHub(senzaMetadati(cantiere)),
        atteso_updated_date: cantiere.updated_date,
      })
    : chiama({ mode: 'write', operazione: 'create', entita: 'cantiere', data: perHub(senzaMetadati(cantiere)) });

export const eliminaCantiere = (id) =>
  chiama({ mode: 'write', operazione: 'delete', entita: 'cantiere', id });

export const salvaSupervisore = (supervisore) =>
  supervisore.id
    ? chiama({
        mode: 'write',
        operazione: 'update',
        entita: 'supervisore',
        id: supervisore.id,
        data: senzaMetadati(supervisore),
        atteso_updated_date: supervisore.updated_date,
      })
    : chiama({ mode: 'write', operazione: 'create', entita: 'supervisore', data: senzaMetadati(supervisore) });

export const eliminaSupervisore = (id) =>
  chiama({ mode: 'write', operazione: 'delete', entita: 'supervisore', id });