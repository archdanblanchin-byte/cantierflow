import { base44 } from '@/api/base44Client';

// Giorno di calendario italiano (Europe/Rome) di un istante
export const giornoRoma = (istante = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(new Date(istante));

// I rapportini nel cestino spariscono da tutte le liste ma restano nel database
// fino a fine giornata, così si possono recuperare.
export const NASCOSTI = { eliminato: { $ne: true } };

export const spostaNelCestino = (rapportino, utente) =>
  base44.entities.Rapportino.update(rapportino.id, {
    eliminato: true,
    eliminato_il: new Date().toISOString(),
    eliminato_da: utente?.email || '',
  });

export const ripristina = (rapportino) =>
  base44.entities.Rapportino.update(rapportino.id, {
    eliminato: false,
    eliminato_il: null,
    eliminato_da: null,
  });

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
    await Promise.all(scaduti.map((v) => base44.entities.Rapportino.delete(v.id)));
  }
  return lista.filter((v) => !scaduti.includes(v));
}