import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { format } from "date-fns";

// Determina se l'utente corrente può creare un rapportino MANUALE (senza timbro).
// - Autorizzazione permanente concessa dall'amministratore (permesso personale).
// - Oppure un PermessoRapportino valido per la giornata di oggi.
export function usePermessoRapportinoManuale() {
  const { user } = useAuth();
  const ruoloRaw = user?.role || "collaboratore";
  const ruolo = ruoloRaw === "user" ? "collaboratore" : ruoloRaw;
  const isAdmin = ruolo === "admin";
  const today = format(new Date(), "yyyy-MM-dd");

  const { data: permessi = [], isLoading } = useQuery({
    queryKey: ["permesso-rapportino", user?.email],
    queryFn: () => base44.entities.PermessoRapportino.list(),
    enabled: !!user,
  });

  const { data: accessi = [] } = useQuery({
    queryKey: ["persona-accesso", (user?.email || "").toLowerCase()],
    queryFn: () => base44.entities.PersonaAccesso.filter({ email: user.email }),
    enabled: !!user?.email,
  });
  const permanente = (Array.isArray(accessi) ? accessi[0] : null)?.rapportino_manuale === true;

  const permessoOggi = (permessi || []).find(
    (p) =>
      (p.user_email || "").toLowerCase() === (user?.email || "").toLowerCase() &&
      p.data === today
  );

  // Nessuno (nemmeno l'admin) crea un rapportino manuale di default:
  // serve un'autorizzazione valida per oggi o un permesso permanente concesso dall'amministratore.
  const canCreate = !!permessoOggi || permanente;

  return { canCreate, isAdmin, permessoOggi, permanente, isLoading };
}