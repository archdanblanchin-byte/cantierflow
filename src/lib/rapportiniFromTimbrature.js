import { arrotondaMinutiSu, fmtOre, timbroInSede } from "./timbratureUtils";
import { base44 } from "@/api/base44Client";

const byDataOra = (a, b) => new Date(a.data_ora) - new Date(b.data_ora);
const sortTimbri = (timbrature) => (timbrature || []).slice().sort(byDataOra);

// Determina quali "pausa_inizio" chiudono il cantiere: accade quando, dopo la
// fine pausa, la persona entra in un cantiere DIVERSO senza prima riprendere e
// uscire dallo stesso cantiere. In quel caso il tratto fine-pausa -> ingresso
// successivo è uno spostamento. Se invece la persona riprende il lavoro e poi
// timbra l'uscita dallo stesso cantiere, la pausa resta un intervallo normale
// (è l'uscita a chiudere la sessione). Senza questo controllo il lavoro dopo la
// pausa veniva perso (es. 11:40→15:05 non conteggiato).
function calcolaPausaChiude(tOrd) {
  const pausaChiude = new Set();
  const pausaSposta = new Set();
  const emailDi = (t) => t.user_email || "anon";
  tOrd.forEach((t, i) => {
    if (t.tipo_evento !== "pausa_fine") return;
    const email = emailDi(t);
    // Prossimo ingresso o uscita della stessa persona dopo la fine pausa.
    const nextEvt = tOrd.slice(i + 1).find(
      (x) => emailDi(x) === email && (x.tipo_evento === "ingresso" || x.tipo_evento === "uscita")
    );
    if (!nextEvt) return;
    // Se la persona esce dal cantiere dopo la pausa (la sessione prosegue fino
    // all'uscita), la pausa è un intervallo normale: non chiude il cantiere.
    if (nextEvt.tipo_evento === "uscita") return;
    // Il prossimo evento è un ingresso: se è nello stesso cantiere, pausa normale.
    if (!nextEvt.cantiere_id || nextEvt.cantiere_id === t.cantiere_id) return;
    // La pausa chiude il cantiere: il tratto fine-pausa -> ingresso è spostamento.
    pausaSposta.add(i);
    for (let j = i - 1; j >= 0; j--) {
      if (emailDi(tOrd[j]) !== email) continue;
      if (tOrd[j].tipo_evento === "pausa_inizio") { pausaChiude.add(j); break; }
      if (tOrd[j].tipo_evento === "ingresso" || tOrd[j].tipo_evento === "uscita") break;
    }
  });
  return { pausaChiude, pausaSposta };
}
const minutiDa = (ms) => Math.round((ms || 0) / 60000);
const hhmm = (iso) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
const minutiDelGiorno = (hhmmStr) => {
  const [h, m] = String(hhmmStr).split(":").map(Number);
  return h * 60 + m;
};

// La sessione non supera la mezzanotte italiana del giorno di inizio.
const dataRoma = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' });
const oraRoma = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', hourCycle: 'h23' });
const fineGiornata = (startMs) => {
  const [y, m, d] = dataRoma.format(new Date(startMs)).split('-').map(Number);
  const mezzanotteUtc = Date.UTC(y, m - 1, d + 1);
  return mezzanotteUtc - Number(oraRoma.format(mezzanotteUtc)) * 3600000;
};

