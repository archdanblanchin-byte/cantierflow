import { format } from "date-fns";
import { it } from "date-fns/locale";
import { arrotondaOre, distanzaKmStrada, distanzaM, getCapannone, timbroInSede, coordinateTrasferta, RAGGIO_CAPANNONE_M } from "@/lib/timbratureUtils";

// Un ingresso è "in sede" se il timbro è in sede (confermato o GPS entro il
// raggio) OPPURE se il cantiere stesso si trova nella sede: senza questo
// controllo, un timbro al CAPANNONE senza GPS verrebbe scambiato per un
// cantiere lontano e il ritorno risulterebbe 0 km.
function ingressoInSede(t, capannone, cantieri) {
  if (timbroInSede(t, capannone)) return true;
  if (t?.cantiere_id && capannone) {
    const c = cantieri.find((c) => c.id === t.cantiere_id);
    if (c?.latitudine != null && c?.longitudine != null) {
      return distanzaM(c.latitudine, c.longitudine, capannone.lat, capannone.lon) <= RAGGIO_CAPANNONE_M;
    }
  }
  return false;
}

// Ore di lavoro previste nella giornata e conversione tempo/trasferta:
// 1 minuto di lavoro mancante = 1 km di trasferta non riconosciuta.
export const ORE_LAVORO_GIORNO = 8;
export const KM_PER_MINUTO_MANCANTE = 1;
import { classificaSpostamentiGiornata } from "@/lib/rapportiniFromTimbrature";
import { calcolaValoriTrasferta } from "@/lib/trasfertaValori";

// Il riepilogo usa il rapportino solo per ore non copiate dalle timbrature.
export function oreStoricheRapportino(collaboratore) {
  const daTimbrature = collaboratore.user_email && (collaboratore.ora_ingresso || collaboratore.ora_uscita);
  return daTimbrature ? null : collaboratore.ore_lavorate || 0;
}

export function arrotondaOreQuarti(ore) {
  return arrotondaOre(ore);
}

/**
 * Spostamenti di una giornata (timbrature di tipo "spostamento").
 * Durata = dal timbro di spostamento al timbro successivo.
 */
export function calcolaSpostamenti(timbratureGiorno) {
  const tims = (timbratureGiorno || [])
    .slice()
    .sort((a, b) => new Date(a.data_ora) - new Date(b.data_ora));
  const raw = tims.filter((t) => t.tipo_evento === "spostamento");
  return raw.map((s) => {
    const idx = tims.indexOf(s);
    const next = tims[idx + 1];
    let durata = 0;
    if (next) durata = (new Date(next.data_ora) - new Date(s.data_ora)) / 3600000;
    return {
      id: s.id,
      destinazione: s.cantiere_destinazione_nome,
      km: s.km_spostamento || 0,
      ora: new Date(s.data_ora),
      durata,
      mezzo_proprio: s.mezzo_proprio,
    };
  });
}

/**
 * Ore di lavoro di una giornata ricavate direttamente dalle timbrature: è la
 * stessa base del riepilogo timbrature, così i due conteggi combaciano sempre.
 * Restituisce le ore per cantiere e la quota di spostamenti (metà di ogni
 * tratta attribuita al cantiere di partenza e a quello di arrivo).
 */
export function oreGiornoDaTimbrature(timbratureGiorno) {
  const calc = classificaSpostamentiGiornata(timbratureGiorno);
  const perCantiere = {};
  calc.perCantiere.forEach((c) => {
    const nome = c.cantiere_nome || "—";
    perCantiere[nome] = (perCantiere[nome] || 0) + c.ore;
  });
  return {
    oreCantieri: calc.totLavorazione,
    oreSpost: calc.oreSpostamentoLavorative,
    oreSpostTot: calc.totSpostamento,
    oreTotali: calc.totGiornaliero,
    perCantiere,
    deficitMs: calc.deficitMs,
  };
}

/**
 * Km degli spostamenti intermedi tra cantieri: somma delle distanze tra cantieri
 * consecutivi visitati nella giornata. Esclude l'andata (sede → primo cantiere)
 * e il ritorno (ultimo cantiere → sede), che sono tratte separate calcolate in
 * calcolaTrasfertaGiorno.
 */
export function calcolaKmSpostamenti(tims, cantieri, capannone) {
  const ingressi = (tims || [])
    .filter((t) => t.tipo_evento === "ingresso" && t.cantiere_id)
    .sort((a, b) => new Date(a.data_ora) - new Date(b.data_ora));
  let km = 0;
  for (let i = 1; i < ingressi.length; i++) {
    const prev = ingressi[i - 1];
    const curr = ingressi[i];
    if (prev.cantiere_id === curr.cantiere_id) continue;
    // Salta le tratte che partono o arrivano in sede: sono andata/ritorno, non
    // spostamenti intermedi, per evitare doppio conteggio con il ritorno.
    if (capannone && ingressoInSede(prev, capannone, cantieri)) continue;
    if (capannone && ingressoInSede(curr, capannone, cantieri)) continue;
    const cPrev = cantieri.find((c) => c.id === prev.cantiere_id);
    const cCurr = cantieri.find((c) => c.id === curr.cantiere_id);
    const coordPrev = coordinateTrasferta(prev, cPrev);
    const coordCurr = coordinateTrasferta(curr, cCurr);
    if (coordPrev && coordCurr) {
      km += distanzaKmStrada(coordPrev.lat, coordPrev.lon, coordCurr.lat, coordCurr.lon);
    }
  }
  return Math.round(km * 10) / 10;
}

