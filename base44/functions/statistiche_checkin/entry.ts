import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Calcola le statistiche aggregate del check-in settimanale.
// Legge tutte le risposte con il service role (lettura necessaria per
// aggregare i dati di tutto il team) ma restituisce SOLO medie aggregate:
// nessun dato personale o risposta individuale viene esposto.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const risposte = await base44.asServiceRole.entities.Risposta.list('-created_date', 1000);

    const CHIAVI = ['umore_gruppo', 'crescita_personale', 'chiarezza_direttive'];

    // Raggruppa per settimana
    const gruppi = {};
    risposte.forEach((r) => {
      if (!r.settimana) return;
      if (!gruppi[r.settimana]) gruppi[r.settimana] = [];
      gruppi[r.settimana].push(r);
    });

    const settimane = Object.keys(gruppi).sort();
    const perSettimana = settimane.map((s) => {
      const row = {
        settimana: `Sett. ${s.split('-')[1]}`,
        _raw: s,
        partecipanti: gruppi[s].length,
      };
      CHIAVI.forEach((k) => {
        const vals = gruppi[s].map((r) => r[k]).filter((v) => typeof v === 'number');
        row[k] = vals.length ? +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2) : null;
      });
      return row;
    });

    const ultima = perSettimana[perSettimana.length - 1];
    const penultima = perSettimana[perSettimana.length - 2];
    const statCorrenti = CHIAVI.map((k) => {
      const media = ultima?.[k] ?? null;
      const prev = penultima?.[k] ?? null;
      const trend = media !== null && prev !== null ? +(media - prev).toFixed(2) : null;
      return { key: k, media, trend };
    });

    return Response.json({
      perSettimana,
      statCorrenti,
      partecipantiUltima: ultima?.partecipanti ?? 0,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}