// ─── ORE PER CANTIERE + SPOSTAMENTI AUTOMATICI ────────────────────────────────
// Le timbrature sono la fonte unica. Una sessione si apre con "ingresso" e si
// chiude con "uscita" (o con l'ingresso successivo, se la chiusura è stata
// dimenticata). Il tempo che intercorre tra la chiusura di un cantiere e
// l'apertura del successivo è uno SPOSTAMENTO, ricavato automaticamente:
// l'operatore non deve timbrare nulla di aggiuntivo.
export function calcolaOrePerCantiere(timbrature) {
  const tOrd = sortTimbri(timbrature);
  const perCantiere = {};
  const ensure = (id, nome) => {
    if (!perCantiere[id]) {
      perCantiere[id] = {
        cantiere_id: id,
        cantiere_nome: nome,
        ingresso: null,
        ore_ms: 0,
        spostamento_ms: 0,
      };
    }
    return perCantiere[id];
  };

  // Le sessioni sono per persona: ognuno apre e chiude la propria.
  const emailDi = (t) => t.user_email || "anon";

  const { pausaChiude, pausaSposta } = calcolaPausaChiude(tOrd);

  const aperte = new Map();
  const durate = new Map();
  const inCorso = new Set();
  const chiudi = (email, ts) => {
    const open = aperte.get(email);
    if (!open) return;
    const g = ensure(open.cantiere_id, open.cantiere_nome);
    // La chiusura non può andare oltre la mezzanotte del giorno di inizio.
    const fine = Math.min(ts, fineGiornata(open.start.getTime()));
    let pausaMs = open.pausaMs;
    if (open.pausaIn) pausaMs += Math.max(0, fine - open.pausaIn);
    const ms = fine - open.start - pausaMs;
    if (ms > 0) {
      g.ore_ms += ms;
      if (!durate.has(email)) durate.set(email, new Map());
      const siti = durate.get(email);
      const prima = siti.get(g);
      siti.delete(g);
      siti.set(g, (prima || 0) + ms);
    }
    aperte.delete(email);
  };

  tOrd.forEach((t, idx) => {
    const email = emailDi(t);
    const c = t.cantiere_id ? ensure(t.cantiere_id, t.cantiere_nome) : null;
    if (t.tipo_evento === "ingresso") {
      // se manca la chiusura della sessione precedente, si chiude qui
      chiudi(email, new Date(t.data_ora));
      aperte.set(email, {
        cantiere_id: t.cantiere_id,
        cantiere_nome: t.cantiere_nome,
        start: new Date(t.data_ora),
        pausaMs: 0,
        pausaIn: null,
      });
      if (c && !c.ingresso) c.ingresso = t;
    } else if (t.tipo_evento === "pausa_inizio") {
      if (pausaChiude.has(idx)) {
        chiudi(email, new Date(t.data_ora));
      } else {
        const open = aperte.get(email);
        if (open) open.pausaIn = new Date(t.data_ora);
      }
    } else if (t.tipo_evento === "pausa_fine") {
      const open = aperte.get(email);
      if (open && open.pausaIn) {
        open.pausaMs += new Date(t.data_ora) - open.pausaIn;
        open.pausaIn = null;
      }
    } else if (t.tipo_evento === "uscita" || t.tipo_evento === "spostamento") {
      chiudi(email, new Date(t.data_ora));
    }
  });
  const adesso = Date.now();
  for (const [email, open] of aperte) {
    if (adesso < fineGiornata(open.start)) inCorso.add(email);
    chiudi(email, adesso);
  }

  // Spostamenti: intervallo tra la chiusura di un cantiere e l'apertura
  // successiva della stessa persona. La durata viene divisa a metà tra cantiere
  // di partenza e di arrivo (con catena A→B→C il cantiere centrale accumula
  // metà di entrambi).
  tOrd.forEach((t, idx) => {
    const partenza = t.tipo_evento === "uscita" || t.tipo_evento === "spostamento" || pausaSposta.has(idx);
    if (!partenza) return;
    if (!t.cantiere_id) return;
    const next = tOrd
      .slice(idx + 1)
      .find((x) => emailDi(x) === emailDi(t) && (x.tipo_evento === "ingresso" || x.tipo_evento === "uscita"));
    if (!next || next.tipo_evento !== "ingresso" || !next.cantiere_id) return;
    const ms = new Date(next.data_ora) - new Date(t.data_ora);
    if (ms <= 0) return;
    const meta = ms / 2;
    if (perCantiere[t.cantiere_id]) perCantiere[t.cantiere_id].spostamento_ms += meta;
    if (perCantiere[next.cantiere_id]) perCantiere[next.cantiere_id].spostamento_ms += meta;
  });

  // Assegna l'unico arrotondamento della persona all'ultimo cantiere lavorato.
  // Così la somma dei cantieri coincide con il totale, anche cambiando sito.
  for (const [email, siti] of durate) {
    const totale = [...siti.values()].reduce((a, b) => a + b, 0);
    const ultimo = [...siti.keys()].at(-1);
    const extra = inCorso.has(email) ? 0 : arrotondaMinutiSu(totale) - totale / 3600000;
    for (const [sito, ms] of siti) {
      (sito.orePerPersona ||= new Map()).set(email, ms / 3600000 + (sito === ultimo ? extra : 0));
    }
  }
  return Object.values(perCantiere).map((g) => ({
    cantiere_id: g.cantiere_id,
    cantiere_nome: g.cantiere_nome,
    ingresso: g.ingresso,
    ore: [...(g.orePerPersona?.values() || [])].reduce((a, b) => a + b, 0),
    ore_ms: g.ore_ms,
    spostamento_ms: g.spostamento_ms,
    ore_spostamento: g.spostamento_ms / 3600000,
    orePerPersona: g.orePerPersona,
    inCorso: inCorso.size > 0,
  }));
}

