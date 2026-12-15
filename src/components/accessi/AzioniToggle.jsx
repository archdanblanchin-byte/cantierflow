import { Fragment } from "react";
import { Eye, Plus, Pencil, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

export const AZIONE_ICONE = { vedere: Eye, creare: Plus, modificare: Pencil, eliminare: Trash2 };
export const AZIONE_TITOLI = {
  vedere: "Vedere",
  creare: "Aggiungere",
  modificare: "Modificare",
  eliminare: "Eliminare",
};
export const AZIONI_ORDINE = ["vedere", "creare", "modificare", "eliminare"];

// Quattro pulsanti compatti (vedere / aggiungere / modificare / eliminare)
// per una sezione dell'app. "dopoModifica" inserisce un controllo subito
// accanto alla matita (usato dall'orologio del limite di modifica).
export default function AzioniToggle({ azioni = [], onToggle, disabled, dopoModifica = null }) {
  return (
    <div className="flex items-center gap-1 shrink-0">
      {AZIONI_ORDINE.map((azione) => {
        const Icon = AZIONE_ICONE[azione];
        const attiva = azioni.includes(azione);
        const bloccata = disabled || (azione !== "vedere" && !azioni.includes("vedere"));
        return (
          <Fragment key={azione}>
            <button
              type="button"
              title={AZIONE_TITOLI[azione]}
              aria-label={AZIONE_TITOLI[azione]}
              disabled={bloccata}
              onClick={() => onToggle(azione)}
              className={cn(
                "w-7 h-7 rounded-md flex items-center justify-center border transition-colors",
                attiva
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-muted/40 text-muted-foreground border-border hover:bg-muted",
                bloccata && "opacity-30 cursor-not-allowed"
              )}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
            {azione === "modificare" && dopoModifica}
          </Fragment>
        );
      })}
    </div>
  );
}