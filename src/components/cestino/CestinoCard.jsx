import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { RotateCcw, Trash2, Calendar, Clock, User } from "lucide-react";
import { fmtOre } from "@/lib/timbratureUtils";

export default function CestinoCard({ voce, onRipristina, onElimina }) {
  const giorno = voce.data
    ? format(new Date(voce.data), "EEEE d MMMM yyyy", { locale: it })
    : "Senza data";
  const ora = voce.eliminato_il ? format(new Date(voce.eliminato_il), "HH:mm") : "";

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold truncate">{voce.cantiere_nome || "Cantiere"}</p>
          <p className="text-xs text-muted-foreground capitalize flex items-center gap-1 mt-0.5">
            <Calendar className="w-3.5 h-3.5" />
            {giorno}
          </p>
        </div>
        <Badge variant="secondary" className="shrink-0">
          {voce.stato === "inviato" ? "Inviato" : "Bozza"}
        </Badge>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {voce.ore_totali_squadra > 0 && <span>{fmtOre(voce.ore_totali_squadra)} ore</span>}
        {voce.user_email && (
          <span className="flex items-center gap-1 truncate">
            <User className="w-3.5 h-3.5" />
            {voce.user_email}
          </span>
        )}
        {ora && (
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            eliminato alle {ora}
          </span>
        )}
      </div>

      <div className="flex gap-2">
        <Button size="sm" className="gap-1.5 flex-1" onClick={() => onRipristina(voce)}>
          <RotateCcw className="w-4 h-4" />
          Ripristina
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="gap-1.5 text-destructive"
          onClick={() => onElimina(voce)}
        >
          <Trash2 className="w-4 h-4" />
          Elimina
        </Button>
      </div>
    </div>
  );
}