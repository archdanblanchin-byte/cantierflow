import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";

// Orologio accanto alla matita: attivo = modifica solo nel giorno del record
// (fino a mezzanotte, ora italiana); spento = modifica sempre consentita.
export default function LimiteGiornataToggle({ attivo, onClick }) {
  return (
    <button
      type="button"
      aria-pressed={attivo}
      title={attivo ? "Modifica entro la giornata (fino alle 00:00)" : "Modifica sempre consentita"}
      aria-label={attivo ? "Limite entro la giornata attivo" : "Limite entro la giornata disattivato"}
      onClick={onClick}
      className={cn(
        "w-7 h-7 rounded-md flex items-center justify-center border transition-colors",
        attivo
          ? "bg-amber-500 text-white border-amber-500"
          : "bg-muted/40 text-muted-foreground border-border hover:bg-muted"
      )}
    >
      <Clock className="w-3.5 h-3.5" />
    </button>
  );
}