// Ore di lavoro previste nella giornata: oltre questa soglia gli spostamenti
// diventano trasferta; fino a 8h restano lavoro (ripartiti sui cantieri).
const ORE_LAVORO_GIORNO = 8;

// Regola delle 8 ore: classifica gli spostamenti della giornata.
// La base per le 8 ore è il TEMPO NETTO timbrato (totale timbrato − pausa pranzo)
// = lavorazione + spostamenti. Se il netto raggiunge le 8h, tutti gli
// spostamenti sono trasferta (km sommati, tempo escluso dalle ore lavorate).
// Sotto le 8h, solo la quota di spostamento necessaria a colmare il deficit
// diventa lavoro (fino al fabbisogno); il resto resta trasferta. Il deficit
// in minuti si converte in km tolti dalla trasferta (1 min = 1 km).
export function classificaSpostamentiGiornata(timbrature) {
  const perCantiere = calcolaOrePerCantiere(timbrature);
  const lavoroMs = perCantiere.reduce((s, c) => s + c.ore_ms, 0);
  const spostamentoMs = perCantiere.reduce((s, c) => s + c.spostamento_ms, 0);
  const totLavorazione = perCantiere.reduce((s, c) => s + c.ore, 0);
  const totSpostamento = spostamentoMs / 3600000;
  const nettoMs = lavoroMs + spostamentoMs;
  const sogliaMs = ORE_LAVORO_GIORNO * 3600000;
  // La soglia delle 8 ore è sulla LAVORAZIONE in cantiere (lavoroMs), non sul
  // netto: gli spostamenti non concorrono al raggiungimento delle 8 ore. Solo
  // dopo 8h effettive di cantiere tutti gli spostamenti sono trasferta; prima,
  // la quota di spostamento necessaria a colmare il deficit diventa lavoro e
  // il resto resta trasferta (1 min mancante = 1 km sottratto).
  const oltreOtto = lavoroMs >= sogliaMs;
  const deficitMs = Math.max(0, sogliaMs - lavoroMs);
  const spostamentoLavoroMs = Math.min(spostamentoMs, deficitMs);
  const spostamentoTrasfertaMs = Math.max(0, spostamentoMs - spostamentoLavoroMs);
  const oreSpostamentoLavorative = spostamentoLavoroMs / 3600000;
  const oreSpostamentoTrasferta = spostamentoTrasfertaMs / 3600000;
  const totGiornaliero = perCantiere.some((c) => c.inCorso)
    ? nettoMs / 3600000
    : arrotondaMinutiSu(nettoMs);
  const spostamentoTipo = totSpostamento > 0
    ? (oltreOtto || spostamentoTrasfertaMs > 0 ? "trasferta" : "lavorative")
    : null;
  return {
    totLavorazione,
    totSpostamento,
    oreSpostamentoLavorative,
    oreSpostamentoTrasferta,
    spostamentoTipo,
    totGiornaliero,
    perCantiere,
    nettoMs,
    lavoroMs,
    deficitMs,
  };
}

