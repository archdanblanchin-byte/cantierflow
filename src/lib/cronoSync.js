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

// Restituisce { cantieri, programmazioni, supervisori, impostazioni, revisione }
export const caricaCronoprogramma = () => chiama({ mode: 'read' });

const senzaMetadati = (record) => {
  const { id, created_date, updated_date, created_by_id, piano, ...campi } = record;
  return campi;
};

export const salvaCantiere = (cantiere) =>
  cantiere.id
    ? chiama({
        mode: 'write',
        operazione: 'update',
        entita: 'cantiere',
        id: cantiere.id,
        data: senzaMetadati(cantiere),
        atteso_updated_date: cantiere.updated_date,
      })
    : chiama({ mode: 'write', operazione: 'create', entita: 'cantiere', data: senzaMetadati(cantiere) });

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

export const salvaImpostazione = (chiave, valore) =>
  chiama({ mode: 'write', operazione: 'create', entita: 'impostazione', data: { chiave, valore: String(valore) } });