import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Giorno di calendario italiano (Europe/Rome) di un istante
const giornoRoma = (istante) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(new Date(istante));

// Cancella definitivamente i rapportini nel cestino da giorni precedenti.
// Quelli eliminati oggi restano recuperabili fino a fine giornata.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const rapportini = base44.asServiceRole.entities.Rapportino;
    const { items } = await rapportini.filter({ eliminato: true }, { sort: 'eliminato_il', limit: 500 });

    const oggi = giornoRoma(new Date());
    const scaduti = items.filter((r) => !r.eliminato_il || giornoRoma(r.eliminato_il) !== oggi);
    await Promise.allSettled(scaduti.map((r) => rapportini.delete(r.id)));

    return Response.json({ eliminati: scaduti.length });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}