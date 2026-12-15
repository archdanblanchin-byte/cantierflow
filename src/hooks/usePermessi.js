import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { SEZIONI_APP } from "@/lib/permissions";
import {
  matriceRuoloDaRecord, risolviPermessi, AZIONI, limitiRuoloDaRecord, limiteGiornataRuolo,
} from "@/lib/autorizzazioni";

export function usePermessi() {
  const { user } = useAuth();
  // La piattaforma assegna il ruolo base "user" agli inviti; l'app lo mappa su "collaboratore"
  const ruoloRaw = user?.role || "collaboratore";
  const ruolo = ruoloRaw === "user" ? "collaboratore" : ruoloRaw;
  const isAdmin = ruolo === "admin";
  const isGestore = isAdmin || ruolo === "responsabile_tecnico";
  const email = (user?.email || "").toLowerCase();

  // Permesso extra assegnato dall'amministratore: chi lo ha gestisce
  // l'inventario con gli stessi poteri dell'amministratore.
  // me() non espone sempre i campi personalizzati del record Utente, quindi lo
  // recuperiamo dal record completo come fallback quando manca.
  const serveFallback = !!user?.email && !isAdmin && user?.permessi_extra === undefined;
  const { data: mioRecord } = useQuery({
    queryKey: ["mio-record", user?.email],
    queryFn: async () => {
      try {
        const res = await base44.entities.User.filter({ email: user.email }, "-created_date", 1, 0);
        return Array.isArray(res) ? res[0] : null;
      } catch {
        return null;
      }
    },
    enabled: serveFallback,
  });
  const permessoExtra = mioRecord?.permessi_extra ?? user?.permessi_extra;

  // Eccezioni personali assegnate dall'amministratore nella schermata unica
  const { data: mieiAccessi = [] } = useQuery({
    queryKey: ["persona-accesso", email],
    queryFn: () => base44.entities.PersonaAccesso.filter({ email: user.email }),
    enabled: !!email,
  });
  const override = Array.isArray(mieiAccessi) ? mieiAccessi[0] : null;

  const { data: permessiRaw = [], isLoading } = useQuery({
    queryKey: ["permessi-sezione"],
    queryFn: () => base44.entities.PermessoSezione.list(),
    enabled: !!user,
  });

  const effettivi = useMemo(() => {
    if (isAdmin) {
      const tutte = {};
      SEZIONI_APP.forEach((s) => {
        tutte[s.key] = [...AZIONI];
      });
      return tutte;
    }
    const matrice = matriceRuoloDaRecord(
      permessiRaw.find((p) => p.ruolo === ruolo),
      ruolo
    );
    return risolviPermessi({ matrice, override });
  }, [isAdmin, permessiRaw, ruolo, override]);

  // Limiti di modifica scelti per il ruolo (rapportini e timbrature):
  // true = si modifica solo nel giorno del record, false = sempre.
  const limiti = useMemo(
    () => (isAdmin ? {} : limitiRuoloDaRecord(permessiRaw.find((p) => p.ruolo === ruolo))),
    [isAdmin, permessiRaw, ruolo]
  );

  const limiteGiornata = (key) => (isAdmin ? false : limiteGiornataRuolo(limiti, key));

  const gestoreInventario =
    isAdmin ||
    permessoExtra === "inventario" ||
    !!override?.magazzino ||
    (effettivi.inventario || []).includes("modificare");

  const puoVedere = (key) => {
    if (isAdmin) return true;
    if (SEZIONI_APP.find((s) => s.key === key)?.adminOnly) return false;
    // Il Check-in settimanale è visibile a tutti i ruoli: la compilazione
    // è aperta a tutti, le statistiche restano riservate (gate dedicato).
    if (key === "checkin") return true;
    return !!effettivi[key];
  };

  // Verifica un'azione specifica (vedere, creare, modificare, eliminare)
  const puo = (key, azione) => {
    if (isAdmin) return true;
    if (SEZIONI_APP.find((s) => s.key === key)?.adminOnly) return false;
    return (effettivi[key] || []).includes(azione);
  };

  const sezioniPermesse = Object.keys(effettivi);

  return {
    ruolo,
    isAdmin,
    isGestore,
    gestoreInventario,
    sezioniPermesse,
    effettivi,
    puoVedere,
    puo,
    limiteGiornata,
    isLoading,
  };
}