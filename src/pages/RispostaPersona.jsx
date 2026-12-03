import React, { useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Users2 } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { DOMANDE, EMOJI_SCALA } from "@/lib/domande";
import { puoVedereStatistiche } from "@/lib/checkinAccess";

export default function RispostaPersona() {
  const { userId } = useParams();
  const ident = decodeURIComponent(userId || "");
  const { data: user } = useQuery({ queryKey: ["me"], queryFn: () => base44.auth.me() });
  const isAdmin = puoVedereStatistiche(user);

  const { data: utenti = [] } = useQuery({
    queryKey: ["users"],
    enabled: isAdmin,
    queryFn: () => base44.entities.User.list(),
  });
  const { data: risposte = [], isLoading } = useQuery({
    queryKey: ["risposte-utente", ident],
    enabled: !!ident && isAdmin,
    queryFn: () =>
      base44.entities.Risposta.filter(
        utenti.some((u) => u.id === ident) ? { created_by_id: ident } : { membro_nome: ident },
        "-created_date",
        500
      ),
  });

  const profilo = useMemo(
    () => utenti.find((u) => u.id === ident) || utenti.find((u) => (u.full_name || u.email) === ident),
    [utenti, ident]
  );
  const nome = profilo?.full_name || profilo?.email || ident || "—";
  const ordinate = useMemo(() => [...risposte].reverse(), [risposte]);

  const datiGrafico = useMemo(
    () =>
      ordinate.map((r) => ({
        settimana: `Sett. ${r.settimana?.split("-")[1]}`,
        ...Object.fromEntries(DOMANDE.map((d) => [d.key, r[d.key]])),
      })),
    [ordinate]
  );
  const medie = useMemo(
    () =>
      DOMANDE.map((d) => {
        const vals = risposte.map((r) => r[d.key]).filter((v) => typeof v === "number");
        const media = vals.length ? +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2) : null;
        const ultima = risposte[0]?.[d.key] ?? null;
        return { domanda: d, media, ultima };
      }),
    [risposte]
  );

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="text-center">
          <p className="text-xl font-semibold mb-2">Accesso riservato</p>
          <p className="text-muted-foreground mb-6">I profili individuali sono visibili solo all'amministratore, a Enrico e a Jack.</p>
          <Link to="/statistiche">
            <Button variant="outline" className="rounded-full">
              <ArrowLeft className="w-4 h-4 mr-2" /> Torna alle statistiche
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-4 pt-10 md:pt-16 pb-24">
        <Link to="/risposte-team">
          <Button variant="ghost" size="sm" className="rounded-full mb-6 -ml-2">
            <ArrowLeft className="w-4 h-4 mr-1" /> Risposte del team
          </Button>
        </Link>
        <div className="flex items-center gap-4 mb-10">
          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary text-2xl">
            {nome.charAt(0).toUpperCase()}
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-foreground">{nome}</h1>
            {profilo?.email && <p className="text-muted-foreground text-sm">{profilo.email}</p>}
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
              <Users2 className="w-3.5 h-3.5" /> {risposte.length} check-in compilati
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-20">
            <div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin" />
          </div>
        ) : risposte.length === 0 ? (
          <div className="bg-card border border-border rounded-3xl p-12 text-center">
            <p className="text-muted-foreground">Questo membro non ha ancora compilato nessun check-in.</p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid md:grid-cols-3 gap-4">
              {medie.map((s) => {
                const Icon = s.domanda.icon;
                return (
                  <div key={s.domanda.key} className="bg-card border border-border rounded-3xl p-5 shadow-sm">
                    <div className={`w-10 h-10 rounded-2xl flex items-center justify-center mb-3 ${s.domanda.bg}`}>
                      <Icon className="w-5 h-5" style={{ color: s.domanda.color }} />
                    </div>
                    <p className="text-sm text-muted-foreground font-medium">{s.domanda.titolo}</p>
                    <div className="flex items-end gap-2 mt-1">
                      <span className="text-3xl font-bold text-foreground">
                        {s.media !== null ? s.media.toFixed(1) : "—"}
                      </span>
                      <span className="text-muted-foreground text-sm mb-1">/ 5</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">
                      Ultima: {s.ultima !== null ? `${s.ultima}/5 ${EMOJI_SCALA[s.ultima - 1]}` : "—"}
                    </p>
                  </div>
                );
              })}
            </div>
            <div className="bg-card border border-border rounded-3xl p-6 shadow-sm">
              <h3 className="font-semibold text-lg mb-1">Il suo andamento</h3>
              <p className="text-sm text-muted-foreground mb-6">Risposte nel tempo, settimana per settimana</p>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={datiGrafico} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="settimana" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                  <Tooltip contentStyle={{ borderRadius: 16, border: "1px solid hsl(var(--border))", fontSize: 13 }} />
                  {DOMANDE.map((d) => (
                    <Line
                      key={d.key}
                      type="monotone"
                      dataKey={d.key}
                      name={d.titolo}
                      stroke={d.color}
                      strokeWidth={3}
                      dot={{ r: 5, strokeWidth: 2, fill: "#fff" }}
                      activeDot={{ r: 7 }}
                      connectNulls
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="bg-card border border-border rounded-3xl p-6 shadow-sm">
              <h3 className="font-semibold text-lg mb-4">Cronologia risposte</h3>
              <div className="space-y-3">
                {risposte.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center gap-3 p-3 rounded-2xl bg-muted/40">
                    <span className="text-sm font-medium text-foreground w-28">Sett. {r.settimana?.split("-")[1]}</span>
                    {DOMANDE.map((d) => {
                      const val = r[d.key];
                      return (
                        <span
                          key={d.key}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold"
                          style={{ backgroundColor: `${d.color}15`, color: d.color }}
                        >
                          {EMOJI_SCALA[val - 1]} {val}
                        </span>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}