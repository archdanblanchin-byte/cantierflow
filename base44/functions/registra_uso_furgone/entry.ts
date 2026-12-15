import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { data, furgone_id, furgone_nome, collaboratore_id, collaboratore_nome,
      tipo_orario, ora_inizio, ora_fine, nota } = body;

    if (!data || !furgone_id || (!collaboratore_id && !collaboratore_nome)) {
      return Response.json({ error: 'Dati mancanti: data, furgone e conducente sono obbligatori' }, { status: 400 });
    }

    const orarioText = tipo_orario === 'fascia'
      ? `${ora_inizio || '—'} - ${ora_fine || '—'}`
      : 'Tutta la giornata';

    // 1. Crea il record di utilizzo
    const record = await base44.entities.UsoFurgone.create({
      data, furgone_id, furgone_nome,
      collaboratore_id, collaboratore_nome,
      tipo_orario: tipo_orario || 'tutta_giornata',
      ora_inizio, ora_fine, nota,
      user_email: user.email
    });

    // 2. Registra una nota sul furgone (visibile a tutti nel registro)
    const testoNota = `Uso registrato da ${collaboratore_nome || user.full_name || '—'} il ${data} (${orarioText})${nota ? `. Segnalazione: ${nota}` : ''}`;
    await base44.entities.NotaFurgone.create({
      furgone_id, furgone_nome,
      testo: testoNota,
      tipo: nota ? 'problema' : 'nota',
      autore_nome: user.full_name || collaboratore_nome || '—',
      autore_email: user.email || ''
    });

    return Response.json({ ok: true, record });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}