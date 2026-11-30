import { useQueryClient } from "@tanstack/react-query";
import { startOfDay, addDays } from "date-fns";
import { toast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import TimbraturaEditDialog from "@/components/timbrature/TimbraturaEditDialog";
import TimbraturaAddDialog from "@/components/timbrature/TimbraturaAddDialog";

export default function ModificaTimbraturaGiorno({ timbratura, cantieri, giorno, collaboratore, prefillCantiereId, onClose }) {
  const queryClient = useQueryClient();

  async function salva(payload) {
    if (timbratura) await base44.entities.Timbratura.update(timbratura.id, payload);
    else await base44.entities.Timbratura.create(payload);
    const aggiornaTimbrature = Promise.all(
      ["timbrature-mese", "storico-timbrature", "timbrature-giornata", "timbrature-giornaliere"]
        .map(key => queryClient.invalidateQueries({ queryKey: [key] }))
    );
    const giorni = new Set([timbratura?.data_ora, payload.data_ora].filter(Boolean).map(data => startOfDay(new Date(data)).toISOString()));
    const esiti = await Promise.allSettled([...giorni].map(inizio =>
      base44.functions.invoke("sync_rapportini_giornata", {
        inizio,
        fine: addDays(new Date(inizio), 1).toISOString(),
      })
    ));
    await Promise.all([
      aggiornaTimbrature,
      queryClient.invalidateQueries({ queryKey: ["rapportini-all"] }),
      queryClient.invalidateQueries({ queryKey: ["rapportini"] }),
    ]);
    if (esiti.some(esito => esito.status === "rejected")) {
      toast({ title: "Timbratura salvata", description: "Non è stato possibile riallineare tutti i rapportini." });
    } else {
      toast({ title: timbratura ? "Timbratura aggiornata" : "Timbratura aggiunta" });
    }
  }

  const props = {
    open: true, cantieri, onSave: salva,
    onOpenChange: v => { if (!v) onClose(); },
    onSaveError: () => toast({ title: "Impossibile salvare la timbratura", description: "Riprova.", variant: "destructive" }),
  };
  return timbratura
    ? <TimbraturaEditDialog {...props} timbratura={timbratura} />
    : <TimbraturaAddDialog {...props} prefillData={giorno} prefillCantiereId={prefillCantiereId} collaboratoreFisso={collaboratore} />;
}