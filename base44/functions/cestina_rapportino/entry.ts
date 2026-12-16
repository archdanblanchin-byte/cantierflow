import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Sposta un rapportino nel cestino (o lo ripristina) senza perdere i dati.
// Passa dal service role perché un rapportino già inviato non è modificabile
// direttamente dall'utente: qui si controlla che sia l'autore o un admin.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { id, azione } = await req.json().catch(() => ({}));
    if (!id || !['cestina', 'ripristina'].includes(azione)) {
      return Response.json({ error: 'id e azione sono obbligatori' }, { status: 400 });
    }

    const record = await base44.entities.Rapportino.get(id).catch((e) =>
      e.status === 404 ? null : Promise.reject(e)
    );
    if (!record) return Response.json({ error: 'Rapportino non trovato' }, { status: 404 });

    const autorizzato = user.role === 'admin' || record.created_by_id === user.id;
    if (!autorizzato) return Response.json({ error: 'Forbidden' }, { status: 403 });

    const dati =
      azione === 'cestina'
        ? { eliminato: true, eliminato_il: new Date().toISOString(), eliminato_da: user.email }
        : { eliminato: false, eliminato_il: null, eliminato_da: null };

    await base44.asServiceRole.entities.Rapportino.update(id, dati);
    return Response.json({ ok: true, azione });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}