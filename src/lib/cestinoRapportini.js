import { base44 } from '@/api/base44Client';

// Giorno di calendario italiano (Europe/Rome) di un istante
export const giornoRoma = (istante = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(new Date(istante));

// I rapportini nel cestino spariscono da tutte le liste ma restano nel database
// fino a fine giornata, così si possono recuperare.
export const NASCOSTI = { eliminato: { $ne: true } };

// Passa dal server: un rapportino già inviato non è modificabile dal client,
// ma autore e amministratore possono comunque spostarlo nel cestino.
export const spostaNelCestino = (rapportino) =>
  base44.functions.invoke('cestina_rapportino', { id: rapportino.id, azione: 'cestina' });

export const ripristina = (rapportino) =>
  base44.functions.invoke('cestina_rapportino', { id: rapportino.id, azione: 'ripristina' });

export const eliminaDefinitivamente = (rapportino) =>
  base44.entities.Rapportino.delete(rapportino.id);

// Voci del cestino ancora recuperabili oggi (quelle dei giorni scorsi vengono
// cancellate definitivamente al primo accesso).
export async function caricaCestino() {
  const page = await base44.entities.Rapportino.filter(
    { eliminato: true },
    { sort: '-eliminato_il', limit: 200 }
  );
  const lista = page?.items || (Array.isArray(page) ? page : []);
  const oggi = giornoRoma();
  const scaduti = lista.filter((v) => !v.eliminato_il || giornoRoma(v.eliminato_il) !== oggi);
  if (scaduti.length) {
    await Promise.allSettled(scaduti.map((v) => base44.entities.Rapportino.delete(v.id)));
  }
  return lista.filter((v) => !scaduti.includes(v));
}