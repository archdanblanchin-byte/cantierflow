import { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, ChevronLeft, ChevronRight, Clock, Users, Route, CalendarDays, Navigation, Table2 } from "lucide-react";
import BottomNav from "@/components/BottomNav";
import { format, startOfMonth, endOfMonth, addMonths } from "date-fns";
import { it } from "date-fns/locale";
import { fmtOre, arrotondaOre } from "@/lib/timbratureUtils";
import { buildDettaglioGiorno, calcolaTrasfertaGiorno, oreGiornoDaTimbrature, oreStoricheRapportino } from "@/lib/oreLavoratoriUtils";
import { risolviTrasfertaGiorno } from "@/lib/trasfertaValori";
import CalendarioMese from "@/components/orelavoratori/CalendarioMese";
import GiornoDetailDialog from "@/components/orelavoratori/GiornoDetailDialog";
import RiepilogoMensile from "@/components/orelavoratori/RiepilogoMensile";
import PermessiMeseBanner from "@/components/orelavoratori/PermessiMeseBanner";
import { buildRiepilogoMensile } from "@/lib/riepilogoMensile";
import { raggruppaPermessiPerGiorno } from "@/lib/permessiFerieUtils";
import { usePermessi } from "@/hooks/usePermessi";

export default function OreLavoratori() {
  const navigate = useNavigate();
  const [selectedCollab, setSelectedCollab] = useState(null);
  const [mese, setMese] = useState(startOfMonth(new Date()));
  const [giornoKey, setGiornoKey] = useState(null);
  const [me, setMe] = useState(null);
  const [vista, setVista] = useState("elenco");
  // Solo amministratori e responsabili tecnici possono salvare i permessi
  const { isGestore } = usePermessi();

  useEffect(() => { base44.auth.me().then(setMe).catch(() => {}); }, []);

  const { data: collaboratori = [], isLoading: loadingCollab } = useQuery({
    queryKey: ["collaboratori-all"],
    queryFn: () => base44.entities.Collaboratore.list(),
  });

  const { data: rapportini = [] } = useQuery({
    queryKey: ["rapportini-all"],
    queryFn: () => base44.entities.Rapportino.filter({ eliminato: { $ne: true } }, "-data", 2000),
  });

  const { data: cantieri = [] } = useQuery({
    queryKey: ["cantieri-all"],
    queryFn: () => base44.entities.Cantiere.list(),
  });

  const { data: configTrasferta = [] } = useQuery({
    queryKey: ["config-trasferta"],
    queryFn: () => base44.entities.ConfigurazioneTrasferta.list(),
  });
  const config = configTrasferta[0] || null;

  const email = selectedCollab?.user_email || null;

  // Range mensile per le timbrature (data_ora)
  const inizioISO = startOfMonth(mese).toISOString();
  const fineISO = endOfMonth(mese).toISOString();
  const inizioStr = format(startOfMonth(mese), "yyyy-MM-dd");
  const fineStr = format(endOfMonth(mese), "yyyy-MM-dd");

  // Tutte le timbrature del mese (match in JS per email O nome)
  const { data: timbrature = [], isLoading: loadingTimb } = useQuery({
    queryKey: ["timbrature-mese", inizioISO, fineISO],
    queryFn: () =>
      base44.entities.Timbratura.filter(
        { data_ora: { $gte: inizioISO, $lt: fineISO } },
        "-data_ora",
        5000
      ),
    enabled: !!selectedCollab || vista === "riepilogo",
  });

  // Tutte le trasferte del mese
  const { data: trasferte = [] } = useQuery({
    queryKey: ["trasferte-mese", inizioStr, fineStr],
    queryFn: () =>
      base44.entities.Trasferta.filter(
        { data: { $gte: inizioStr, $lte: fineStr } },
        "-data",
        2000
      ),
    enabled: !!selectedCollab || vista === "riepilogo",
  });

  // Permessi e ferie del mese: letti dal database, dove restano salvati una
  // volta caricati. L'app non interroga più il calendario Google a ogni
  // apertura: solo il pulsante «Permessi» rilegge Google e salva le novità.
  const queryClient = useQueryClient();
  const meseKey = format(mese, "yyyy-MM");

  const { data: permessiSalvati = [] } = useQuery({
    queryKey: ["permessi-ferie-salvati", inizioStr, fineStr],
    queryFn: () =>
      base44.entities.PermessoGiorno.filter(
        { data: { $gte: inizioStr, $lte: fineStr } },
        "data",
        2000
      ),
    refetchOnWindowFocus: false,
  });

  // Marcatore del mese: dice se è già stato caricato almeno una volta
  const { data: sincronizzazioni = [], isLoading: loadingSyncMese } = useQuery({
    queryKey: ["permessi-ferie-sync", meseKey],
    queryFn: () => base44.entities.SincronizzazionePermessi.filter({ mese: meseKey }),
    refetchOnWindowFocus: false,
  });

  const permessiFerie = useMemo(
    () => raggruppaPermessiPerGiorno(permessiSalvati),
    [permessiSalvati]
  );
  const meseCaricato = sincronizzazioni.length > 0;

  const [loadingPermessi, setLoadingPermessi] = useState(false);
  const aggiornaPermessi = async () => {
    setLoadingPermessi(true);
    try {
      await base44.functions.invoke("sync_permessi_ferie", { da: inizioStr, a: fineStr });
      await queryClient.invalidateQueries({ queryKey: ["permessi-ferie-salvati"] });
      await queryClient.invalidateQueries({ queryKey: ["permessi-ferie-sync"] });
    } finally {
      setLoadingPermessi(false);
    }
  };

  // Match collaboratore <-> timbratura/trasferta
  // 1) per user_email del collaboratore
  // 2) per nome denormalizzato (user_nome === collaboratore.nome)
  // 3) se il collaboratore sono io (nome == mio full_name) ma non ha user_email,
  //    abbino tramite la mia email di login (le mie timbrature)
  const norm = (s) => (s || "").toLowerCase().trim().replace(/\s+/g, " ");
  const matchCollab = (record) => {
    if (!selectedCollab) return false;
    const nomeCollab = norm(selectedCollab.nome);
    // 1) email del collaboratore
    if (email && record.user_email === email) return true;
    // 2) nome denormalizzato uguale
    if (record.user_nome && nomeCollab && norm(record.user_nome) === nomeCollab) return true;
    // 3) sono io: timbratura con la mia email di login e questo collaboratore sono io (per nome)
    if (me?.email && record.user_email === me.email && me.full_name && nomeCollab && email !== me.email) {
      const f = norm(me.full_name);
      if (f === nomeCollab || (nomeCollab.length >= 3 && (f.includes(nomeCollab) || nomeCollab.includes(f)))) return true;
    }
    return false;
  };

  // Voci per giorno dai rapportini (ore cantieri + note imprevisti)
  const vociGiornoMap = useMemo(() => {
    if (!selectedCollab) return {};
    const map = {};
    const inizio = startOfMonth(mese);
    const fine = endOfMonth(mese);
    rapportini.forEach((r) => {
      const d = new Date(r.data);
      if (d < inizio || d > fine) return;
      const key = format(d, "yyyy-MM-dd");
      (r.collaboratori || []).forEach((c) => {
        const match = c.collaboratore_id === selectedCollab.id ||
          (c.nome && selectedCollab.nome && c.nome === selectedCollab.nome);
        if (!match) return;
        if (!map[key]) map[key] = [];
        map[key].push({
          cantiere: r.cantiere_nome,
          ore: oreStoricheRapportino(c),
          stato: r.stato,
          rapportino_id: r.id,
          note_imprevisti: c.note_imprevisti || "",
        });
      });
    });
    return map;
  }, [rapportini, selectedCollab, mese]);

  // Timbrature per giorno del collaboratore (match email O nome)
  const timbGiornoMap = useMemo(() => {
    const map = {};
    timbrature.forEach((t) => {
      if (!matchCollab(t)) return;
      const key = format(new Date(t.data_ora), "yyyy-MM-dd");
      (map[key] = map[key] || []).push(t);
    });
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timbrature, selectedCollab, email, mese, me]);

  // Trasferte confermate dal DB per giorno del collaboratore (match email O nome)
  const trasferteMap = useMemo(() => {
    const map = {};
    trasferte.forEach((t) => {
      if (!matchCollab(t)) return;
      if (!t.data) return;
      const key = format(new Date(t.data + "T00:00:00"), "yyyy-MM-dd");
      // Conserva tutti i campi: non perdere spostamenti, deficit e km riconosciuti.
      const precedente = map[key];
      if (!precedente || (t.confermata && !precedente.confermata) ||
          (!!t.confermata === !!precedente.confermata && t.updated_date > precedente.updated_date)) {
        map[key] = t;
      }
    });
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trasferte, selectedCollab, email, mese, config]);

  // Note della giornata scritte dai dipendenti (visibili a chi gestisce)
  const { data: noteGiornata = [] } = useQuery({
    queryKey: ["note-giornata-mese", inizioStr, fineStr],
    queryFn: () =>
      base44.entities.NotaGiornata.filter(
        { data: { $gte: inizioStr, $lte: fineStr } },
        "-data",
        2000
      ),
    enabled: !!selectedCollab || vista === "riepilogo",
  });

  const notaGiornataMap = useMemo(() => {
    const map = {};
    noteGiornata.forEach((n) => {
      if (!n.data) return;
      if (selectedCollab && !matchCollab(n)) return;
      map[n.data] = n;
    });
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteGiornata, selectedCollab, email, mese]);

  // Sintesi calendario: { [key]: { ore, oreSpost, trasferta } }
  // La trasferta è calcolata automaticamente dalle timbrature del giorno
  // (andata/ritorno dal capannone); se esiste una trasferta confermata dal DB
  // ha la precedenza (l'admin può aver editato km/fasce).
  const giorniSintesi = useMemo(() => {
    const sintesi = {};
    const keys = new Set([...Object.keys(vociGiornoMap), ...Object.keys(timbGiornoMap), ...Object.keys(trasferteMap)]);
    keys.forEach((key) => {
      const voci = vociGiornoMap[key] || [];
      const hasNote = voci.some((v) => v.note_imprevisti);
      const oreCantieri = voci.reduce((s, v) => s + (v.ore || 0), 0);
      const timsGiorno = timbGiornoMap[key] || [];
      // Le timbrature sono la fonte unica: se la giornata ha timbrature le ore
      // vengono da lì (stesso conteggio del riepilogo timbrature), altrimenti si
      // usa il rapportino (giornate storiche senza timbri).
      const daTimb = timsGiorno.length ? oreGiornoDaTimbrature(timsGiorno) : null;
      const oreLavoro = daTimb ? daTimb.oreCantieri : oreCantieri;
      const oreSpost = daTimb ? daTimb.oreSpost : 0;
      const ore = arrotondaOre(oreLavoro + oreSpost);
      const trasfertaConfermata = trasferteMap[key];
      const trasfertaAuto = timsGiorno.length ? calcolaTrasfertaGiorno(timsGiorno, cantieri, config) : null;
      // Luoghi dichiarati diversi dal cantiere (Capannone, officina, ...)
      const luoghi = [...new Set(timsGiorno.filter((t) => t.lavoro_altro_luogo && t.luogo_lavoro).map((t) => t.luogo_lavoro))];
      sintesi[key] = {
        ore,
        oreSpost: arrotondaOre(oreSpost),
        trasferta: risolviTrasfertaGiorno(trasfertaConfermata, trasfertaAuto, config),
        hasNote,
        luoghi,
      };
    });
    return sintesi;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vociGiornoMap, timbGiornoMap, trasferteMap, cantieri, config]);

  // Totali mese
  const { totaleOreCantieri, totaleOreSpost, totaleKmMese, giorniLavoratiMese } = useMemo(() => {
    let cantieri = 0, spost = 0, km = 0, lavorati = 0;
    Object.values(giorniSintesi).forEach((s) => {
      if (s.ore > 0) lavorati++;
      cantieri += s.ore - (s.oreSpost || 0);
      spost += s.oreSpost || 0;
      if (s.trasferta?.km_totali != null) km += s.trasferta.km_totali;
    });
    return {
      totaleOreCantieri: arrotondaOre(cantieri),
      totaleOreSpost: arrotondaOre(spost),
      totaleKmMese: km,
      giorniLavoratiMese: lavorati,
    };
  }, [giorniSintesi]);

  // Foglio riepilogativo: tutti i dipendenti × tutte le giornate del mese
  const riepilogo = useMemo(
    () =>
      buildRiepilogoMensile({
        collaboratori,
        rapportini,
        timbrature,
        trasferte,
        cantieri,
        config,
        me,
        permessi: permessiFerie,
        mese,
      }),
    [collaboratori, rapportini, timbrature, trasferte, cantieri, config, me, permessiFerie, mese]
  );

  // Permessi/ferie del collaboratore aperto nel calendario individuale
  // (dalle celle già abbinate dal riepilogo, così la lettura resta unica)
  const permessiCollabMap = useMemo(() => {
    if (!selectedCollab) return {};
    const riga = riepilogo.righe.find((r) => r.collaboratore.id === selectedCollab.id);
    const map = {};
    Object.entries(riga?.celle || {}).forEach(([k, c]) => {
      if (c.permesso) map[k] = { tipo: c.permesso, ore: c.permessoOre ?? null };
    });
    return map;
  }, [riepilogo, selectedCollab]);

  const giornoSelezionato = giornoKey ? new Date(giornoKey + "T00:00:00") : null;
  const dettaglioGiorno = giornoKey
    ? buildDettaglioGiorno(vociGiornoMap[giornoKey] || [], timbGiornoMap[giornoKey] || [])
    : null;
  const trasfertaGiorno = giornoKey ? (giorniSintesi[giornoKey]?.trasferta || null) : null;

  // Permesso/ferie della cella aperta nel riepilogo (con le ore lette dal titolo)
  const cellaGiorno =
    giornoKey && selectedCollab
      ? riepilogo.righe.find((r) => r.collaboratore.id === selectedCollab.id)?.celle?.[giornoKey]
      : null;
  const giornoPermesso = cellaGiorno?.permesso
    ? { tipo: cellaGiorno.permesso, ore: cellaGiorno.permessoOre ?? null }
    : null;

  // Dati per correggere la trasferta del giorno direttamente dalla cella
  const correzioneTrasferta =
    giornoKey && selectedCollab
      ? {
          dataKey: giornoKey,
          collaboratore: { ...selectedCollab, user_email: selectedCollab.user_email || timbGiornoMap[giornoKey]?.find((t) => t.user_email)?.user_email || trasferteMap[giornoKey]?.user_email || "" },
          trasfertaEsistente: trasferteMap[giornoKey] || null,
          // La base automatica deve essere indipendente dalla correzione salvata.
          trasfertaCalcolata: calcolaTrasfertaGiorno(timbGiornoMap[giornoKey] || [], cantieri, config),
          config,
          onSalvata: () => setGiornoKey(null),
        }
      : null;

  // Navigazione con le frecce nel dettaglio giornata del riepilogo:
  // ← → tra le giornate del mese, ↑ ↓ tra i collaboratori.
  const giorniKeys = riepilogo.giorni.map((d) => format(d, "yyyy-MM-dd"));
  const collabsList = riepilogo.righe.map((r) => r.collaboratore);
  const navigaGiorno = (dir) => {
    if (!giornoKey) return;
    if (dir === "left" || dir === "right") {
      const i = giorniKeys.indexOf(giornoKey);
      if (i === -1) return;
      const ni = dir === "left" ? i - 1 : i + 1;
      if (ni >= 0 && ni < giorniKeys.length) setGiornoKey(giorniKeys[ni]);
    } else if (selectedCollab) {
      const i = collabsList.findIndex((c) => c.id === selectedCollab.id);
      if (i === -1) return;
      const ni = dir === "up" ? i - 1 : i + 1;
      if (ni >= 0 && ni < collabsList.length) setSelectedCollab(collabsList[ni]);
    }
  };

  const prevMese = () => setMese((m) => startOfMonth(addMonths(m, -1)));
  const nextMese = () => setMese((m) => startOfMonth(addMonths(m, 1)));

  if (selectedCollab && vista === "elenco") {
    return (
      <div className="min-h-screen bg-background pb-20">
        <div className="bg-card border-b border-border sticky top-0 z-10">
          <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => setSelectedCollab(null)}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="flex-1 min-w-0">
              <h1 className="font-bold text-lg truncate">{selectedCollab.nome}</h1>
              <p className="text-xs text-muted-foreground">
                {selectedCollab.ruolo ? `${selectedCollab.ruolo} · ` : ""}
                {email ? "Timbrature + rapportini" : "Abbinato per nome (no email)"}
              </p>
            </div>
          </div>
        </div>

        <div className="max-w-2xl mx-auto px-4 py-4 space-y-4">
          <div className="flex items-center justify-between">
            <Button variant="outline" size="icon" onClick={prevMese}>
              <ChevronLeft className="w-5 h-5" />
            </Button>
            <p className="font-semibold capitalize">{format(mese, "MMMM yyyy", { locale: it })}</p>
            <Button variant="outline" size="icon" onClick={nextMese}>
              <ChevronRight className="w-5 h-5" />
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Card className="p-3 text-center">
              <Clock className="w-4 h-4 text-primary mx-auto mb-1" />
              <p className="text-xl font-bold text-primary">{fmtOre(totaleOreCantieri)}</p>
              <p className="text-[10px] text-muted-foreground">Ore cantieri</p>
            </Card>
            <Card className="p-3 text-center">
              <Navigation className="w-4 h-4 text-orange-600 mx-auto mb-1" />
              <p className="text-xl font-bold text-orange-600">{fmtOre(totaleOreSpost)}</p>
              <p className="text-[10px] text-muted-foreground">Ore spostamenti</p>
            </Card>
            <Card className="p-3 text-center">
              <CalendarDays className="w-4 h-4 text-muted-foreground mx-auto mb-1" />
              <p className="text-xl font-bold">{giorniLavoratiMese}</p>
              <p className="text-[10px] text-muted-foreground">Giorni lavorati</p>
            </Card>
            <Card className="p-3 text-center">
              <Route className="w-4 h-4 text-muted-foreground mx-auto mb-1" />
              <p className="text-xl font-bold">{totaleKmMese.toFixed(0)} km</p>
              <p className="text-[10px] text-muted-foreground">Km trasferte</p>
            </Card>
          </div>

          <Card className="p-3">
            <CalendarioMese
              mese={mese}
              giorniSintesi={giorniSintesi}
              permessi={permessiCollabMap}
              onGiornoClick={(key) => setGiornoKey(key)}
            />
          </Card>

          {isGestore && !loadingSyncMese && !meseCaricato && (
            <PermessiMeseBanner
              meseLabel={format(mese, "MMMM yyyy", { locale: it })}
              onScarica={aggiornaPermessi}
              loading={loadingPermessi}
            />
          )}

          <p className="text-[11px] text-muted-foreground text-center">
            Tocca un giorno con dati per vedere cantieri, spostamenti, luoghi di lavoro, trasferta e note
          </p>
        </div>

        <GiornoDetailDialog
          open={!!giornoKey}
          onOpenChange={(v) => !v && setGiornoKey(null)}
          data={giornoSelezionato}
          dettaglio={dettaglioGiorno}
          trasferta={trasfertaGiorno}
          collaboratoreNome={selectedCollab.nome}
          permesso={giornoPermesso}
          timbrature={giornoKey ? timbGiornoMap[giornoKey] || [] : []}
          notaGiornata={giornoKey ? notaGiornataMap[giornoKey] || null : null}
        />

        <BottomNav />
      </div>
    );
  }

  if (vista === "riepilogo") {
    return (
      <div className="min-h-screen bg-background pb-20">
        <div className="bg-card border-b border-border sticky top-0 z-10">
          <div className="max-w-6xl mx-auto px-4 py-4 flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => setVista("elenco")}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="flex-1 min-w-0">
              <h1 className="font-bold text-lg">Riepilogo mensile</h1>
              <p className="text-xs text-muted-foreground">
                Tutti i dipendenti, giorno per giorno: ore, trasferte e cantieri
              </p>
            </div>
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-4 py-4 space-y-4">
          <div className="flex items-center justify-between max-w-xs">
            <Button variant="outline" size="icon" onClick={prevMese}>
              <ChevronLeft className="w-5 h-5" />
            </Button>
            <p className="font-semibold capitalize">{format(mese, "MMMM yyyy", { locale: it })}</p>
            <Button variant="outline" size="icon" onClick={nextMese}>
              <ChevronRight className="w-5 h-5" />
            </Button>
          </div>

          {isGestore && !loadingSyncMese && !meseCaricato && (
            <PermessiMeseBanner
              meseLabel={format(mese, "MMMM yyyy", { locale: it })}
              onScarica={aggiornaPermessi}
              loading={loadingPermessi}
            />
          )}

          {loadingTimb ? (
            <Skeleton className="h-64 rounded-xl" />
          ) : riepilogo.righe.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">Nessun collaboratore in anagrafe</p>
          ) : (
            <RiepilogoMensile
              {...riepilogo}
              mese={mese}
              modificaTimbrature={me?.role === "admin"}
              onAggiornaPermessi={isGestore ? aggiornaPermessi : undefined}
              loadingPermessi={loadingPermessi}
              onGiornoClick={(collab, key) => {
                setSelectedCollab(collab);
                setGiornoKey(key);
              }}
            />
          )}
        </div>

        <GiornoDetailDialog
          open={!!giornoKey && !!selectedCollab}
          onOpenChange={(v) => {
            if (!v) {
              setGiornoKey(null);
              setSelectedCollab(null);
            }
          }}
          data={giornoSelezionato}
          dettaglio={dettaglioGiorno}
          trasferta={trasfertaGiorno}
          collaboratoreNome={selectedCollab?.nome || ""}
          onApriCalendario={() => setVista("elenco")}
          cantieriPerModifica={me?.role === "admin" ? cantieri : undefined}
          collaboratoreEmail={selectedCollab?.user_email}
          permesso={giornoPermesso}
          correzioneTrasferta={correzioneTrasferta}
          timbrature={giornoKey ? timbGiornoMap[giornoKey] || [] : []}
          notaGiornata={giornoKey ? notaGiornataMap[giornoKey] || null : null}
          onNavigate={navigaGiorno}
        />

        <BottomNav />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="bg-card border-b border-border sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="font-bold text-lg">Ore Lavoratori</h1>
            <p className="text-xs text-muted-foreground">Tocca un collaboratore per il calendario ore e trasferte</p>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Card className="p-3 text-center">
            <Users className="w-5 h-5 text-muted-foreground mx-auto mb-1" />
            <p className="text-2xl font-bold">{collaboratori.length}</p>
            <p className="text-[10px] text-muted-foreground">Collaboratori</p>
          </Card>
          <Card className="p-3 text-center">
            <CalendarDays className="w-5 h-5 text-primary mx-auto mb-1" />
            <p className="text-2xl font-bold capitalize">{format(new Date(), "MMM", { locale: it })}</p>
            <p className="text-[10px] text-muted-foreground">Mese corrente</p>
          </Card>
        </div>

        <button
          type="button"
          onClick={() => setVista("riepilogo")}
          className="w-full rounded-xl border bg-card p-3 flex items-center gap-3 text-left hover:bg-accent/40 transition-colors"
        >
          <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
            <Table2 className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium">Riepilogo mensile</p>
            <p className="text-xs text-muted-foreground">Tutti i dipendenti e tutte le giornate del mese</p>
          </div>
          <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
        </button>

        <div className="space-y-2">
          {loadingCollab ? (
            [1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)
          ) : collaboratori.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">Nessun collaboratore in anagrafe</p>
          ) : (
            collaboratori.map((c) => (
              <Card key={c.id} className="overflow-hidden">
                <button
                  className="w-full p-3 flex items-center gap-3 text-left hover:bg-accent/40 transition-colors"
                  onClick={() => {
                    setSelectedCollab(c);
                    setMese(startOfMonth(new Date()));
                    setGiornoKey(null);
                  }}
                >
                  <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-primary text-sm font-bold shrink-0">
                    {c.nome?.[0]?.toUpperCase() || "?"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{c.nome}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {c.ruolo ? `${c.ruolo} · ` : ""}
                      {c.user_email ? "con timbrature" : "abbinato per nome"}
                    </p>
                  </div>
                  {!c.attivo && <Badge variant="outline" className="text-[10px]">inattivo</Badge>}
                  <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                </button>
              </Card>
            ))
          )}
        </div>
      </div>

      <BottomNav />
    </div>
  );
}