/**
 * Calcola la trasferta giornaliera da una giornata di timbrature.
 *  - Andata: capannone -> primo cantiere (primo ingresso)
 *  - Ritorno: ultimo cantiere (ultimo ingresso) -> capannone
 *  - Spostamenti: km tra cantieri consecutivi, SEMPRE sommati al totale
 *  - Fascia UNICA sui km complessivi (andata + ritorno + spostamenti) / 2,
 *    meno il deficit di ore di cantiere (1 min mancante = 1 km tolto).
 *  - Oltre le 8h di cantiere: spostamenti, andata e ritorno restano invariati
 *    e concorrono tutti alla trasferta. Sotto le 8h: il deficit (minuti
 *    mancanti) viene riclassificato dagli spostamenti alle lavorazioni, diviso
 *    tra i cantieri, e toglie km dalla trasferta riconosciuta.
 */
export function calcolaTrasfertaGiorno(timbratureGiorno, cantieri, config) {
  const tims = (timbratureGiorno || [])
    .slice()
    .sort((a, b) => new Date(a.data_ora) - new Date(b.data_ora));
  const ingressi = tims.filter((t) => t.tipo_evento === "ingresso");
  if (ingressi.length === 0) return null;

  const primo = ingressi[0];
  const ultimoTimbro = tims[tims.length - 1];
  const capannone = getCapannone(config);

  // Per andata e ritorno si usano i cantieri NON in sede: se l'operatore parte o
  // rientra al capannone, la tratta si misura dal/al cantiere effettivamente
  // visitato, non dalla sede (che avrebbe km = 0).
  const ingressiConCantiere = ingressi.filter((t) => t.cantiere_id);
  const ingressiNonSede = ingressiConCantiere.filter((t) => !ingressoInSede(t, capannone, cantieri));
  const primoNonSede = ingressiNonSede[0];
  const ultimoNonSede = ingressiNonSede[ingressiNonSede.length - 1];

  const partenzaDaSede = timbroInSede(primo, capannone);
  const rientroInSede = timbroInSede(ultimoTimbro, capannone);

  const primoCantiere = primoNonSede
    ? cantieri.find((c) => c.id === primoNonSede.cantiere_id)
    : cantieri.find((c) => c.id === primo.cantiere_id);
  const ultimoCantiere = ultimoNonSede
    ? cantieri.find((c) => c.id === ultimoNonSede.cantiere_id)
    : null;

  const coordAndata = !primoNonSede ? null : coordinateTrasferta(primoNonSede, primoCantiere);
  const coordRitorno = !ultimoNonSede ? null : coordinateTrasferta(ultimoNonSede, ultimoCantiere);

  const kmAndata = !primoNonSede ? 0
    : coordAndata
      ? distanzaKmStrada(capannone.lat, capannone.lon, coordAndata.lat, coordAndata.lon)
      : null;
  const kmRitorno = !ultimoNonSede ? 0
    : coordRitorno
      ? distanzaKmStrada(coordRitorno.lat, coordRitorno.lon, capannone.lat, capannone.lon)
      : null;
  if (kmAndata == null && kmRitorno == null) return null;

  // L'operatore non ha mai lasciato la sede: nessuna trasferta.
  const nessunaTrasfertaSede = !primoNonSede && !ultimoNonSede;

  // Km degli spostamenti intermedi (escluse andata/ritorno dalla sede).
  const kmSpostamenti = calcolaKmSpostamenti(tims, cantieri, capannone);

  // Soglia delle 8 ore sulla LAVORAZIONE in cantiere (non sul netto): gli
  // spostamenti non fanno maturare le 8 ore. Il deficit (minuti mancanti alle
  // 8h di cantiere) diventa km tolti dalla trasferta (1 min = 1 km). Sopra le
  // 8h di cantiere il deficit è 0 e tutti gli spostamenti sono trasferta.
  const classif = classificaSpostamentiGiornata(tims);
  const minutiLavoro = Math.round((classif?.lavoroMs ?? 0) / 60000);
  const minutiNetti = Math.round((classif?.nettoMs ?? 0) / 60000);
  const minutiMancanti = Math.max(0, ORE_LAVORO_GIORNO * 60 - minutiLavoro);
  const sopraOtto = minutiLavoro >= ORE_LAVORO_GIORNO * 60;
  const minutiSpostamento = Math.round((classif?.totSpostamento || 0) * 60);

  const valori = calcolaValoriTrasferta({
    km_andata: kmAndata,
    km_ritorno: kmRitorno,
    km_spostamenti: kmSpostamenti,
    minuti_mancanti: minutiMancanti,
  }, config);
  const fasciaRiconosciuta = valori.tipo_trasferta;
  const nessunaTrasferta = (nessunaTrasfertaSede && kmSpostamenti === 0) || valori.km_riconosciuti <= 0;

  return {
    ...valori,
    minuti_lavorati: minutiNetti,
    minuti_lavoro_cantiere: minutiLavoro,
    minuti_spostamento: minutiSpostamento,
    tipo_trasferta: nessunaTrasferta ? null : fasciaRiconosciuta,
    label: nessunaTrasferta ? "—" : fasciaRiconosciuta,
    partenza_da_sede: partenzaDaSede,
    rientro_in_sede: rientroInSede,
    nessuna_trasferta: nessunaTrasferta,
    sopra_otto: sopraOtto,
    n_cantieri: new Set(ingressi.map((t) => t.cantiere_id).filter(Boolean)).size,
    primo_cantiere_nome: primoNonSede?.cantiere_nome || primoCantiere?.nome || null,
    ultimo_cantiere_nome: ultimoNonSede?.cantiere_nome || ultimoCantiere?.nome || null,
    mezzo_proprio: tims.some((t) => t.mezzo_proprio),
  };
}

