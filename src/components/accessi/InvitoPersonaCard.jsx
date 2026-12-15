import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Mail, Loader2, UserPlus, UserRound } from "lucide-react";
import { RUOLI, getRuoloLabel } from "@/lib/permissions";
import { useToast } from "@/components/ui/use-toast";
import { cn } from "@/lib/utils";

export default function InvitoPersonaCard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [modo, setModo] = useState("invito");
  const [email, setEmail] = useState("");
  const [nome, setNome] = useState("");
  const [ruolo, setRuolo] = useState("collaboratore");
  const [collaboratoreId, setCollaboratoreId] = useState("none");
  const [busy, setBusy] = useState(false);

  const { data: collaboratori = [] } = useQuery({
    queryKey: ["collaboratori"],
    queryFn: () => base44.entities.Collaboratore.list(),
  });

  const reset = () => {
    setEmail("");
    setNome("");
    setCollaboratoreId("none");
  };

  const invalida = () => {
    queryClient.invalidateQueries({ queryKey: ["users"] });
    queryClient.invalidateQueries({ queryKey: ["persona-accesso"] });
    queryClient.invalidateQueries({ queryKey: ["collaboratori"] });
  };

  const creaProfilo = async (dati) => {
    await base44.entities.PersonaAccesso.create({
      tipo: "utente",
      attivo: true,
      ...dati,
    });
  };

  const handleInvito = async () => {
    if (!email) return;
    setBusy(true);
    try {
      // La piattaforma accetta solo "admin"/"user" in fase di invito:
      // invitiamo con il ruolo base compatibile, poi aggiorniamo al ruolo scelto.
      const baseRole = ruolo === "admin" ? "admin" : "user";
      const res = await base44.users.inviteUser(email, baseRole);

      if (ruolo !== baseRole) {
        let userId = res?.id || res?.user?.id || res?._id;
        if (!userId) {
          const list = await base44.entities.User.list();
          userId = list.find((u) => u.email?.toLowerCase() === email.toLowerCase())?.id;
        }
        if (userId) {
          try {
            await base44.entities.User.update(userId, { role: ruolo });
          } catch (err) {
            console.warn("Aggiornamento ruolo post-invito non riuscito:", err.message);
          }
        }
      }

      const selezionato = collaboratoreId !== "none"
        ? collaboratori.find((c) => c.id === collaboratoreId)
        : collaboratori.find((c) => (c.user_email || "").toLowerCase() === email.toLowerCase());

      if (selezionato) {
        try {
          await base44.entities.Collaboratore.update(selezionato.id, {
            user_email: email,
            ruolo: getRuoloLabel(ruolo),
            nome: nome.trim() || selezionato.nome,
          });
        } catch (err) {
          console.warn("Collegamento collaboratore non riuscito:", err.message);
        }
      }

      await creaProfilo({
        nome: nome.trim() || selezionato?.nome || email,
        email,
        ruolo,
      });

      toast({ title: "Invito inviato", description: `${email} invitato come ${getRuoloLabel(ruolo)}` });
      reset();
      invalida();
    } catch (e) {
      toast({ title: "Errore invito", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const handleOspite = async () => {
    if (!nome.trim()) return;
    setBusy(true);
    try {
      await base44.entities.PersonaAccesso.create({
        tipo: "ospite",
        nome: nome.trim(),
        email: email.trim(),
        ruolo: "ospite",
        attivo: true,
      });
      toast({
        title: "Ospite aggiunto",
        description: `${nome.trim()} parte in sola lettura: puoi abilitare le sezioni dalla sua scheda`,
      });
      reset();
      invalida();
    } catch (e) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-4 space-y-3">
      <div className="flex items-center gap-2">
        <div className="flex-1 flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-primary" />
          <span className="font-semibold text-sm">Aggiungi una persona</span>
        </div>
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-muted">
          {[
            { key: "invito", label: "Invita" },
            { key: "ospite", label: "Ospite" },
          ].map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setModo(m.key)}
              className={cn(
                "px-2.5 py-1 rounded-md text-xs font-medium transition-colors",
                modo === m.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        {modo === "invito" ? (
          <>
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">Email</Label>
              <Input
                type="email"
                inputMode="email"
                placeholder="email@esempio.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-9 text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">Nome visualizzato</Label>
              <Input
                placeholder="Cognome Nome"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className="h-9 text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">Ruolo</Label>
              <Select value={ruolo} onValueChange={setRuolo}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {RUOLI.map((r) => (
                    <SelectItem key={r.key} value={r.key}>{r.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">Collaboratore collegato</Label>
              <Select value={collaboratoreId} onValueChange={setCollaboratoreId}>
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue placeholder="Nessuno / crea nuovo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nessuno / crea nuovo</SelectItem>
                  {collaboratori.map((c) => (
                    <SelectItem
                      key={c.id}
                      value={c.id}
                      disabled={!!c.user_email && c.user_email.toLowerCase() !== email.toLowerCase()}
                    >
                      {c.nome}{c.user_email ? ` · ${c.user_email}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleInvito} disabled={busy || !email} className="w-full gap-2">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
              Invia invito
            </Button>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              L'invitato riceve un'email: deve accettarla e registrarsi con la stessa
              email prima di poter aprire l'app.
            </p>
          </>
        ) : (
          <>
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">Nome visualizzato</Label>
              <Input
                placeholder="Cognome Nome"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className="h-9 text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">Email (facoltativa)</Label>
              <Input
                type="email"
                inputMode="email"
                placeholder="email@esempio.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-9 text-sm"
              />
            </div>
            <Button onClick={handleOspite} disabled={busy || !nome.trim()} className="w-full gap-2">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserRound className="w-4 h-4" />}
              Aggiungi ospite
            </Button>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              L'ospite parte in sola lettura sulle sezioni che abiliti. Non ha un
              account: serve per censire la persona e i suoi accessi previsti.
            </p>
          </>
        )}
      </div>
    </Card>
  );
}