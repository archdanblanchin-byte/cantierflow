import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { Copy, Minus, Plus, Loader2 } from "lucide-react";
import { toast } from "sonner";

const GIORNI_BREVI = ["dom", "lun", "mar", "mer", "gio", "ven", "sab"];

function parseDate(s) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function fmtKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function etichetta(s) {
  const d = parseDate(s);
  return `${GIORNI_BREVI[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`;
}

// Copia fedele di una programmazione, con la sola data cambiata.
function copiaRecord(p, data) {
  return {
    data,
    tipo_giornata: p.tipo_giornata || "normale",
    cantiere_id: p.cantiere_id,
    cantiere_nome: p.cantiere_nome || "",
    collaboratori: p.collaboratori || [],
    furgoni: p.furgoni || [],
    ora_arrivo_magazzino: p.ora_arrivo_magazzino || "",
    ora_arrivo_cantiere: p.ora_arrivo_cantiere || "",
    note: p.note || "",
    stato: p.stato || "bozza",
    user_email: p.user_email || "",
  };
}

export default function DuplicaProgrammazioneDialog({ open, onClose, dataOrigine, programmi = [], cantiereIniziale, onDone }) {
  const [ambito, setAmbito] = useState("giornata");
  const [cantiereId, setCantiereId] = useState("");
  const [giorni, setGiorni] = useState(1);
  const [gestione, setGestione] = useState("aggiungi");
  const [saving, setSaving] = useState(false);

  const cantieri = useMemo(() => {
    const map = new Map();
    programmi.forEach((p) => {
      if (p.cantiere_id && !map.has(p.cantiere_id)) {
        map.set(p.cantiere_id, { id: p.cantiere_id, nome: p.cantiere_nome || "Cantiere" });
      }
    });
    return [...map.values()];
  }, [programmi]);

  useEffect(() => {
    if (!open) return;
    setAmbito(cantiereIniziale ? "cantiere" : "giornata");
    setCantiereId(cantiereIniziale || cantieri[0]?.id || "");
    setGiorni(1);
    setGestione("aggiungi");
    setSaving(false);
  }, [open, cantiereIniziale]);

  const dateDestinazione = useMemo(() => {
    const base = parseDate(dataOrigine);
    return Array.from({ length: giorni }, (_, i) => {
      const d = new Date(base);
      d.setDate(d.getDate() + i + 1);
      return fmtKey(d);
    });
  }, [dataOrigine, giorni]);

  const { data: esistenti = [] } = useQuery({
    queryKey: ["duplica-destinazioni", dateDestinazione.join(","), ambito, cantiereId],
    queryFn: () =>
      base44.entities.Programmazione.filter({
        data: { $in: dateDestinazione },
        ...(ambito === "cantiere" ? { cantiere_id: cantiereId } : {}),
      }),
    enabled: open && dateDestinazione.length > 0 && (ambito === "giornata" || !!cantiereId),
  });

  const occupate = useMemo(() => {
    const set = new Set(esistenti.map((r) => r.data));
    return dateDestinazione.filter((d) => set.has(d));
  }, [esistenti, dateDestinazione]);

  const sorgenti = ambito === "giornata" ? programmi : programmi.filter((p) => p.cantiere_id === cantiereId);

  const duplica = async () => {
    if (sorgenti.length === 0) {
      toast.error("Nessuna programmazione da duplicare");
      return;
    }
    setSaving(true);
    try {
      if (gestione === "sostituisci") {
        for (const d of occupate) {
          await base44.entities.Programmazione.deleteMany(
            ambito === "giornata" ? { data: d } : { data: d, cantiere_id: cantiereId }
          );
        }
      }
      const nuovi = [];
      dateDestinazione.forEach((d) => sorgenti.forEach((p) => nuovi.push(copiaRecord(p, d))));
      await base44.entities.Programmazione.bulkCreate(nuovi);
      toast.success(`${nuovi.length} programmazioni duplicate`);
      onDone?.();
      onClose();
    } catch {
      toast.error("Errore nella duplicazione");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Copy className="w-4 h-4" />Duplica programmazione
          </DialogTitle>
          <DialogDescription>
            Copia la giornata di {etichetta(dataOrigine)} nei giorni successivi.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Cosa duplicare</Label>
            <RadioGroup value={ambito} onValueChange={setAmbito} className="gap-2">
              <div className="flex items-center gap-2 rounded-lg border border-border px-3 py-2">
                <RadioGroupItem value="giornata" id="dup-giornata" />
                <Label htmlFor="dup-giornata" className="flex-1 cursor-pointer">
                  Tutta la giornata
                  <span className="block text-xs font-normal text-muted-foreground">
                    {programmi.length} programmazioni
                  </span>
                </Label>
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-border px-3 py-2">
                <RadioGroupItem value="cantiere" id="dup-cantiere" disabled={cantieri.length === 0} />
                <Label htmlFor="dup-cantiere" className="flex-1 cursor-pointer">
                  Solo un cantiere
                  <span className="block text-xs font-normal text-muted-foreground">
                    {cantieri.length} cantieri in questa giornata
                  </span>
                </Label>
              </div>
            </RadioGroup>
            {ambito === "cantiere" && (
              <div className="space-y-1.5 pl-6">
                {cantieri.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCantiereId(c.id)}
                    className={`w-full text-left rounded-lg border px-3 py-2 text-sm transition-colors ${
                      cantiereId === c.id
                        ? "border-primary bg-primary/5 font-medium"
                        : "border-border hover:bg-accent"
                    }`}
                  >
                    {c.nome}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label>Per quanti giorni</Label>
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setGiorni((g) => Math.max(1, g - 1))}
                disabled={giorni <= 1}
              >
                <Minus className="w-4 h-4" />
              </Button>
              <div className="flex-1 text-center">
                <p className="font-bold text-lg leading-none">{giorni}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {etichetta(dateDestinazione[0])}
                  {giorni > 1 && ` → ${etichetta(dateDestinazione[dateDestinazione.length - 1])}`}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setGiorni((g) => Math.min(30, g + 1))}
                disabled={giorni >= 30}
              >
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {dateDestinazione.map((d) => (
                <Badge
                  key={d}
                  variant={occupate.includes(d) ? "secondary" : "outline"}
                  className={occupate.includes(d) ? "bg-amber-100 text-amber-800 border-transparent" : ""}
                >
                  {etichetta(d)}
                </Badge>
              ))}
            </div>
            {occupate.length > 0 && (
              <div className="rounded-lg border border-amber-300/60 bg-amber-50 p-3 space-y-2">
                <p className="text-xs text-amber-900">
                  {occupate.length === 1
                    ? "1 giorno è già programmato"
                    : `${occupate.length} giorni sono già programmati`}
                  : come vuoi procedere?
                </p>
                <RadioGroup value={gestione} onValueChange={setGestione} className="gap-1.5">
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="aggiungi" id="dup-aggiungi" />
                    <Label htmlFor="dup-aggiungi" className="cursor-pointer text-xs">
                      Aggiungi le copie mantenendo i programmi esistenti
                    </Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="sostituisci" id="dup-sostituisci" />
                    <Label htmlFor="dup-sostituisci" className="cursor-pointer text-xs">
                      Sostituisci i programmi di quei giorni
                    </Label>
                  </div>
                </RadioGroup>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>Annulla</Button>
          <Button onClick={duplica} disabled={saving || sorgenti.length === 0} className="gap-2">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Copy className="w-4 h-4" />}
            Duplica
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}