import { useQueryClient } from "@tanstack/react-query";
import { startOfDay, addDays } from "date-fns";
import { toast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import TimbraturaEditDialog from "@/components/timbrature/TimbraturaEditDialog";

export default function ModificaTimbraturaGiorno({ timbratura, cantieri, onClose }) {
  const queryClient = useQueryClient();

  async function salva(payload) {
    await base44.entities.Timbratura.update(timbratura.id, payload);
    const aggiornaTimbrature = Promise.all(
      ["timbrature-mese", "storico-timbrature", "timbrature-giornata", "timbrature-giornaliere"]
        .map(key => queryClient.invalidateQueries({ queryKey: [key] }))
    );
    const giorni = new Set([timbratura.data_ora, payload.data_ora].map(data => startOfDay(new Date(data)).toISOString()));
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
      toast({ title: "Timbratura aggiornata" });
    }
  }

  return <TimbraturaEditDialog
    open
    timbratura={timbratura}
    cantieri={cantieri}
    onOpenChange={v => { if (!v) onClose(); }}
    onSave={salva}
    onSaveError={() => toast({ title: "Impossibile salvare la timbratura", description: "Riprova.", variant: "destructive" })}
  />;
}