/**
 * Costruisce il dettaglio di una giornata per un collaboratore.
 *  - vociRapportini: [{ cantiere, ore, stato }] dai rapportini (sempre disponibile)
 *  - timbratureGiorno: timbrature del giorno (per spostamenti; solo se collaboratore con email)
 */
export function buildDettaglioGiorno(vociRapportini, timbratureGiorno) {
  const cantieriMap = {};
  (vociRapportini || []).forEach((v) => {
    const nome = v.cantiere || "—";
    const cantiere = cantieriMap[nome] ||= { nome, ore: null, stato: null };
    if (v.ore !== null) cantiere.ore = (cantiere.ore || 0) + (v.ore || 0);
    if (v.stato) cantiere.stato = v.stato;
  });
  const cantieriRapportini = Object.values(cantieriMap)
    .filter((c) => c.ore !== null)
    .map((c) => ({ ...c, ore: arrotondaOreQuarti(c.ore) }));

  // Le timbrature sono la fonte unica: se la giornata ha timbrature, ore e
  // cantieri vengono da lì (stesso conteggio del riepilogo timbrature), così i
  // due prospetti combaciano. I rapportini restano solo per le giornate senza
  // timbrature (dati storici).
  const daTimbrature = timbratureGiorno && timbratureGiorno.length
    ? oreGiornoDaTimbrature(timbratureGiorno)
    : null;

  const cantieri = daTimbrature
    ? Object.entries(daTimbrature.perCantiere).map(([nome, ore]) => ({
        nome,
        ore,
        stato: cantieriMap[nome]?.stato || null,
      }))
    : cantieriRapportini;

  const spostamenti = timbratureGiorno && timbratureGiorno.length
    ? calcolaSpostamenti(timbratureGiorno)
    : [];

  // Luoghi di lavoro dichiarati diversi dal cantiere (es. Capannone, officina):
  // servono a spiegare il tipo di trasferta della giornata.
  const luoghiLavoro = timbratureGiorno && timbratureGiorno.length
    ? [...new Set(timbratureGiorno.filter((t) => t.lavoro_altro_luogo && t.luogo_lavoro).map((t) => t.luogo_lavoro))]
    : [];

  // Regola delle 8 ore: oltre le 8h di lavoro in cantiere gli spostamenti
  // sono trasferta (km sommati, ore escluse); fino a 8h restano lavoro.
  const classificazioneSpostamenti = timbratureGiorno && timbratureGiorno.length
    ? classificaSpostamentiGiornata(timbratureGiorno)
    : null;

  const oreCantieri = daTimbrature
    ? daTimbrature.oreCantieri
    : cantieri.reduce((s, c) => s + c.ore, 0);
  // Ore spostamenti reali (sempre il tempo totale, per il display del dettaglio):
  // l'utente vuole vedere ore lavorazione e ore spostamenti come valori effettivi.
  const oreSpostamentiTot = daTimbrature
    ? daTimbrature.oreSpostTot || 0
    : spostamenti.reduce((s, sp) => s + sp.durata, 0);
  // oreSpostamenti = spostamenti conteggiati come lavoro (solo il deficit sotto
  // le 8h) — usato per i totali mensili, non per il display del dettaglio.
  const oreSpostamenti = daTimbrature
    ? daTimbrature.oreSpost
    : oreSpostamentiTot;

  // Note / anomalie (es. uscito prima, permesso) dal campo note_imprevisti del rapportino
  const note = [];
  (vociRapportini || []).forEach((v) => {
    if (v.note_imprevisti) note.push({ cantiere: v.cantiere, testo: v.note_imprevisti });
  });

  return {
    cantieri,
    spostamenti,
    note,
    luoghiLavoro,
    classificazioneSpostamenti,
    oreCantieri,
    oreSpostamenti,
    oreSpostamentiTot,
    oreTotali: daTimbrature?.oreTotali ?? oreCantieri + oreSpostamentiTot,
  };
}

export function formatDataBreve(d) {
  return format(d, "EEE dd MMM yyyy", { locale: it });
}