// ─── SQUADRA DELLA GIORNATA (da timbrature a righe rapportino) ────────────────
// Una persona timbra per sé; il sistema ricostruisce per ognuna ingresso,
// uscita, pausa, spostamenti, ore lavorate ed eventuali anomalie da verificare.
export function buildSquadraDaTimbrature(timbrature, collaboratoriList = [], oreCantieri = calcolaOrePerCantiere(timbrature)) {
  const tOrd = sortTimbri(timbrature);
  const perUser = new Map();

  // Pausa pranzo "tra cantieri": se dopo la fine pausa la persona entra in un
  // cantiere DIVERSO, l'inizio pausa chiude il cantiere corrente e il tratto
  // fine pausa -> ingresso successivo diventa uno spostamento. Negli altri casi
  // la pausa resta un intervallo non lavorato (comportamento invariato).
  const emailDi = (t) => t.user_email || "anon";
  const { pausaChiude, pausaSposta } = calcolaPausaChiude(tOrd);
  const getU = (email, nome) => {
    if (!perUser.has(email)) {
      perUser.set(email, {
        user_email: email,
        nome: nome || "",
        cantieri: [],
        sessions: [],
        pausaMs: 0,
        spostamentoMs: 0,
        primo: null,
        ultimo: null,
        note: [],
      });
    }
    const u = perUser.get(email);
    if (!u.nome && nome) u.nome = nome;
    return u;
  };

  tOrd.forEach((t, idx) => {
    if (!t.user_email) return;
    const u = getU(t.user_email, t.user_nome);
    if (t.nota) u.note.push(t.nota);
    if (t.tipo_evento === "ingresso") {
      if (!u.primo) u.primo = t;
      u.ultimo = t;
      u.sessions.push({
        cantiere_id: t.cantiere_id,
        start: new Date(t.data_ora),
        end: null,
        pausaMs: 0,
        pausaIn: null,
      });
      if (t.cantiere_id && !u.cantieri.includes(t.cantiere_id)) u.cantieri.push(t.cantiere_id);
    } else if (t.tipo_evento === "pausa_inizio") {
      const s = u.sessions[u.sessions.length - 1];
      if (pausaChiude.has(idx)) {
        if (s && !s.end) s.end = new Date(t.data_ora);
        u.pausaInAttesa = new Date(t.data_ora);
      } else if (s) {
        s.pausaIn = new Date(t.data_ora);
      }
    } else if (t.tipo_evento === "pausa_fine") {
      if (u.pausaInAttesa) {
        u.pausaMs += new Date(t.data_ora) - u.pausaInAttesa;
        u.pausaInAttesa = null;
      } else {
        const s = u.sessions[u.sessions.length - 1];
        if (s && s.pausaIn) {
          const d = new Date(t.data_ora) - s.pausaIn;
          s.pausaMs += d;
          u.pausaMs += d;
          s.pausaIn = null;
        }
      }
      if (pausaSposta.has(idx)) {
        const next = tOrd.slice(idx + 1).find((x) => x.user_email === t.user_email && x.tipo_evento === "ingresso");
        if (next) {
          const ms = new Date(next.data_ora) - new Date(t.data_ora);
          if (ms > 0) u.spostamentoMs += ms;
        }
      }
    } else if (t.tipo_evento === "uscita" || t.tipo_evento === "spostamento") {
      const s = u.sessions[u.sessions.length - 1];
      if (s && !s.end) {
        s.end = new Date(t.data_ora);
        if (s.pausaIn) {
          const d = s.end - s.pausaIn;
          s.pausaMs += d;
          u.pausaMs += d;
          s.pausaIn = null;
        }
      }
      u.ultimo = t;
      // spostamento verso l'ingresso successivo della stessa persona
      const next = tOrd.slice(idx + 1).find((x) => x.user_email === t.user_email);
      if (next && next.tipo_evento === "ingresso") {
        const ms = new Date(next.data_ora) - new Date(t.data_ora);
        if (ms > 0) u.spostamentoMs += ms;
      }
    }
  });

  const rows = [...perUser.values()].map((u) => {
    const oreLavorate = oreCantieri.reduce((s, sito) => s + (sito.orePerPersona?.get(u.user_email) || 0), 0);
    const coll = collaboratoriList.find(
      (c) => c.user_email && c.user_email.toLowerCase() === u.user_email.toLowerCase()
    );
    const inCorso = u.sessions.some((s) => !s.end);
    return {
      collaboratore_id: coll?.id || "",
      user_email: u.user_email,
      nome: coll?.nome || u.nome || u.user_email,
      ora_ingresso: u.primo ? hhmm(u.primo.data_ora) : "",
      ora_uscita: !inCorso && u.ultimo ? hhmm(u.ultimo.data_ora) : "",
      pausa_minuti: minutiDa(u.pausaMs),
      spostamento_minuti: minutiDa(u.spostamentoMs),
      ore_lavorate: oreLavorate,
      cantieri: u.cantieri,
      note_timbrature: [...new Set(u.note)].join(" · "),
      // Ha timbrato dalla sede (capannone di Rivignano): nessuna trasferta,
      // anche se il cantiere registrato è lontano.
      in_sede: !!(u.primo && timbroInSede(u.primo) && timbroInSede(u.ultimo)),
      anomalia: "",
    };
  });

  // Anomalie: differenze da verificare rispetto alla squadra del cantiere.
  const media = rows.length ? rows.reduce((s, r) => s + (r.ore_lavorate || 0), 0) / rows.length : 0;
  const primi = rows.map((r) => r.ora_ingresso).filter(Boolean).sort();
  const ultimi = rows.map((r) => r.ora_uscita).filter(Boolean).sort();
  const primoIngresso = primi[0];
  const ultimaUscita = ultimi[ultimi.length - 1];

  rows.forEach((r) => {
    const note = [];
    if (rows.length > 1 && Math.abs((r.ore_lavorate || 0) - media) >= 1) {
      note.push(`Ore diverse dalla media squadra (${fmtOre(r.ore_lavorate)} contro ${fmtOre(media)})`);
    }
    if (primoIngresso && r.ora_ingresso && minutiDelGiorno(r.ora_ingresso) - minutiDelGiorno(primoIngresso) >= 30) {
      note.push(`Ingresso posticipato di ${minutiDelGiorno(r.ora_ingresso) - minutiDelGiorno(primoIngresso)} min`);
    }
    if (ultimaUscita && r.ora_uscita && minutiDelGiorno(ultimaUscita) - minutiDelGiorno(r.ora_uscita) >= 30) {
      note.push(`Uscita anticipata di ${minutiDelGiorno(ultimaUscita) - minutiDelGiorno(r.ora_uscita)} min`);
    }
    if (r.cantieri.length > 1) note.push("Ha lavorato in più cantieri nella giornata");
    if (r.spostamento_minuti > 0) note.push(`Spostamento rilevato (${r.spostamento_minuti} min)`);
    if (rows.length > 1 && r.pausa_minuti === 0) note.push("Nessuna pausa pranzo registrata");
    r.anomalia = note.join(" · ");
  });

  return rows.sort(
    (a, b) => (a.ora_ingresso || "99").localeCompare(b.ora_ingresso || "99") || a.nome.localeCompare(b.nome, "it")
  );
}

