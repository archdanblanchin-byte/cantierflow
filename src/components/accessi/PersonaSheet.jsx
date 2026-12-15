import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Save, Trash2, Package, CalendarClock } from "lucide-react";
import { RUOLI, SEZIONI_APP, getRuoloLabel } from "@/lib/permissions";
import { matriceRuoloDaRecord, risolviPermessi, calcolaOverride, sintesiPermessi } from "@/lib/autorizzazioni";
import { useToast } from "@/components/ui/use-toast";
import AzioniToggle from "./AzioniToggle";

const TIPO_LABEL = { utente: "Account app", collaboratore: "Anagrafe", ospite: "Ospite" };

// Scheda di una persona: nome, ruolo e matrice completa delle sezioni/azioni,
// con le eccezioni salvate come permesso personale.
export default function PersonaSheet({ persona, onClose }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [nome, setNome] = useState("");
  const [ruolo, setRuolo] = useState("collaboratore");
  const [effettivi, setEffettivi] = useState({});
  const [magazzino, setMagazzino] = useState(false);
  const [rapportinoPermanente, setRapportinoPermanente] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const { data: records = [] } = useQuery({
    queryKey: ["permessi-sezione"],
    queryFn: () => base44.entities.PermessoSezione.list(),
  });
  const { data: collaboratori = [] } = useQuery({
    queryKey: ["collaboratori"],
    queryFn: () => base44.entities.Collaboratore.list(),
  });

  const matricePer = (r) => matriceRuoloDaRecord(records.find((p) => p.ruolo === r), r);

  useEffect(() => {
    if (!persona) return;
    const r = persona.ruolo === "user" ? "collaboratore" : persona.ruolo || "collaboratore";
    setNome(persona.nome || "");
    setRuolo(r);
    setMagazzino(
      persona.utente ? persona.utente.permessi_extra === "inventario" : !!persona.override?.magazzino
    );
    setRapportinoPermanente(!!persona.override?.rapportino_manuale);
    setEffettivi(risolviPermessi({ matrice: matricePer(r), override: persona.override }));
  }, [persona?.chiave, records.length]);

  const cambiaRuolo = (nuovo) => {
    setRuolo(nuovo);
    setEffettivi(risolviPermessi({ matrice: matricePer(nuovo) }));
  };

  const toggleAzione = (sezione, azione) => {
    setEffettivi((prev) => {
      const correnti = prev[sezione] || [];
      let prossime;
      if (azione === "vedere") {
        prossime = correnti.includes("vedere") ? [] : ["vedere"];
      } else if (correnti.includes(azione)) {
        prossime = correnti.filter((a) => a !== azione);
      } else {
        prossime = [...correnti, azione];
      }
      if (prossime.length > 0 && !prossime.includes("vedere")) prossime = ["vedere", ...prossime];
      return { ...prev, [sezione]: prossime };
    });
  };

  const invalida = () => {
    ["persona-accesso", "users", "collaboratori", "mie-permissioni", "permessi-rapportino"].forEach((k) =>
      queryClient.invalidateQueries({ queryKey: [k] })
    );
  };

  const salva = async () => {
    if (!persona) return;
    setSalvando(true);
    try {
      const matrice = matricePer(ruolo);
      const diff = calcolaOverride({ effettivi, matrice });
      const payload = {
        tipo: persona.tipo,
        nome: nome.trim() || persona.nome,
        email: (persona.email || "").trim(),
        ruolo,
        magazzino,
        rapportino_manuale: rapportinoPermanente,
        attivo: true,
        ...diff,
      };

      if (persona.override?.id) {
        await base44.entities.PersonaAccesso.update(persona.override.id, payload);
      } else {
        await base44.entities.PersonaAccesso.create(payload);
      }

      if (persona.utente) {
        // Il nome va salvato sia sull'accesso (usato per mostrarlo subito in app)
        // sia sul profilo, così vale per tutti i dispositivi.
        const patch = {};
        if (nome.trim() && nome.trim() !== persona.utente.full_name) patch.full_name = nome.trim();
        const ruoloOriginale =
          !persona.utente.role || persona.utente.role === "user" ? "collaboratore" : persona.utente.role;
        if (ruolo !== ruoloOriginale) patch.role = ruolo;
        const attualeMagazzino = persona.utente.permessi_extra === "inventario";
        if (magazzino !== attualeMagazzino) patch.permessi_extra = magazzino ? "inventario" : "";
        if (Object.keys(patch).length > 0) {
          // Il ruolo e il magazzino valgono comunque tramite il permesso personale:
          // se il profilo non accetta la modifica il salvataggio non si blocca.
          try {
            await base44.entities.User.update(persona.utente.id, patch);
          } catch (err) {
            console.warn("Aggiornamento profilo non riuscito:", err.message);
          }
        }
      }

      const collab =
        persona.collaboratore ||
        collaboratori.find(
          (c) => (c.user_email || "").toLowerCase() === (persona.email || "").toLowerCase()
        );
      if (collab) {
        const patchCollab = {};
        if (nome.trim() && nome.trim() !== collab.nome) patchCollab.nome = nome.trim();
        const etichetta = getRuoloLabel(ruolo);
        if (etichetta !== collab.ruolo) patchCollab.ruolo = etichetta;
        if (Object.keys(patchCollab).length > 0) {
          await base44.entities.Collaboratore.update(collab.id, patchCollab);
        }
      }

      invalida();
      toast({
        title: "Permessi salvati",
        description: `${nome.trim() || persona.nome} · ${getRuoloLabel(ruolo)}`,
      });
      onClose();
    } catch (e) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    } finally {
      setSalvando(false);
    }
  };

  const elimina = async () => {
    if (!confirm("Rimuovere questa persona dagli accessi?")) return;
    setSalvando(true);
    try {
      if (persona.override?.id) await base44.entities.PersonaAccesso.delete(persona.override.id);
      if (persona.utente) await base44.entities.User.delete(persona.utente.id);
      invalida();
      toast({ title: "Persona rimossa" });
      onClose();
    } catch (e) {
      toast({ title: "Errore eliminazione", description: e.message, variant: "destructive" });
    } finally {
      setSalvando(false);
    }
  };

  const sintesi = sintesiPermessi(effettivi);
  const sezioni = SEZIONI_APP.filter((s) => !s.adminOnly);

  return (
    <Dialog open={!!persona} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {persona?.nome || "Persona"}
            <Badge variant="secondary" className="text-[10px] font-normal">
              {TIPO_LABEL[persona?.tipo] || persona?.tipo}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">Nome visualizzato</Label>
              <Input value={nome} onChange={(e) => setNome(e.target.value)} className="h-9 text-sm" />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">Ruolo</Label>
              <Select value={ruolo} onValueChange={cambiaRuolo}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {RUOLI.map((r) => (
                    <SelectItem key={r.key} value={r.key}>{r.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-border p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Package className="w-4 h-4 text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium">Gestione magazzino</p>
                  <p className="text-[11px] text-muted-foreground">
                    Stessi poteri dell'amministratore su inventario e segnalazioni
                  </p>
                </div>
              </div>
              <Switch checked={magazzino} onCheckedChange={setMagazzino} />
            </div>
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-border">
              <div className="flex items-center gap-2 min-w-0">
                <CalendarClock className="w-4 h-4 text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium">Rapportino manuale</p>
                  <p className="text-[11px] text-muted-foreground">
                    Autorizzazione permanente, oltre al permesso giornaliero
                  </p>
                </div>
              </div>
              <Switch checked={rapportinoPermanente} onCheckedChange={setRapportinoPermanente} />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Sezioni e azioni
              </p>
              <span className="text-[11px] text-muted-foreground">
                {sintesi.sezioni} visibili · {sintesi.scrittura} modificabili
              </span>
            </div>
            <div className="space-y-1">
              {sezioni.map((s) => {
                const azioni = effettivi[s.key] || [];
                return (
                  <div
                    key={s.key}
                    className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-accent/50"
                  >
                    <s.icon className="w-4 h-4 text-muted-foreground shrink-0" />
                    <span className="text-sm flex-1 min-w-0 truncate">{s.label}</span>
                    <AzioniToggle
                      azioni={azioni}
                      onToggle={(azione) => toggleAzione(s.key, azione)}
                    />
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-muted-foreground mt-2 leading-relaxed">
              Le azioni attive derivano dal ruolo; quello che cambi qui vale solo per
              questa persona.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-border">
          <Button
            variant="ghost"
            className="gap-2 text-destructive hover:text-destructive"
            onClick={elimina}
            disabled={salvando}
          >
            <Trash2 className="w-4 h-4" /> Rimuovi
          </Button>
          <Button onClick={salva} disabled={salvando} className="gap-2">
            {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Salva
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}