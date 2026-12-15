import { stessoGiornoRoma } from "@/lib/giornoRoma";

export { stessoGiornoRoma };

export function autoreRapportino(report, user) {
  return !!user?.id && !!report && (report.autore_invio_id ? report.autore_invio_id === user.id : report.created_by_id ? report.created_by_id === user.id : !!user.email && report.created_by === user.email);
}

// limiteGiornata = true: la modifica si chiude a mezzanotte (ora italiana);
// false: la modifica resta possibile anche nei giorni successivi.
export function modificaRapportino(report, user, now, limiteGiornata = true) {
  if (!report || !user) return false;
  if (user.role === 'admin') return true;
  const entroGiornata = (valore) => !limiteGiornata || stessoGiornoRoma(valore, now);
  if (report.stato === 'inviato') return autoreRapportino(report, user) && entroGiornata(report.inviato_il || report.data);
  return entroGiornata(report.data) && !!user.email && (report.user_email === user.email || (report.partecipanti_email || []).some((email) => email?.toLowerCase() === user.email.toLowerCase()));
}