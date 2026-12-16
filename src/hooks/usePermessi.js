import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { SEZIONI_APP } from "@/lib/permissions";
import {
  matriceRuoloDaRecord, risolviPermessi, AZIONI, limitiRuoloDaRecord, limiteGiornataRuolo,
} from "@/lib/autorizzazioni";

// Profilo di accesso dell'utente collegato: nome, ruolo e permessi personali.
// Lo legge il server, così le modifiche fatte dall'amministratore compaiono
// anche sugli altri dispositivi senza dover uscire e rientrare.
export function useProfiloAccesso() {
  const { user } = useAuth();
  const email = (user?.email || "").toLowerCase();
  const { data } = useQuery({
    queryKey: ["mie-permissioni", email],
    queryFn: async () => (await base44.functions.invoke("mie_permissioni", {})).data,
    enabled: !!email,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 60000,
  });
  return data || null;
}

export function usePermessi() {
  const { user } = useAuth();
  const profilo = useProfiloAccesso();
  // La piattaforma assegna il ruolo base "user" agli inviti; l'app lo mappa su "collaboratore"
  const ruoloRaw = profilo?.ruolo || user?.role || "collaboratore";
  const ruolo = ruoloRaw === "user" ? "collaboratore" : ruoloRaw;
  const isAdmin = ruolo === "admin";
  const isGestore = isAdmin || ruolo === "responsabile_tecnico";
  const email = (user?.email || "").toLowerCase();

  // Permesso extra assegnato dall'amministratore: chi lo ha gestisce
  // l'inventario con gli stessi poteri dell'amministratore.
  const permessoExtra = profilo?.permessi_extra || user?.permessi_extra;
  // Eccezioni personali assegnate dall'amministratore nella schermata unica
  const override = profilo?.override || null;
  // Nome visualizzato scelto dall'amministratore
  const nome = profilo?.nome || user?.full_name || "";

  // La matrice dei ruoli si aggiorna da sola: le modifiche fatte
  // dall'amministratore arrivano anche a chi ha l'app già aperta.
  const { data: permessiRaw = [], isLoading } = useQuery({
    queryKey: ["permessi-sezione"],
    queryFn: () => base44.entities.PermessoSezione.list(),
    enabled: !!user,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 60000,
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
    // Il Programma mostra solo le giornate già pubblicate: è un'informazione
    // di servizio che ogni operatore deve poter consultare dal proprio
    // telefono, quindi resta visibile a tutti i ruoli senza dipendere
    // dalla matrice dei permessi.
    if (key === "programma") return true;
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
    nome,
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