function stessaGiornata(iso, giorno) {
  if (!iso) return false;
  return new Date(iso).toDateString() === giorno.toDateString();
}

// ─── UN SOLO RAPPORTINO PER CANTIERE E GIORNATA ───────────────────────────────
// Il rapportino è del cantiere, non della persona: chiunque abbia lavorato può
// generarlo, ma il primo che lo crea lo rende unico per quella giornata.
export async function getRapportinoCantiereGiorno(cantiere_id, giorno) {
  if (!cantiere_id || !giorno) return null;
  const g = new Date(giorno);
  if (isNaN(g.getTime())) return null;
  const list = await base44.entities.Rapportino.filter({ cantiere_id, eliminato: { $ne: true } });
  return list.find((r) => r.data && stessaGiornata(r.data, g)) || null;
}

// Genera la bozza di rapportino per ogni cantiere in cui qualcuno ha lavorato
// nella giornata, riempiendo da solo la squadra con le ore di ciascuno.
// Salta i cantieri che hanno già un rapportino in quella data (di chiunque).
export async function generaRapportiniDaGiornata({
  user,
  giorno,
  timbrature,
  rapportiniEsistenti,
  collaboratoriList = [],
}) {
  const tOrd = sortTimbri(timbrature);
  const oreCantieri = calcolaOrePerCantiere(tOrd);
  const perCantiere = {};
  tOrd.forEach((t) => {
    if (!t.cantiere_id) return;
    if (!perCantiere[t.cantiere_id]) perCantiere[t.cantiere_id] = [];
    perCantiere[t.cantiere_id].push(t);
  });

  const creati = [];
  for (const [cid, timb] of Object.entries(perCantiere)) {
    // Il rapportino nasce al primo ingresso nel cantiere, anche con ore ancora a 0:
    // poi si aggiorna da solo a ogni timbratura della squadra.
    const calc = oreCantieri.find((c) => c.cantiere_id === cid);
    if (!calc) continue;
    const esiste = (rapportiniEsistenti || []).some(
      (r) => r.cantiere_id === cid && stessaGiornata(r.data, giorno)
    );
    if (esiste) continue;

    const squadra = buildSquadraDaTimbrature(timb, collaboratoriList, [calc]);
    const draft = await base44.entities.Rapportino.create({
      data: calc.ingresso?.data_ora || new Date().toISOString(),
      cantiere_id: cid,
      cantiere_nome: calc.cantiere_nome,
      user_email: user.email,
      partecipanti_email: [...new Set([user.email, ...squadra.map((s) => s.user_email).filter(Boolean)])],
      foto: [],
      foto_annotate: [],
      note_generali: "",
      ore_totali_squadra: squadra.reduce((s, r) => s + (r.ore_lavorate || 0), 0),
      ore_spostamento: calc.ore_spostamento || 0,
      collaboratori: squadra,
      has_lavorazioni_extra: false,
      lavorazioni_extra: [],
      lavorazioni_normali: [],
      materiali: [],
      stato: "bozza",
    });
    creati.push(draft);
  }
  return creati;
}

