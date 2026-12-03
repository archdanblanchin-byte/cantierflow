import React, { useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { PenLine, Users2, ListChecks } from "lucide-react";
import StatCard from "@/components/stats/StatCard";
import GraficoAndamento from "@/components/stats/GraficoAndamento";
import AccountButton from "@/components/AccountButton";
import { DOMANDE, settimanaCorrente } from "@/lib/domande";
import { puoVedereStatistiche } from "@/lib/checkinAccess";

export default function Statistiche() {
  const settimana = settimanaCorrente();
  const { data: user } = useQuery({ queryKey: ["me"], queryFn: () => base44.auth.me() });
  const puòVedere = puoVedereStatistiche(user);

  // Statistiche aggregate calcolate server-side: nessun dato individuale esposto.
  const { data, isLoading } = useQuery({
    queryKey: ["statistiche-checkin"],
    queryFn: async () => {
      const res = await base44.functions.invoke("statistiche_checkin");
      return res.data;
    },
  });

  const perSettimana = data?.perSettimana ?? [];
  const statCorrenti = useMemo(
    () =>
      DOMANDE.map((d) => {
        const s = (data?.statCorrenti ?? []).find((x) => x.key === d.key);
        return { domanda: d, media: s?.media ?? null, trend: s?.trend ?? null };
      }),
    [data]
  );

  const ultimaSett = perSettimana[perSettimana.length - 1];

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-4 pt-10 md:pt-16 pb-24">
        <div className="flex flex-wrap justify-between items-start gap-4 mb-10">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-primary font-semibold mb-2">
              Dashboard · Settimana {settimana.split("-")[1]}
            </p>
            <h1 className="text-3xl md:text-4xl font-bold text-foreground">Andamento del team</h1>
            {ultimaSett && (
              <p className="text-muted-foreground mt-2 flex items-center gap-1.5">
                <Users2 className="w-4 h-4" /> {ultimaSett.partecipanti} risposte nell'ultima settimana
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {puòVedere && (
              <Link to="/risposte-team">
                <Button variant="outline" className="rounded-full px-5">
                  <ListChecks className="w-4 h-4 mr-2" /> Risposte del team
                </Button>
              </Link>
            )}
            <Link to="/checkin">
              <Button className="rounded-full px-5">
                <PenLine className="w-4 h-4 mr-2" /> Compila check-in
              </Button>
            </Link>
            <AccountButton />
          </div>
        </div>

        {!puòVedere ? (
          <div className="bg-card border border-border rounded-3xl p-12 text-center">
            <p className="text-xl font-semibold mb-2">Accesso riservato</p>
            <p className="text-muted-foreground">
              Le statistiche del check-in sono visibili solo all'amministratore, a Enrico e a Jack.
            </p>
          </div>
        ) : isLoading ? (
          <div className="flex justify-center py-20">
            <div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin" />
          </div>
        ) : perSettimana.length === 0 ? (
          <div className="bg-card border border-border rounded-3xl p-12 text-center">
            <p className="text-xl font-semibold mb-2">Ancora nessuna risposta</p>
            <p className="text-muted-foreground">
              Le statistiche appariranno appena i ragazzi compileranno il primo check-in.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid md:grid-cols-3 gap-4">
              {statCorrenti.map((s, i) => (
                <StatCard key={s.domanda.key} domanda={s.domanda} media={s.media} trend={s.trend} index={i} />
              ))}
            </div>
            <GraficoAndamento dati={perSettimana} />
          </div>
        )}
      </div>
    </div>
  );
}