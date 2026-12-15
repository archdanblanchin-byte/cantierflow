import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Profilo di accesso dell'utente collegato: nome visualizzato, ruolo e
// permessi personali assegnati dall'amministratore.
// Letto con il ruolo di servizio: le modifiche fatte in "Utenti e accessi"
// arrivano sempre all'interessato, anche sugli altri dispositivi.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const email = (user.email || '').toLowerCase();
    if (!email) {
      return Response.json({
        nome: user.full_name || '',
        ruolo: user.role || 'collaboratore',
        permessi_extra: '',
        override: null,
      });
    }

    const [utenti, accessi] = await Promise.all([
      base44.asServiceRole.entities.User.list(),
      base44.asServiceRole.entities.PersonaAccesso.list(),
    ]);

    const utente = (utenti || []).find((u) => (u.email || '').toLowerCase() === email) || null;
    const accesso = (accessi || []).find((a) => (a.email || '').toLowerCase() === email) || null;

    // Il ruolo scelto dall'amministratore nella schermata Utenti e accessi
    // vince; l'amministratore di piattaforma resta sempre amministratore.
    let ruolo = utente?.role || accesso?.ruolo || user.role || 'collaboratore';
    if (accesso?.ruolo && accesso.ruolo !== 'admin') ruolo = accesso.ruolo;
    if (utente?.role === 'admin' || user.role === 'admin') ruolo = 'admin';
    if (ruolo === 'user') ruolo = 'collaboratore';

    return Response.json({
      nome: accesso?.nome || utente?.full_name || user.full_name || '',
      ruolo,
      permessi_extra: utente?.permessi_extra || (accesso?.magazzino ? 'inventario' : ''),
      override: accesso
        ? {
            id: accesso.id,
            sezioni_extra: accesso.sezioni_extra || [],
            sezioni_negate: accesso.sezioni_negate || [],
            azioni_extra: accesso.azioni_extra || {},
            azioni_negate: accesso.azioni_negate || {},
            magazzino: accesso.magazzino === true,
            rapportino_manuale: accesso.rapportino_manuale === true,
          }
        : null,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}