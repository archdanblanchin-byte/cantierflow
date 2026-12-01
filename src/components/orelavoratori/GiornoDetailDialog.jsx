import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { startOfDay, addDays } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import { MapPin, Navigation, Route, Clock, Truck, AlertTriangle, Home, Warehouse, CalendarDays, NotebookPen, Plus, Trash2, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { TRASFERTA_CONFIG, STEP_CONFIG, fmtOre } from "@/lib/timbratureUtils";
import { formatDataBreve } from "@/lib/oreLavoratoriUtils";
import { fmtOrePermesso } from "@/lib/riepilogoMensile";
import ModificaTrasfertaGiorno from "@/components/orelavoratori/ModificaTrasfertaGiorno";
import ModificaTimbraturaGiorno from "@/components/orelavoratori/ModificaTimbraturaGiorno";

// Arrotonda i km a un decimale, così non compaiono lunghe code di decimali.
const km1 = (n) => (n == null || Number.isNaN(n) ? 0 : Math.round(n * 10) / 10);

// Navigazione con le frecce tra giornate (← →) e collaboratori (↑ ↓).
const FRECCE = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };

export default function GiornoDetailDialog({
  open,
  onOpenChange,
  data,
  dettaglio,
  trasferta,
  collaboratoreNome,
  onApriCalendario,
  permesso,
  correzioneTrasferta,
  timbrature = [],
  cantieriPerModifica,
  collaboratoreEmail,
  notaGiornata = null,
  onNavigate,
}) {
  const [mostraTimbrature, setMostraTimbrature] = useState(false);
  const [timbroDaModificare, setTimbroDaModificare] = useState(null);
  const [aggiungiTimbro, setAggiungiTimbro] = useState(false);
  const [timbroDaAggiungere, setTimbroDaAggiungere] = useState(null);
  const [timbroDaEliminare, setTimbroDaEliminare] = useState(null);
  const [eliminando, setEliminando] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Frecce per spostarsi tra giornate e collaboratori.
  useEffect(() => {
    if (!open || !onNavigate) return;
    const handler = (e) => {
      const tag = (e.target?.tagName || "").toLowerCase();
      if (["input", "textarea", "select"].includes(tag)) return;
      const dir = FRECCE[e.key];
      if (!dir) return;
      e.preventDefault();
      onNavigate(dir);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onNavigate]);

  async function confermaEliminazione() {
    if (!timbroDaEliminare) return;
    setEliminando(true);
    try {
      await base44.entities.Timbratura.delete(timbroDaEliminare.id);
      const giorno = startOfDay(new Date(timbroDaEliminare.data_ora)).toISOString();
      await Promise.all([
        ...["timbrature-mese", "storico-timbrature", "timbrature-giornata", "timbrature-giornaliere"]
          .map(key => queryClient.invalidateQueries({ queryKey: [key] })),
        queryClient.invalidateQueries({ queryKey: ["rapportini-all"] }),
        queryClient.invalidateQueries({ queryKey: ["rapportini"] }),
        base44.functions.invoke("sync_rapportini_giornata", {
          inizio: giorno, fine: addDays(new Date(giorno), 1).toISOString(),
        }).catch(() => {}),
      ]);
      toast({ title: "Timbratura eliminata" });
      setTimbroDaEliminare(null);
    } catch (e) {
      toast({ title: "Impossibile eliminare la timbratura", description: "Riprova.", variant: "destructive" });
    } finally {
      setEliminando(false);
    }
  }

  const timbratureOrd = (timbrature || [])
    .slice()
    .sort((a, b) => new Date(a.data_ora) - new Date(b.data_ora));
  const cantieri = dettaglio?.cantieri || [];
  const spostamenti = dettaglio?.spostamenti || [];
  const oreCantieri = dettaglio?.oreCantieri || 0;
  const oreSpostamenti = dettaglio?.oreSpostamentiTot || dettaglio?.oreSpostamenti || 0;
  const note = dettaglio?.note || [];
  const luoghiLavoro = dettaglio?.luoghiLavoro || [];

  const t = trasferta || {};
  const inSede = !!t.nessuna_trasferta;
  const cfg = t.tipo_trasferta ? TRASFERTA_CONFIG[t.tipo_trasferta] : null;
  const minutiMancanti = t.minuti_mancanti || 0;
  const kmSpost = t.km_spostamenti ?? 0;
  const kmSpostRiconosciuti = t.km_spostamenti_riconosciuti ?? Math.max(0, kmSpost - (t.km_deficit || 0));
  const kmTolti = Math.max(0, km1(kmSpost - kmSpostRiconosciuti));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Clock className="w-4 h-4 text-primary" />
            {data ? formatDataBreve(data) : ""}
          </DialogTitle>
          <p className="text-xs text-muted-foreground -mt-1">{collaboratoreNome}</p>
        </DialogHeader>

        {/* 1. Lavorazione e spostamenti */}
        <Card className="p-3 space-y-1">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Lavorazione</p>
          <p className="text-xl font-bold text-primary leading-none">{fmtOre(oreCantieri)}</p>
          <p className="text-[11px] text-muted-foreground">
            Spostamenti: <span className="font-semibold text-orange-600 dark:text-orange-400">{fmtOre(oreSpostamenti)}</span>
            <span className="text-muted-foreground"> (diventano trasferta a 8h lavorative raggiunte)</span>
          </p>
          {kmTolti > 0 && minutiMancanti > 0 && (
            <p className="text-[10px] font-medium text-amber-700 dark:text-amber-300">
              −{kmTolti} km tolti dagli spostamenti per coprire {minutiMancanti} min di lavoro
            </p>
          )}
        </Card>

        {/* Permesso / ferie dal calendario Google */}
        {permesso && (
          <Card
            className={`p-3 flex items-center gap-2 ${
              permesso.tipo === "ferie"
                ? "border-violet-200 bg-violet-50/40 dark:bg-violet-900/10"
                : "border-teal-200 bg-teal-50/40 dark:bg-teal-900/10"
            }`}
          >
            <CalendarDays className="w-4 h-4 shrink-0 text-muted-foreground" />
            <p className="text-sm font-semibold">
              {permesso.tipo === "ferie" ? "Ferie" : "Permesso"}
              {permesso.ore ? <span className="font-bold"> · {fmtOrePermesso(permesso.ore)}</span> : null}
              <span className="font-normal text-muted-foreground"> · dal calendario</span>
            </p>
          </Card>
        )}

        {/* 2. Cantieri (sempre presente) */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5" /> Cantieri
          </p>
          {cantieri.length === 0 ? (
            <Card className="p-3">
              <p className="text-sm text-muted-foreground">Nessun cantiere</p>
            </Card>
          ) : (
            cantieri.map((c, i) => (
              <Card key={c.id || c.nome || i} className="p-3">
                <div className="flex items-center justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{c.nome}</p>
                    {c.ingresso && c.uscita ? (
                      <p className="text-[11px] text-muted-foreground">
                        {format(new Date(c.ingresso.data_ora), "HH:mm", { locale: it })}
                        {" → "}
                        {format(new Date(c.uscita.data_ora), "HH:mm", { locale: it })}
                      </p>
                    ) : c.stato === "bozza" ? (
                      <p className="text-[11px] text-amber-600">rapportino in bozza</p>
                    ) : (
                      <p className="text-[11px] text-muted-foreground">da rapportino</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {c.stato === "bozza" && <Badge variant="outline" className="text-[9px] text-amber-600 border-amber-300">bozza</Badge>}
                    <span className="text-sm font-bold text-primary">{fmtOre(c.ore)}</span>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>

        {/* 3. Spostamenti (sempre presente) */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
            <Navigation className="w-3.5 h-3.5 text-orange-600" /> Spostamenti
          </p>
          {spostamenti.length === 0 ? (
            <Card className="p-3">
              <p className="text-sm text-muted-foreground">Nessuno spostamento</p>
            </Card>
          ) : (
            <>
              {spostamenti.map((s, i) => (
                <Card key={s.id} className="p-3 border-orange-200 bg-orange-50/30">
                  <div className="flex items-center justify-between">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">
                        <span className="text-orange-600">#{i + 1}</span>{" "}
                        {s.destinazione ? `→ ${s.destinazione}` : "In corso"}
                      </p>
                      <p className="text-[11px] text-muted-foreground flex items-center gap-2">
                        <span>{format(s.ora, "HH:mm", { locale: it })}</span>
                        {s.durata > 0 && <span>· {fmtOre(s.durata)}</span>}
                        {s.mezzo_proprio && <span className="flex items-center gap-0.5"><Truck className="w-3 h-3" />mezzo proprio</span>}
                      </p>
                    </div>
                    {s.km > 0 && (
                      <Badge variant="outline" className="text-orange-700 border-orange-300 text-[10px]">{km1(s.km)} km</Badge>
                    )}
                  </div>
                </Card>
              ))}
              {dettaglio?.classificazioneSpostamenti?.totSpostamento > 0 && (
                <p className="text-[10px] text-muted-foreground">
                  Tempo totale spostamenti: {fmtOre(dettaglio.classificazioneSpostamenti.totSpostamento)}.
                  I km sono sempre sommati alla trasferta (vedi riepilogo sotto).
                </p>
              )}
            </>
          )}
        </div>

        {/* Luoghi di lavoro fuori cantiere (Capannone, officina, ...) */}
        {luoghiLavoro.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
              <Warehouse className="w-3.5 h-3.5 text-slate-500" /> Lavoro fuori cantiere
            </p>
            <Card className="p-3 border-slate-200 bg-slate-50/60 space-y-1">
              {luoghiLavoro.map((l, i) => (
                <p key={i} className="text-sm font-medium text-slate-800 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" /> {l}
                </p>
              ))}
              <p className="text-[10px] text-muted-foreground pt-0.5">
                Giornata timbrata in questi luoghi: la trasferta è calcolata sulla posizione del timbro, non sul cantiere.
              </p>
            </Card>
          </div>
        )}

        {/* 4. Trasferta (sempre presente, stesse righe per tutti) */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
            <Route className="w-3.5 h-3.5" /> Trasferta
          </p>
          <Card className="p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Fascia (su km totali ÷ 2)</span>
              {inSede ? (
                <Badge variant="outline" className="bg-slate-100 text-slate-600 border-slate-300">In sede</Badge>
              ) : cfg ? (
                <Badge variant="outline" className={cfg.color}>{cfg.label}</Badge>
              ) : <span className="text-xs text-muted-foreground">—</span>}
            </div>

            {inSede && (
              <div className="rounded-md bg-slate-50 border border-slate-200 px-2 py-1.5 flex items-center gap-1.5">
                <Home className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <p className="text-[11px] font-semibold text-slate-700">
                  {luoghiLavoro.length
                    ? `Nessuna trasferta – lavoro a ${luoghiLavoro.join(", ")}`
                    : "Nessuna trasferta – lavoro in sede"}
                </p>
              </div>
            )}

            {/* Andata */}
            <div className="flex items-center justify-between rounded-md bg-muted/50 px-2.5 py-1.5">
              <div className="min-w-0">
                <p className="text-[9px] text-muted-foreground uppercase">Andata</p>
                <p className="text-[11px] font-medium truncate">
                  {t.partenza_da_sede
                    ? <span className="text-slate-500">dalla sede</span>
                    : `→ ${t.primo_cantiere_nome || "—"}`}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-sm font-bold">{km1(t.km_andata)} km</span>
                {t.partenza_da_sede && (
                  <Badge variant="outline" className="text-[9px] bg-slate-100 text-slate-600 border-slate-300">sede</Badge>
                )}
              </div>
            </div>

            {/* Ritorno */}
            <div className="flex items-center justify-between rounded-md bg-muted/50 px-2.5 py-1.5">
              <div className="min-w-0">
                <p className="text-[9px] text-muted-foreground uppercase">Ritorno</p>
                <p className="text-[11px] font-medium truncate">
                  {t.rientro_in_sede && km1(t.km_ritorno) === 0
                    ? <span className="text-slate-500">in sede</span>
                    : `${t.ultimo_cantiere_nome || "—"} →`}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-sm font-bold">{km1(t.km_ritorno)} km</span>
                {t.rientro_in_sede && km1(t.km_ritorno) === 0 && (
                  <Badge variant="outline" className="text-[9px] bg-slate-100 text-slate-600 border-slate-300">sede</Badge>
                )}
              </div>
            </div>

            {/* Spostamenti intermedi */}
            <div className="rounded-md bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 px-2.5 py-1.5">
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <p className="text-[9px] text-orange-700 dark:text-orange-300 uppercase">Spostamenti intermedi</p>
                  <p className="text-[11px] text-muted-foreground">
                    {spostamenti.length} tratta/e
                    {t.minuti_spostamento ? ` · ${fmtOre(t.minuti_spostamento / 60)}` : ""}
                  </p>
                </div>
                <span className="text-sm font-bold text-orange-700 dark:text-orange-300">{km1(kmSpost)} km</span>
              </div>
              <div className="mt-1 pt-1 border-t border-orange-200 dark:border-orange-800/60 flex items-center justify-between">
                <p className="text-[10px] text-muted-foreground">
                  Riconosciuti come trasferta
                  {t.sopra_otto
                    ? " (8h raggiunte)"
                    : minutiMancanti > 0
                      ? ` (−${kmTolti} km per ${minutiMancanti} min di deficit)`
                      : ""}
                </p>
                <span className={`text-[11px] font-bold ${t.sopra_otto ? "text-emerald-700 dark:text-emerald-300" : "text-orange-700 dark:text-orange-300"}`}>
                  {km1(kmSpostRiconosciuti)} km
                </span>
              </div>
            </div>

            {/* Totale km */}
            <div className="flex items-center justify-between rounded-md bg-primary/10 px-2.5 py-2">
              <div>
                <p className="text-[9px] text-muted-foreground uppercase">Totale km</p>
                <p className="text-[10px] text-muted-foreground">
                  {km1(t.km_andata)} + {km1(kmSpost)} + {km1(t.km_ritorno)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-primary">{km1(t.km_totali)} km</span>
                {t.confermata && (
                  <Badge className="text-[9px] bg-emerald-600">confermata</Badge>
                )}
              </div>
            </div>

            {/* Riconosciuti e fascia */}
            <div className="rounded-md bg-muted/50 px-2.5 py-1.5 space-y-0.5">
              <p className="text-[11px]">
                Trasferta riconosciuta: <span className="font-semibold">{km1(t.km_riconosciuti)} km</span>
                {" "}(totali ÷ 2)
                {cfg && <> → <span className="font-bold text-primary">{cfg.label}</span></>}
              </p>
            </div>

            {/* Spiegazione regola delle 8 ore */}
            {t.sopra_otto
              ? ((kmSpost > 0 || km1(t.km_ritorno) > 0) && (
                <div className="rounded-md bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1.5">
                  <p className="text-[10px] text-emerald-800 dark:text-emerald-200 font-medium">
                    8 ore giornaliere raggiunte: il tempo di spostamento è interamente riconosciuto come trasferta (andata, ritorno e spostamenti intermedi).
                  </p>
                </div>
              ))
              : minutiMancanti > 0 && (
                <div className="rounded-md bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 px-2.5 py-1.5 space-y-1">
                  <p className="text-[10px] text-amber-800 dark:text-amber-200 font-medium">
                    Mancano <strong>{minutiMancanti} min</strong> alle 8 ore giornaliere.
                  </p>
                  <p className="text-[10px] text-amber-700 dark:text-amber-300">
                    <strong>{minutiMancanti} min</strong> di spostamento sono stati riclassificati come lavoro per colmare il deficit; il resto resta trasferta. Andata e ritorno restano invariati; gli spostamenti riconosciuti sono ridotti di <strong>−{kmTolti} km</strong> (1 min = 1 km).
                  </p>
                </div>
              )}
            {t.mezzo_proprio && (
              <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                <Truck className="w-3 h-3" /> Spostamento con mezzo proprio
              </p>
            )}
          </Card>
        </div>

        {/* Correzione manuale della trasferta (timbrature e rapportini restano invariati) */}
        {correzioneTrasferta && <ModificaTrasfertaGiorno key={`${correzioneTrasferta.dataKey}-${correzioneTrasferta.collaboratore?.id}`} {...correzioneTrasferta} />}

        {/* Nota della giornata scritta dal dipendente */}
        {(notaGiornata?.testo || notaGiornata?.dinamica) && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
              <NotebookPen className="w-3.5 h-3.5 text-primary" /> Note della giornata
            </p>
            <Card className="p-3 border-primary/30 bg-primary/5 space-y-1.5">
              {notaGiornata.dinamica && (
                <p className="text-[11px] font-medium text-primary">Dinamica: {notaGiornata.dinamica}</p>
              )}
              {notaGiornata.testo && (
                <p className="text-sm whitespace-pre-wrap">{notaGiornata.testo}</p>
              )}
            </Card>
          </div>
        )}

        {/* Note / Anomalie */}
        {note.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" /> Note / Anomalie
            </p>
            {note.map((n, i) => (
              <Card key={i} className="p-3 border-amber-200 bg-amber-50/40">
                {n.cantiere && <p className="text-[11px] text-muted-foreground mb-0.5">{n.cantiere}</p>}
                <p className="text-sm text-amber-900">{n.testo}</p>
              </Card>
            ))}
          </div>
        )}

        {cantieriPerModifica && data && (
          <Button type="button" variant="outline" className="w-full" onClick={() => setAggiungiTimbro(true)}>
            Aggiungi timbratura
          </Button>
        )}

        {/* Timbrature della giornata */}
        {timbratureOrd.length > 0 && (
          <div className="space-y-2">
            <Button
              variant="outline"
              className="w-full"
              onClick={() => setMostraTimbrature((v) => !v)}
            >
              <Clock className="w-4 h-4 mr-1.5" />
              {mostraTimbrature ? "Nascondi timbrature" : `Vedi timbrature del giorno (${timbratureOrd.length})`}
            </Button>
            {mostraTimbrature && (
              <div className="space-y-1.5">
                {timbratureOrd.map((timb) => {
                  const cfgT = STEP_CONFIG[timb.tipo_evento] || {};
                  const Icona = cfgT.icon || Clock;
                  return (
                    <div key={timb.id} className="flex items-center gap-2 rounded-md border bg-muted/30 p-2">
                      <Icona className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium">{cfgT.label || timb.tipo_evento}</p>
                        <p className="text-[10px] text-muted-foreground truncate">
                          {format(new Date(timb.data_ora), "HH:mm", { locale: it })} · {timb.cantiere_nome || "—"}
                          {timb.luogo_lavoro ? ` · ${timb.luogo_lavoro}` : ""}
                        </p>
                        {timb.nota && <p className="text-[10px] italic text-primary truncate">📝 {timb.nota}</p>}
                      </div>
                      {timb.distanza_metri != null && (
                        <span className="text-[10px] text-muted-foreground shrink-0">
                          {(timb.distanza_metri / 1000).toFixed(timb.distanza_metri < 1000 ? 2 : 1)} km
                        </span>
                      )}
                      {cantieriPerModifica && (
                        <div className="flex items-center gap-1 shrink-0">
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-primary"
                            onClick={() => setTimbroDaAggiungere(timb)}
                            aria-label={`Aggiungi timbratura correlata alle ${format(new Date(timb.data_ora), "HH:mm")}`}>
                            <Plus className="w-4 h-4" />
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setTimbroDaModificare(timb)}
                            aria-label={`Modifica ${cfgT.label || timb.tipo_evento} delle ${format(new Date(timb.data_ora), "HH:mm")}`}>
                            Modifica
                          </Button>
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive"
                            onClick={() => setTimbroDaEliminare(timb)}
                            aria-label={`Elimina ${cfgT.label || timb.tipo_evento} delle ${format(new Date(timb.data_ora), "HH:mm")}`}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {onApriCalendario && (
          <Button variant="outline" className="w-full" onClick={onApriCalendario}>
            <CalendarDays className="w-4 h-4 mr-1.5" /> Apri nel calendario di {collaboratoreNome}
          </Button>
        )}

        {onNavigate && (
          <p className="text-[10px] text-center text-muted-foreground">
            Usa le frecce ← → per le giornate, ↑ ↓ per i collaboratori
          </p>
        )}

        {cantieriPerModifica && aggiungiTimbro && data && (
          <ModificaTimbraturaGiorno cantieri={cantieriPerModifica} giorno={format(data, "yyyy-MM-dd")}
            collaboratore={collaboratoreEmail ? { email: collaboratoreEmail, nome: collaboratoreNome } : undefined}
            onClose={() => setAggiungiTimbro(false)} />
        )}
        {cantieriPerModifica && timbroDaModificare && (
          <ModificaTimbraturaGiorno timbratura={timbroDaModificare} cantieri={cantieriPerModifica}
            onClose={() => setTimbroDaModificare(null)} />
        )}
        {cantieriPerModifica && timbroDaAggiungere && (
          <ModificaTimbraturaGiorno cantieri={cantieriPerModifica}
            giorno={format(new Date(timbroDaAggiungere.data_ora), "yyyy-MM-dd")}
            prefillCantiereId={timbroDaAggiungere.cantiere_id || ""}
            collaboratore={collaboratoreEmail ? { email: collaboratoreEmail, nome: collaboratoreNome } : undefined}
            onClose={() => setTimbroDaAggiungere(null)} />
        )}
        <AlertDialog open={!!timbroDaEliminare} onOpenChange={(v) => !v && setTimbroDaEliminare(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Eliminare la timbratura?</AlertDialogTitle>
              <AlertDialogDescription>
                {timbroDaEliminare && (
                  <>Verrà rimossa definitivamente la timbratura di tipo{" "}
                  <strong>{(STEP_CONFIG[timbroDaEliminare.tipo_evento] || {}).label || timbroDaEliminare.tipo_evento}</strong>{" "}
                  alle {format(new Date(timbroDaEliminare.data_ora), "HH:mm", { locale: it })}
                  {timbroDaEliminare.cantiere_nome ? ` · ${timbroDaEliminare.cantiere_nome}` : ""}.
                  I rapportini della giornata verranno ricalcolati.</>
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={eliminando}>Annulla</AlertDialogCancel>
              <AlertDialogAction onClick={confermaEliminazione} disabled={eliminando}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                {eliminando ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> Elimino…</> : "Elimina"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}