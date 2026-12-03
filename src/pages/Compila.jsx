import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Send, BarChart3, Lock } from "lucide-react";
import { Link } from "react-router-dom";
import confetti from "canvas-confetti";
import ScalaDomanda from "@/components/checkin/ScalaDomanda";
import AccountButton from "@/components/AccountButton";
import { domandeAttuali, settimanaCorrente, finestraAperta, prossimaApertura } from "@/lib/domande";
import { puoVedereStatistiche } from "@/lib/checkinAccess";

export default function Compila() {
  const [risposte, setRisposte] = useState({});
  const settimana = settimanaCorrente();
  const domande = domandeAttuali(settimana);
  const aperta = finestraAperta();
  const queryClient = useQueryClient();

  const { data: user } = useQuery({ queryKey: ["me"], queryFn: () => base44.auth.me() });
  const puòVedere = puoVedereStatistiche(user);

  const { data: giaInviata, isLoading } = useQuery({
    queryKey: ["mia-risposta", settimana, user?.id],
    enabled: !!user,
    queryFn: async () => {
      const r = await base44.entities.Risposta.filter({ settimana, created_by_id: user.id });
      return Array.isArray(r) && r.length > 0;
    },
  });

  const invia = useMutation({
    mutationFn: () =>
      base44.entities.Risposta.create({
        settimana,
        data_invio: new Date().toISOString().split("T")[0],
        membro_nome: user?.full_name || user?.email,
        ...risposte,
      }),
    onSuccess: () => {
      confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
      queryClient.invalidateQueries({ queryKey: ["mia-risposta"] });
      queryClient.invalidateQueries({ queryKey: ["statistiche-checkin"] });
    },
  });

  const completo = domande.every((d) => risposte[d.key]);

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-2xl mx-auto px-4 pt-10 md:pt-16 pb-24">
        <div className="flex justify-between items-start mb-10">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-primary font-semibold mb-2">
              Check-in del venerdì · Settimana {settimana.split("-")[1]}
            </p>
            <h1 className="text-3xl md:text-4xl font-bold text-foreground">Come è andata questa settimana?</h1>
            <p className="text-muted-foreground mt-2">3 domande veloci, 30 secondi.</p>
          </div>
          <div className="flex items-center gap-2">
            {puòVedere && (
              <Link to="/statistiche">
                <Button variant="outline" size="icon" className="rounded-full">
                  <BarChart3 className="w-4 h-4" />
                </Button>
              </Link>
            )}
            <AccountButton />
          </div>
        </div>

        <AnimatePresence mode="wait">
          {!aperta ? (
            <motion.div
              key="closed"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-card border border-border rounded-3xl p-10 text-center shadow-sm"
            >
              <div className="w-16 h-16 mx-auto rounded-full bg-accent flex items-center justify-center mb-4">
                <Lock className="w-8 h-8 text-accent-foreground" />
              </div>
              <h2 className="text-2xl font-bold mb-2">Il check-in è chiuso</h2>
              <p className="text-muted-foreground mb-6">
                Si compila una volta alla settimana, dal venerdì al sabato sera.
                <br /> Prossima apertura: <span className="font-semibold text-foreground">{prossimaApertura()}</span>.
              </p>
              {puòVedere && (
                <Link to="/statistiche">
                  <Button className="rounded-full px-6">
                    <BarChart3 className="w-4 h-4 mr-2" /> Vedi le statistiche
                  </Button>
                </Link>
              )}
            </motion.div>
          ) : !isLoading && (giaInviata || invia.isSuccess) ? (
            <motion.div
              key="done"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-card border border-border rounded-3xl p-10 text-center shadow-sm"
            >
              <div className="w-16 h-16 mx-auto rounded-full bg-accent flex items-center justify-center mb-4">
                <CheckCircle2 className="w-8 h-8 text-accent-foreground" />
              </div>
              <h2 className="text-2xl font-bold mb-2">Grazie!</h2>
              <p className="text-muted-foreground mb-6">
                Hai già inviato la tua risposta per questa settimana. Ci vediamo venerdì prossimo!
              </p>
              {puòVedere && (
                <Link to="/statistiche">
                  <Button className="rounded-full px-6">
                    <BarChart3 className="w-4 h-4 mr-2" /> Vedi le statistiche
                  </Button>
                </Link>
              )}
            </motion.div>
          ) : (
            <motion.div key="form" className="space-y-5">
              {domande.map((d, i) => (
                <ScalaDomanda
                  key={d.key}
                  domanda={d}
                  index={i}
                  valore={risposte[d.key]}
                  onChange={(v) => setRisposte((p) => ({ ...p, [d.key]: v }))}
                />
              ))}
              <Button
                disabled={!completo || invia.isPending}
                onClick={() => invia.mutate()}
                className="w-full rounded-2xl py-6 text-base font-semibold shadow-lg shadow-primary/25"
              >
                <Send className="w-4 h-4 mr-2" />
                {invia.isPending ? "Invio in corso..." : "Invia le mie risposte"}
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}