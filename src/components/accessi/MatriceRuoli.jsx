import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Save, Lock, Loader2 } from "lucide-react";
import { RUOLI, SEZIONI_APP } from "@/lib/permissions";
import { matriceRuoloDaRecord } from "@/lib/autorizzazioni";
import { useToast } from "@/components/ui/use-toast";
import AzioniToggle from "./AzioniToggle";

// Matrice delle sezioni e delle azioni consentite a ogni ruolo.
export default function MatriceRuoli() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [matrici, setMatrici] = useState(null);
  const [saving, setSaving] = useState(false);

  const { data: existing = [], isLoading } = useQuery({
    queryKey: ["permessi-sezione"],
    queryFn: () => base44.entities.PermessoSezione.list(),
  });

  useEffect(() => {
    if (isLoading) return;
    const map = {};
    RUOLI.forEach((r) => {
      const rec = existing.find((p) => p.ruolo === r.key);
      map[r.key] = { id: rec?.id || null, azioni: matriceRuoloDaRecord(rec, r.key) };
    });
    setMatrici(map);
  }, [isLoading, existing]);

  const toggle = (ruoloKey, sezioneKey, azione) => {
    setMatrici((prev) => {
      const correnti = prev[ruoloKey].azioni[sezioneKey] || [];
      let prossime;
      if (azione === "vedere") {
        prossime = correnti.includes("vedere") ? [] : ["vedere"];
      } else if (correnti.includes(azione)) {
        prossime = correnti.filter((a) => a !== azione);
      } else {
        prossime = [...correnti, azione];
      }
      if (prossime.length > 0 && !prossime.includes("vedere")) prossime = ["vedere", ...prossime];
      return {
        ...prev,
        [ruoloKey]: {
          ...prev[ruoloKey],
          azioni: { ...prev[ruoloKey].azioni, [sezioneKey]: prossime },
        },
      };
    });
  };

  const salva = async () => {
    setSaving(true);
    try {
      for (const ruolo of RUOLI) {
        if (ruolo.key === "admin") continue;
        const { id, azioni } = matrici[ruolo.key];
        const pulita = {};
        Object.entries(azioni).forEach(([sezione, elenco]) => {
          if (Array.isArray(elenco) && elenco.includes("vedere")) pulita[sezione] = elenco;
        });
        const sezioni = Object.keys(pulita);
        if (id) {
          await base44.entities.PermessoSezione.update(id, {
            sezioni_permesse: sezioni,
            azioni: pulita,
          });
        } else {
          await base44.entities.PermessoSezione.create({
            ruolo: ruolo.key,
            sezioni_permesse: sezioni,
            azioni: pulita,
          });
        }
      }
      queryClient.invalidateQueries({ queryKey: ["permessi-sezione"] });
      toast({ title: "Permessi salvati", description: "Le modifiche valgono per tutti gli utenti del ruolo" });
    } catch (e) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (isLoading || !matrici) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => <Skeleton key={i} className="h-48 rounded-xl" />)}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground leading-relaxed">
        Per ogni ruolo scegli quali sezioni vede e cosa può fare: vedere, aggiungere,
        modificare, eliminare. L'ospite parte in sola lettura. Le eccezioni per una
        singola persona si impostano dalla sua scheda.
      </p>

      {RUOLI.map((r) => {
        const bloccato = r.key === "admin";
        const azioniRuolo = matrici[r.key]?.azioni || {};
        const conteggio = Object.values(azioniRuolo).filter((a) => a?.includes("vedere")).length;
        return (
          <Card key={r.key} className="p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className={`w-8 h-8 rounded-lg ${r.color} flex items-center justify-center shrink-0`}>
                  {bloccato ? (
                    <Lock className="w-4 h-4 text-white" />
                  ) : (
                    <span className="text-white text-xs font-bold">{r.label[0]}</span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-sm truncate">{r.label}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{r.descrizione}</p>
                </div>
              </div>
              <Badge variant="secondary" className="shrink-0">
                {bloccato ? "Tutte" : `${conteggio} sezioni`}
              </Badge>
            </div>

            <div className="space-y-1">
              {SEZIONI_APP.map((s) => {
                const azioni = bloccato
                  ? ["vedere", "creare", "modificare", "eliminare"]
                  : azioniRuolo[s.key] || [];
                return (
                  <div
                    key={s.key}
                    className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${bloccato ? "opacity-60" : "hover:bg-accent/50"}`}
                  >
                    <s.icon className="w-4 h-4 text-muted-foreground shrink-0" />
                    <span className="text-sm flex-1 min-w-0 truncate">{s.label}</span>
                    <AzioniToggle
                      azioni={azioni}
                      disabled={bloccato || s.adminOnly}
                      onToggle={(azione) => toggle(r.key, s.key, azione)}
                    />
                  </div>
                );
              })}
            </div>
          </Card>
        );
      })}

      <Button onClick={salva} disabled={saving} className="w-full gap-2">
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
        Salva matrice dei ruoli
      </Button>
    </div>
  );
}