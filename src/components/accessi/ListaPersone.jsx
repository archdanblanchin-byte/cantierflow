import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Package, CalendarClock, ChevronRight, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { getRuoloColor, getRuoloLabel } from "@/lib/permissions";
import { useToast } from "@/components/ui/use-toast";
import InvitoPersonaCard from "./InvitoPersonaCard";
import PersonaSheet from "./PersonaSheet";

const TIPO_LABEL = { utente: "Account", collaboratore: "Anagrafe", ospite: "Ospite" };

// Elenco unico delle persone: account dell'app, collaboratori in anagrafe e ospiti.
export default function ListaPersone() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user: currentUser } = useAuth();
  const [cerca, setCerca] = useState("");
  const [personaAperta, setPersonaAperta] = useState(null);
  const [busy, setBusy] = useState(null);
  const oggi = format(new Date(), "yyyy-MM-dd");

  const { data: users = [], isLoading: loadingUsers } = useQuery({
    queryKey: ["users"],
    queryFn: () => base44.entities.User.list(),
  });
  const { data: collaboratori = [] } = useQuery({
    queryKey: ["collaboratori"],
    queryFn: () => base44.entities.Collaboratore.list(),
  });
  const { data: accessi = [] } = useQuery({
    queryKey: ["persona-accesso"],
    queryFn: () => base44.entities.PersonaAccesso.list(),
  });
  const { data: permessiRapportino = [] } = useQuery({
    queryKey: ["permessi-rapportino"],
    queryFn: () => base44.entities.PermessoRapportino.list(),
  });

  const permessiOggi = useMemo(
    () => (permessiRapportino || []).filter((p) => p.data === oggi),
    [permessiRapportino, oggi]
  );

  const persone = useMemo(() => {
    const lista = [];
    const emailAccount = new Set(users.map((u) => (u.email || "").toLowerCase()));

    users.forEach((u) => {
      const override =
        accessi.find((a) => (a.email || "").toLowerCase() === (u.email || "").toLowerCase()) || null;
      lista.push({
        chiave: `utente-${u.id}`,
        tipo: "utente",
        nome: override?.nome || u.full_name || u.email,
        email: u.email || "",
        ruolo: !u.role || u.role === "user" ? "collaboratore" : u.role,
        utente: u,
        override,
        collaboratore: null,
      });
    });

    accessi.forEach((a) => {
      const email = (a.email || "").toLowerCase();
      if (email && emailAccount.has(email)) return;
      if (!email && a.tipo === "utente") return;
      lista.push({
        chiave: `accesso-${a.id}`,
        tipo: a.tipo || "ospite",
        nome: a.nome,
        email: a.email || "",
        ruolo: a.ruolo || "ospite",
        utente: null,
        override: a,
        collaboratore: null,
      });
    });

    const nomiAccessi = new Set(accessi.map((a) => (a.nome || "").toLowerCase()));
    collaboratori.forEach((c) => {
      if (c.attivo === false || c.user_email) return;
      if (nomiAccessi.has((c.nome || "").toLowerCase())) return;
      lista.push({
        chiave: `collab-${c.id}`,
        tipo: "collaboratore",
        nome: c.nome,
        email: "",
        ruolo: "collaboratore",
        utente: null,
        override: null,
        collaboratore: c,
      });
    });

    return lista.sort((a, b) => (a.nome || "").localeCompare(b.nome || "", "it"));
  }, [users, collaboratori, accessi]);

  const filtrate = useMemo(() => {
    const q = cerca.trim().toLowerCase();
    if (!q) return persone;
    return persone.filter(
      (p) => (p.nome || "").toLowerCase().includes(q) || (p.email || "").toLowerCase().includes(q)
    );
  }, [persone, cerca]);

  const invalida = () => {
    ["users", "persona-accesso", "permessi-rapportino", "collaboratori", "mie-permissioni"].forEach((k) =>
      queryClient.invalidateQueries({ queryKey: [k] })
    );
  };

  const salvaAccesso = async (p, patch) => {
    if (p.override?.id) {
      await base44.entities.PersonaAccesso.update(p.override.id, patch);
    } else {
      await base44.entities.PersonaAccesso.create({
        tipo: p.tipo,
        nome: p.nome,
        email: p.email || "",
        ruolo: p.ruolo,
        attivo: true,
        ...patch,
      });
    }
  };

  const magazzinoAttivo = (p) =>
    p.utente ? p.utente.permessi_extra === "inventario" : !!p.override?.magazzino;

  const toggleMagazzino = async (p) => {
    setBusy(`mag-${p.chiave}`);
    try {
      if (p.utente) {
        await base44.entities.User.update(p.utente.id, {
          permessi_extra: magazzinoAttivo(p) ? "" : "inventario",
        });
      } else {
        await salvaAccesso(p, { magazzino: !magazzinoAttivo(p) });
      }
      invalida();
      toast({
        title: magazzinoAttivo(p) ? "Gestione magazzino tolta" : "Gestione magazzino attiva",
        description: p.nome,
      });
    } catch (e) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const autorizzatoOggi = (p) =>
    !!p.email &&
    permessiOggi.some((x) => (x.user_email || "").toLowerCase() === p.email.toLowerCase());

  const toggleRapportinoOggi = async (p) => {
    if (!p.email) {
      toast({
        title: "Email mancante",
        description: "Aggiungi l'email nella scheda per concedere il permesso giornaliero",
        variant: "destructive",
      });
      return;
    }
    setBusy(`rap-${p.chiave}`);
    try {
      const esistente = permessiOggi.find(
        (x) => (x.user_email || "").toLowerCase() === p.email.toLowerCase()
      );
      if (esistente) {
        await base44.entities.PermessoRapportino.delete(esistente.id);
      } else {
        await base44.entities.PermessoRapportino.create({
          user_email: p.email,
          user_nome: p.nome,
          data: oggi,
          granted_by_email: currentUser?.email || "",
        });
      }
      invalida();
      toast({
        title: esistente ? "Permesso revocato" : "Rapportino manuale autorizzato",
        description: `${p.nome} · oggi`,
      });
    } catch (e) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <InvitoPersonaCard />

      <div className="relative">
        <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
        <Input
          placeholder="Cerca per nome o email"
          value={cerca}
          onChange={(e) => setCerca(e.target.value)}
          className="h-9 pl-9 text-sm"
        />
      </div>

      <p className="text-[11px] text-muted-foreground leading-relaxed">
        Tocca una persona per modificare nome, ruolo e permessi completi. Le icone
        concedono al volo la gestione magazzino e il rapportino manuale di oggi.
      </p>

      {loadingUsers ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
        </div>
      ) : (
        <div className="space-y-2">
          {filtrate.map((p) => {
            const mag = magazzinoAttivo(p);
            const rap = autorizzatoOggi(p);
            return (
              <Card key={p.chiave} className="p-3 flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-full ${getRuoloColor(p.ruolo)} flex items-center justify-center text-white text-sm font-bold shrink-0`}
                >
                  {(p.nome || "?")[0].toUpperCase()}
                </div>

                <button
                  type="button"
                  onClick={() => setPersonaAperta(p)}
                  className="flex-1 min-w-0 text-left"
                >
                  <p className="text-sm font-medium truncate">{p.nome}</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {p.email || "Senza account"}
                  </p>
                  <div className="flex items-center gap-1 mt-1 flex-wrap">
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                      {getRuoloLabel(p.ruolo)}
                    </Badge>
                    {p.tipo !== "utente" && (
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                        {TIPO_LABEL[p.tipo]}
                      </Badge>
                    )}
                    {p.override?.rapportino_manuale && (
                      <Badge className="text-[10px] px-1.5 py-0 bg-primary/10 text-primary hover:bg-primary/10">
                        Manuale permanente
                      </Badge>
                    )}
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant={mag ? "default" : "outline"}
                    size="icon"
                    className="h-8 w-8"
                    title="Gestione magazzino"
                    disabled={busy === `mag-${p.chiave}`}
                    onClick={() => toggleMagazzino(p)}
                  >
                    {busy === `mag-${p.chiave}` ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Package className="w-3.5 h-3.5" />
                    )}
                  </Button>
                  <Button
                    variant={rap ? "default" : "outline"}
                    size="icon"
                    className="h-8 w-8"
                    title="Rapportino manuale di oggi"
                    disabled={busy === `rap-${p.chiave}`}
                    onClick={() => toggleRapportinoOggi(p)}
                  >
                    {busy === `rap-${p.chiave}` ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CalendarClock className="w-3.5 h-3.5" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => setPersonaAperta(p)}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </Card>
            );
          })}
          {filtrate.length === 0 && (
            <p className="text-center text-sm text-muted-foreground py-8">Nessuna persona trovata</p>
          )}
        </div>
      )}

      <PersonaSheet persona={personaAperta} onClose={() => setPersonaAperta(null)} />
    </div>
  );
}