// Sincronizza ore e squadra del rapportino di un cantiere/giorno con le
// timbrature reali (di tutti gli operatori del cantiere). Le note inserite dal
// capo cantiere su ogni persona vengono conservate.
export async function syncRapportinoOreDaTimbratura({ cantiere_id, giorno }) {
  if (!cantiere_id || !giorno) return null;
  const g = new Date(giorno);
  if (isNaN(g.getTime())) return null;
  const inizio = new Date(g); inizio.setHours(0, 0, 0, 0);
  const fine = new Date(g); fine.setHours(23, 59, 59, 999);

  const timb = await base44.entities.Timbratura.filter({
    data_ora: { $gte: inizio.toISOString(), $lt: fine.toISOString() },
  }, 'data_ora', 5000);
  const calc = calcolaOrePerCantiere(timb).find((c) => c.cantiere_id === cantiere_id);
  const squadra = buildSquadraDaTimbrature(timb.filter((t) => t.cantiere_id === cantiere_id), [], calc ? [calc] : []);

  const rapportini = await base44.entities.Rapportino.filter({ cantiere_id, eliminato: { $ne: true } });
  const r = rapportini.find((rr) => rr.data && stessaGiornata(rr.data, g));
  if (!r) return null;

  const notePrec = new Map(
    (r.collaboratori || []).map((c) => [c.user_email || c.collaboratore_id, c.note_imprevisti || ""])
  );
  const collaboratori = squadra.map((s) => ({
    ...s,
    note_imprevisti: notePrec.get(s.user_email || s.collaboratore_id) || "",
  }));
  const ore = collaboratori.reduce((s, c) => s + (c.ore_lavorate || 0), 0);
  const ore_spostamento = calc?.ore_spostamento ?? 0;

  await base44.entities.Rapportino.update(r.id, { ore_totali_squadra: ore, ore_spostamento, collaboratori });
  return { ...r, ore_totali_squadra: ore, ore_spostamento, collaboratori };
}

// Minuti della giornata non coperti né da lavoro né da pausa registrata:
// è il tempo che l'operatore deve spiegare alla chiusura del cantiere
// (spostamenti tra cantieri, fermate, commissioni).
export function minutiScopertiGiornata(timbrature) {
  const tOrd = sortTimbri(timbrature);
  const ingressi = tOrd.filter((t) => t.tipo_evento === "ingresso");
  const uscite = tOrd.filter((t) => t.tipo_evento === "uscita");
  if (!ingressi.length || !uscite.length) return 0;

  const intervallo = new Date(uscite[uscite.length - 1].data_ora) - new Date(ingressi[0].data_ora);
  const emailDi = (t) => t.user_email || "anon";

  const { pausaChiude } = calcolaPausaChiude(tOrd);

  const aperte = new Map();
  const pauseFuoriSessione = new Map();
  let lavorato = 0;
  let pausa = 0;

  tOrd.forEach((t, idx) => {
    const e = emailDi(t);
    if (t.tipo_evento === "ingresso") {
      aperte.set(e, { start: new Date(t.data_ora), pausaMs: 0, pausaIn: null });
    } else if (t.tipo_evento === "pausa_inizio") {
      const s = aperte.get(e);
      if (pausaChiude.has(idx)) {
        if (s) { lavorato += Math.max(0, new Date(t.data_ora) - s.start - s.pausaMs); aperte.delete(e); }
        pauseFuoriSessione.set(e, new Date(t.data_ora));
      } else if (s) {
        s.pausaIn = new Date(t.data_ora);
      }
    } else if (t.tipo_evento === "pausa_fine") {
      const p = pauseFuoriSessione.get(e);
      if (p) { pausa += new Date(t.data_ora) - p; pauseFuoriSessione.delete(e); }
      const s = aperte.get(e);
      if (s && s.pausaIn) { s.pausaMs += new Date(t.data_ora) - s.pausaIn; s.pausaIn = null; }
    } else if (t.tipo_evento === "uscita" || t.tipo_evento === "spostamento") {
      const s = aperte.get(e);
      if (s) {
        if (s.pausaIn) { s.pausaMs += new Date(t.data_ora) - s.pausaIn; s.pausaIn = null; }
        lavorato += Math.max(0, new Date(t.data_ora) - s.start - s.pausaMs);
        pausa += s.pausaMs;
        aperte.delete(e);
      }
    }
  });

  return Math.max(0, Math.round((intervallo - lavorato - pausa) / 60000));
}