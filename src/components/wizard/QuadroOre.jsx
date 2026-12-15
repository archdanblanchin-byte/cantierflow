import { useState } from "react";
import { ChevronDown, CheckCircle2, AlertTriangle, AlertCircle } from "lucide-react";
import { fmtOre } from "@/lib/timbratureUtils";
import { cn } from "@/lib/utils";

/**
 * Quadro ore compatto: in primo piano solo le ore che mancano da assegnare,
 * con il dettaglio del calcolo apribile su richiesta.
 */
export default function QuadroOre({ oreLavoratori = 0, oreExtra = 0, oreNormali = 0, className }) {
  const [aperto, setAperto] = useState(false);
  const delta = oreLavoratori - oreExtra - oreNormali;
  const pareggio = Math.abs(delta) < 0.01;
  const sforato = delta < -0.01;
  const Icona = pareggio ? CheckCircle2 : sforato ? AlertCircle : AlertTriangle;

  const testo = pareggio
    ? "Ore in pareggio"
    : sforato
      ? `Sforato di ${fmtOre(Math.abs(delta))}`
      : `Mancano ${fmtOre(delta)}`;

  return (
    <div
      className={cn(
        "rounded-xl border overflow-hidden",
        pareggio && "border-emerald-300 bg-emerald-50/60",
        sforato && "border-red-300 bg-red-50/60",
        !pareggio && !sforato && "border-amber-300 bg-amber-50/60",
        className
      )}
    >
      <button
        type="button"
        onClick={() => setAperto((v) => !v)}
        className="w-full flex items-center gap-2 px-3 py-2 text-left"
        aria-expanded={aperto}
      >
        <Icona
          className={cn(
            "w-4 h-4 shrink-0",
            pareggio ? "text-emerald-600" : sforato ? "text-red-600" : "text-amber-600"
          )}
        />
        <div className="flex-1 min-w-0">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Ore da assegnare</p>
          <p
            className={cn(
              "text-sm font-bold",
              pareggio ? "text-emerald-800" : sforato ? "text-red-700" : "text-amber-800"
            )}
          >
            {testo}
          </p>
        </div>
        <span className="text-[11px] text-muted-foreground">{aperto ? "Chiudi" : "Dettagli"}</span>
        <ChevronDown
          className={cn("w-4 h-4 text-muted-foreground transition-transform", aperto && "rotate-180")}
        />
      </button>

      {aperto && (
        <div className="border-t border-border/60 bg-card/70 divide-y divide-border/60 text-[12px]">
          <div className="flex justify-between items-center px-3 py-1.5">
            <span className="text-muted-foreground">Ore lavoratori</span>
            <span className="font-semibold">{fmtOre(oreLavoratori)}</span>
          </div>
          <div className="flex justify-between items-center px-3 py-1.5">
            <span className="text-muted-foreground">− Ore extra</span>
            <span className="font-semibold text-amber-600">−{fmtOre(oreExtra)}</span>
          </div>
          <div className="flex justify-between items-center px-3 py-1.5">
            <span className="text-muted-foreground">− Ore preventivate</span>
            <span className="font-semibold text-primary">−{fmtOre(oreNormali)}</span>
          </div>
          <div className="flex justify-between items-center px-3 py-1.5 font-bold">
            <span>Residuo</span>
            <span>{delta < 0 ? "−" : ""}{fmtOre(Math.abs(delta))}</span>
          </div>
        </div>
      )}
    </div>
  );
}