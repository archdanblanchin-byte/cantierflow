import React, { useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { BarChart3, ArrowLeft, Search } from "lucide-react";
import { DOMANDE, EMOJI_SCALA } from "@/lib/domande";
import { puoVedereStatistiche } from "@/lib/checkinAccess";
import AccountButton from "@/components/AccountButton";

export default function RisposteTeam() {
  const [filtroSett, setFiltroSett] = useState("tutte");
  const [ricerca, setRicerca] = useState("");

  const { data: user } = useQuery({ queryKey: ["me"], queryFn: () => base44.auth.me() });
  const isAdmin = puoVedereStatistiche(user);

  const { data: risposte = [], isLoading } = useQuery({
    queryKey: ["risposte-all"],
    enabled: isAdmin,
    queryFn: () => base44.entities.Risposta.list("-created_date", 500),
  });
  const { data: utenti = [] } = useQuery({
    queryKey: ["users"],
    enabled: isAdmin,
    queryFn: () => base44.entities.User.list(),
  });

  const mappaUtenti = useMemo(() => {
    const m = {};
    utenti.forEach((u) => (m[u.id] = u));
    return m;
  }, [utenti]);
  const settimane = useMemo(
    () => [...new Set(risposte.map((r) => r.settimana))].sort().reverse(),
    [risposte]
  );

  const righe = useMemo(() => {
    return risposte
      .filter((r) => filtroSett === "tutte" || r.settimana === filtroSett)
      .map((r) => ({
        ...r,
        utente: mappaUtenti[r.created_by_id],
        nome: r.membro_nome || mappaUtenti[r.created_by_id]?.full_name || mappaUtenti[r.created_by_id]?.email || "—",
      }))
      .filter((r) => r.nome.toLowerCase().includes(ricerca.toLowerCase()));
  }, [risposte, mappaUtenti, filtroSett, ricerca]);

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="text-center">
          <p className="text-xl font-semibold mb-2">Accesso riservato</p>
          <p className="text-muted-foreground mb-6">Le risposte del team sono visibili solo all'amministratore, a Enrico e a Jack.</p>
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
      <div className="max-w-5xl mx-auto px-4 pt-10 md:pt-16 pb-24">
        <div className="flex flex-wrap justify-between items-start gap-4 mb-8">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-primary font-semibold mb-2">Area admin</p>
            <h1 className="text-3xl md:text-4xl font-bold text-foreground">Risposte del team</h1>
            <p className="text-muted-foreground mt-2">{righe.length} risposte mostrate</p>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/statistiche">
              <Button variant="outline" className="rounded-full">
                <BarChart3 className="w-4 h-4 mr-2" /> Statistiche
              </Button>
            </Link>
            <AccountButton />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 mb-6">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              value={ricerca}
              onChange={(e) => setRicerca(e.target.value)}
              placeholder="Cerca per nome..."
              className="w-full pl-9 pr-4 py-2.5 rounded-full border border-input bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <select
            value={filtroSett}
            onChange={(e) => setFiltroSett(e.target.value)}
            className="px-4 py-2.5 rounded-full border border-input bg-card text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="tutte">Tutte le settimane</option>
            {settimane.map((s) => (
              <option key={s} value={s}>
                Sett. {s.split("-")[1]} · {s.split("-")[0]}
              </option>
            ))}
          </select>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-20">
            <div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin" />
          </div>
        ) : righe.length === 0 ? (
          <div className="bg-card border border-border rounded-3xl p-12 text-center">
            <p className="text-muted-foreground">Nessuna risposta trovata per questi filtri.</p>
          </div>
        ) : (
          <div className="bg-card border border-border rounded-3xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40">
                    <th className="text-left font-semibold px-5 py-4">Membro</th>
                    <th className="text-left font-semibold px-3 py-4">Settimana</th>
                    {DOMANDE.map((d) => {
                      const Icon = d.icon;
                      return (
                        <th key={d.key} className="text-center font-semibold px-3 py-4">
                          <div className="flex flex-col items-center gap-1">
                            <Icon className="w-4 h-4" style={{ color: d.color }} />
                            <span className="hidden md:inline text-xs font-medium text-muted-foreground">
                              {d.titolo}
                            </span>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {righe.map((r) => (
                    <tr key={r.id} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                      <td className="px-5 py-4">
                        <Link to={`/risposte-team/${encodeURIComponent(r.membro_nome || r.created_by_id)}`} className="flex items-center gap-3 group">
                          <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center font-semibold text-primary text-sm group-hover:bg-primary/20 transition-colors">
                            {r.nome.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-medium text-foreground group-hover:text-primary transition-colors">{r.nome}</p>
                            {r.utente?.email && <p className="text-xs text-muted-foreground">{r.utente.email}</p>}
                          </div>
                        </Link>
                      </td>
                      <td className="px-3 py-4 text-muted-foreground">Sett. {r.settimana?.split("-")[1]}</td>
                      {DOMANDE.map((d) => {
                        const val = r[d.key];
                        return (
                          <td key={d.key} className="text-center px-3 py-4">
                            <span
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold"
                              style={{ backgroundColor: `${d.color}15`, color: d.color }}
                            >
                              {EMOJI_SCALA[val - 1]} {val}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}