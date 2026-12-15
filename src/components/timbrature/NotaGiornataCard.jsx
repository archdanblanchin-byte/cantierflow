import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { format } from "date-fns";
import { NotebookPen, Loader2, Check, Pencil } from "lucide-react";
import RegistraNotaGiornata from "@/components/timbrature/RegistraNotaGiornata";
import InfoHint from "@/components/wizard/InfoHint";
import { NOTE_OPTIONS } from "@/lib/dinamicheParticolari";

// Esempi mostrati dietro l'icona "i": le vecchie "dinamiche particolari" ora
// fanno parte di questa unica nota della giornata.
const ESEMPI = [
  ...NOTE_OPTIONS.filter((v) => v !== "Altro"),
  "Ho usato la macchina propria per raggiungere il cantiere",
  "Ho ritirato il materiale per un’ora, il resto della giornata ho preparato il cantiere",
  "La timbratura iniziale è stata fatta in ritardo, dovrebbe essere per le 7:30",
];

const testoUnito = (n) => [n?.testo, n?.dinamica].filter(Boolean).join(" — ");

// Unica nota della giornata del dipendente: spiega anomalie, ritardi concordati,
// spostamenti, mezzo proprio e tutto ciò che riguarda la giornata. Si compila a
// mano oppure dettando, e la vede anche l'amministratore.
export default function NotaGiornataCard({ minutiGiornata }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [testo, setTesto] = useState("");
  const [modifica, setModifica] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const giornoKey = format(new Date(), "yyyy-MM-dd");
  const queryKey = ["nota-giornata", user?.email, giornoKey];

  useEffect(() => {base44.auth.me().then(setUser).catch(() => {});}, []);

  const { data: note = [], isSuccess } = useQuery({
    queryKey,
    queryFn: () => base44.entities.NotaGiornata.filter({ user_email: user.email, data: giornoKey }),
    enabled: !!user
  });

  const esistente = note[0] || null;

  // Carica la nota già salvata una sola volta: non deve sovrascrivere quello
  // che l'utente sta scrivendo.
  const [caricata, setCaricata] = useState(false);
  useEffect(() => {
    if (!isSuccess || caricata) return;
    setCaricata(true);
    setTesto(testoUnito(note[0]));
  }, [isSuccess, note, caricata]);

  const salva = async (contenuto) => {
    setSalvando(true);
    try {
      // La nota scritta e la vecchia dinamica confluiscono in un unico testo.
      const payload = { testo: contenuto, dinamica: "" };
      const record = esistente
        ? await base44.entities.NotaGiornata.update(esistente.id, payload)
        : await base44.entities.NotaGiornata.create({ ...payload, data: giornoKey, user_email: user.email, user_nome: user.full_name || "" });
      queryClient.setQueryData(queryKey, [record]);
      queryClient.invalidateQueries({ queryKey: ["note-giornata-admin"] });
      setTesto(contenuto);
      toast.success("Nota della giornata salvata");
    } finally {
      setSalvando(false);
    }
  };

  const salvaAudio = async (contenuto) => {
    setTesto(contenuto);
    setModifica(true);
    await salva(contenuto);
  };

  if (!user) return null;

  const salvata = esistente && !salvando && (esistente.testo || "") === testo;

  return (
    <Card className="p-4 space-y-3">
      <div className="flex items-center gap-2">
        <NotebookPen className="w-4 h-4 text-primary" />
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Nota della giornata</p>
        <InfoHint title="Cosa scrivere nella nota" side="bottom">
          <p>Una sola nota per tutta la giornata: ritardi o uscite concordate, spostamenti, mezzo proprio, materiale, visite mediche e ogni cosa che spiega come è andata.</p>
          <ul className="space-y-1 pt-1">
            {ESEMPI.map((e) => <li key={e}>· “{e}”</li>)}
          </ul>
        </InfoHint>
        {salvata &&
        <span role="status" className="ml-auto flex items-center gap-1 text-[10px] text-emerald-600">
            <Check className="w-3 h-3" /> salvata
          </span>
        }
      </div>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant={modifica ? "secondary" : "outline"}
          className="gap-1.5"
          disabled={!isSuccess}
          onClick={() => setModifica((v) => !v)}>
          <Pencil className="w-3.5 h-3.5" /> {modifica ? "Chiudi" : "Scrivi nota"}
        </Button>
        <RegistraNotaGiornata minutiGiornata={minutiGiornata} nota={testo} onSave={salvaAudio} disabled={salvando || !isSuccess} />
      </div>

      {!modifica && testo &&
      <p className="text-xs text-muted-foreground whitespace-pre-wrap max-h-16 overflow-hidden">{testo}</p>
      }

      {modifica &&
      <div className="space-y-2">
          <Textarea
          rows={Math.min(12, Math.max(3, testo.split("\n").length))}
          aria-label="Nota della giornata"
          disabled={salvando || !isSuccess}
          value={testo}
          onChange={(e) => setTesto(e.target.value)}
          className="min-h-[64px] text-base sm:text-sm"
          placeholder="Scrivi la nota della giornata..." />
          <Button onClick={() => salva(testo).catch((e) => toast.error("Errore: " + e.message))} disabled={salvando || !isSuccess} className="w-full gap-2">
            {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            {esistente ? "Aggiorna nota" : "Salva nota"}
          </Button>
        </div>
      }
    </Card>);
}