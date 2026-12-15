import { AlertTriangle } from "lucide-react";
import { haDuplicati } from "@/lib/duplicatiProgrammazione";

const RIGHE = [
  { chiave: "cantieri", label: "Cantieri" },
  { chiave: "collaboratori", label: "Collaboratori" },
  { chiave: "furgoni", label: "Mezzi" },
];

// Cartellino di attenzione quando una giornata ha nomi doppi.
export default function AvvisoDuplicati({ duplicati }) {
  if (!haDuplicati(duplicati)) return null;

  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3">
      <div className="flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
        <p className="text-sm font-semibold text-amber-900">Attenzione: nomi doppi in questa giornata</p>
      </div>
      <div className="mt-2 space-y-1 pl-6">
        {RIGHE.map(({ chiave, label }) => {
          const nomi = duplicati[chiave] || [];
          if (nomi.length === 0) return null;
          return (
            <p key={chiave} className="text-xs text-amber-900">
              {label}: <span className="font-semibold text-red-600">{nomi.join(", ")}</span>
            </p>
          );
        })}
      </div>
    </div>
  );
}