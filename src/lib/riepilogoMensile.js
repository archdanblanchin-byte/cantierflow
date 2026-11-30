import { startOfMonth, endOfMonth, eachDayOfInterval, format } from "date-fns";
import { arrotondaOre } from "@/lib/timbratureUtils";
import { oreGiornoDaTimbrature, calcolaTrasfertaGiorno, oreStoricheRapportino } from "@/lib/oreLavoratoriUtils";
import { risolviTrasfertaGiorno } from "@/lib/trasfertaValori";

// Ore lavorative previste in una giornata ordinaria.
// Giornate con permesso parziale: la soglia scende delle ore di permesso.
// Giornate di ferie intere: nessuna segnalazione di ore mancanti.
export const ORE_STANDARD_GIORNALIERE = 8;

// Ore in forma compatta per le celle del foglio: "8h", "7h45"
export function fmtOreBreve(ore) {
  if (!ore || ore <= 0) return "";
  const minuti = Math.round(ore * 60);
  const h = Math.floor(minuti / 60);
  const min = minuti % 60;
  return min === 0 ? `${h}h` : `${h}h${String(min).padStart(2, "0")}`;
}

// Ore del permesso in forma compatta: 4 -> "4h", 3.5 -> "3h30", 0.5 -> "30min"
export function fmtOrePermesso(ore) {
  if (!ore || ore <= 0) return "";
  const h = Math.floor(ore);
  const min = Math.round((ore - h) * 60);
  if (h === 0) return `${min}min`;
  return min === 0 ? `${h}h` : `${h}h${String(min).padStart(2, "0")}`;
}

const norm = (s) => (s || "").toLowerCase().trim().replace(/\s+/g, " ");

// Stesso abbinamento usato nel calendario: email del collaboratore, nome
// denormalizzato, oppure "sono io" quando il collaboratore non ha email.
function creaMatcher(collab, me) {
  const nomeCollab = norm(collab.nome);
  const email = collab.user_email || null;
  return (record) => {
    if (email && record.user_email === email) return true;
    if (record.user_nome && nomeCollab && norm(record.user_nome) === nomeCollab) return true;
    if (me?.email && record.user_email === me.email && me.full_name && nomeCollab && email !== me.email) {
      const f = norm(me.full_name);
      if (f === nomeCollab || (nomeCollab.length >= 3 && (f.includes(nomeCollab) || nomeCollab.includes(f)))) return true;
    }
    return false;
  };
}

const cellaVuota = () => ({ oreCantieri: 0, oreSpost: 0, cantieri: [], perCantiere: {}, oreRapportino: {}, luoghi: [], nota: "", permesso: null, permessoOre: null });

/**
 * Foglio riepilogativo del mese: una riga per dipendente, una colonna per giorno.
 * Ogni cella ha ore lavorate, cantiere, trasferta, spostamenti e il dettaglio
 * delle ore per singolo cantiere (usato per i riepiloghi di cantiere).
 */
export function buildRiepilogoMensile({
  collaboratori = [],
  rapportini = [],
  timbrature = [],
  trasferte = [],
  cantieri = [],
  config = null,
  me = null,
  permessi = {},
  mese,
}) {
  const primo = startOfMonth(mese);
  const ultimo = endOfMonth(mese);
  const giorni = eachDayOfInterval({ start: primo, end: ultimo });
  const chiave = (d) => format(d, "yyyy-MM-dd");

  const righe = collaboratori.map((collab) => {
    const match = creaMatcher(collab, me);
    const celle = {};
    const get = (k) => (celle[k] = celle[k] || cellaVuota());

    // 1) rapportini: riserva usata solo per le giornate senza timbrature
    //    (dati storici). Un solo rapportino per cantiere e giornata: eventuali
    //    duplicati non si sommano due volte.
    rapportini.forEach((r) => {
      const d = new Date(r.data);
      if (d < primo || d > ultimo) return;
      const k = chiave(d);
      (r.collaboratori || []).forEach((c) => {
        const ok = c.collaboratore_id === collab.id || (c.nome && collab.nome && c.nome === collab.nome);
        if (!ok) return;
        const cella = get(k);
        const oreStoriche = oreStoricheRapportino(c);
        if (oreStoriche !== null && r.cantiere_nome && !(r.cantiere_nome in cella.oreRapportino)) {
          cella.oreRapportino[r.cantiere_nome] = oreStoriche;
        }
        if (c.note_imprevisti) cella.nota = c.note_imprevisti;
      });
    });

    // 2) timbrature: spostamenti, luoghi di lavoro e trasferta automatica
    timbrature.filter(match).forEach((t) => {
      const d = new Date(t.data_ora);
      if (d < primo || d > ultimo) return;
      const cella = get(chiave(d));
      (cella.tims = cella.tims || []).push(t);
      if (t.lavoro_altro_luogo && t.luogo_lavoro && !cella.luoghi.includes(t.luogo_lavoro)) {
        cella.luoghi.push(t.luogo_lavoro);
      }
      if (t.tipo_evento === "ingresso" && t.cantiere_nome && !cella.cantieri.includes(t.cantiere_nome)) {
        cella.cantieri.push(t.cantiere_nome);
      }
    });

    // 3) trasferte confermate dall'admin (hanno la precedenza sul calcolo automatico)
    trasferte.forEach((t) => {
      if (!t.data || !match(t)) return;
      const d = new Date(t.data + "T00:00:00");
      if (d < primo || d > ultimo) return;
      const cella = get(chiave(d));
      const precedente = cella.trasfertaSalvata;
      if (!precedente || (t.confermata && !precedente.confermata) ||
          (!!t.confermata === !!precedente.confermata && t.updated_date > precedente.updated_date)) {
        cella.trasfertaSalvata = t;
      }
    });

    // 4) permessi e ferie letti in automatico dal calendario Google collegato
    const nomeCollabNorm = norm(collab.nome);
    const primoNome = nomeCollabNorm.split(" ")[0];
    giorni.forEach((d) => {
      const k = chiave(d);
      const lista = permessi[k];
      if (!lista || !lista.length) return;
      const trovato = lista.find((p) => {
        if (p.tipo !== "ferie" && p.tipo !== "permesso") return false;
        const pn = norm(p.nome);
        if (!pn) return false;
        if (pn === primoNome || pn === nomeCollabNorm || nomeCollabNorm.startsWith(pn + " ")) return true;
        // Il titolo può contenere altre parole: basta che il nome sia una di quelle
        return pn.split(" ").includes(primoNome);
      });
      if (trovato) {
        const cella = get(k);
        cella.permesso = trovato.tipo;
        cella.permessoOre = trovato.ore ?? null;
      }
    });

    // 5) sintesi della giornata
    const nomiCantieri = new Set();
    let totOre = 0;
    let totStraordinari = 0;
    let totSpost = 0;
    let totKm = 0;
    let nTrasferte = 0;
    let giorniLavorati = 0;
    let totPermessoOre = 0;
    let giorniFerie = 0;

    Object.values(celle).forEach((cella) => {
      const tims = cella.tims || [];
      if (tims.length) {
        // Ore dalla fonte unica (le timbrature): stesso conteggio del riepilogo
        // timbrature, così i due prospetti combaciano.
        // Le ore della cella sono SOLO la lavorazione in cantiere: gli
        // spostamenti non si sommano (regola delle 8 ore). Il tempo degli
        // spostamenti resta visibile nella colonna "Spost." separata.
        const calc = oreGiornoDaTimbrature(tims);
        cella.oreCantieri = calc.oreCantieri;
        cella.oreSpost = calc.oreSpost;
        cella.oreSpostTot = calc.oreSpostTot || 0;
        cella.perCantiere = calc.perCantiere;
        cella.ore = calc.oreCantieri;
      } else {
        // Nessuna timbratura nella giornata: si usano i rapportini (storico).
        cella.perCantiere = cella.oreRapportino || {};
        cella.oreCantieri = Object.values(cella.perCantiere).reduce((s, o) => s + o, 0);
        cella.oreSpost = 0;
        cella.oreSpostTot = 0;
        cella.cantieri = Object.keys(cella.perCantiere);
      }
      delete cella.oreRapportino;
      // cella.oreSpost = spostamenti conteggiati come lavoro (solo il deficit
      // sotto le 8h). cella.oreSpostTot = tempo totale degli spostamenti
      // (mostrato nella colonna "Spost." del foglio).
      if (!tims.length) cella.ore = arrotondaOre(cella.oreCantieri || 0);
      const trasfertaAuto = tims.length ? calcolaTrasfertaGiorno(tims, cantieri, config) : null;
      cella.trasferta = risolviTrasfertaGiorno(cella.trasfertaSalvata, trasfertaAuto, config);
      delete cella.trasfertaSalvata;
      cella.fascia = cella.trasferta?.tipo_trasferta || null;
      cella.inSede = !!cella.trasferta?.nessuna_trasferta;
      cella.cantiere = cella.cantieri[0] || null;
      cella.cantieri.forEach((n) => nomiCantieri.add(n));

      // Straordinario / deficit rispetto alle ore previste della giornata.
      // Solo se c'è stato lavoro effettivo: giornate senza dati non generano
      // segnalazione di ore mancanti.
      cella.straordinario = 0;
      cella.deficit = 0;
      if (cella.ore > 0 && cella.permesso !== "ferie") {
        const perm = cella.permesso === "permesso" ? (cella.permessoOre || 0) : 0;
        const soglia = ORE_STANDARD_GIORNALIERE - perm;
        if (cella.ore > soglia) {
          cella.straordinario = arrotondaOre(cella.ore - soglia);
        } else if (cella.ore < soglia) {
          cella.deficit = arrotondaOre(soglia - cella.ore);
        }
      }

      totOre += cella.ore;
      totStraordinari += cella.straordinario;
      totSpost += cella.oreSpostTot || cella.oreSpost || 0;
      if (cella.ore > 0) giorniLavorati++;
      if (cella.permesso === "permesso" && cella.permessoOre) totPermessoOre += cella.permessoOre;
      if (cella.permesso === "ferie") giorniFerie++;
      // Km di trasferta riconosciuti (media andata/ritorno meno il tempo mancante)
      const kmTrasferta = cella.trasferta?.km_riconosciuti ?? cella.trasferta?.km_totali;
      if (kmTrasferta) {
        totKm += kmTrasferta;
        nTrasferte++;
      }
      cella.haTimbrature = tims.length > 0;
      delete cella.tims;
    });

    return {
      collaboratore: collab,
      celle,
      cantieriUsati: [...nomiCantieri].sort((a, b) => a.localeCompare(b, "it")),
      totOre,
      totStraordinari: arrotondaOre(totStraordinari),
      totSpost,
      totKm: Math.round(totKm * 10) / 10,
      nTrasferte,
      giorniLavorati,
      totPermessoOre: arrotondaOre(totPermessoOre),
      giorniFerie,
    };
  });

  // Totale di squadra per ogni giorno (riga in fondo al foglio)
  const totaliGiorno = {};
  giorni.forEach((d) => {
    const k = chiave(d);
    totaliGiorno[k] = righe.reduce((s, r) => s + (r.celle[k]?.ore || 0), 0);
  });

  return { giorni, righe, totaliGiorno };
}

// Elenco dei cantieri su cui nel mese sono state registrate ore lavorate
export function cantieriDelMese(riepilogo) {
  const set = new Set();
  riepilogo.righe.forEach((r) =>
    Object.values(r.celle).forEach((c) =>
      Object.entries(c.perCantiere || {}).forEach(([nome, ore]) => {
        if (ore > 0) set.add(nome);
      })
    )
  );
  return [...set].sort((a, b) => a.localeCompare(b, "it"));
}

/**
 * Riepilogo di un singolo cantiere: le persone che ci hanno lavorato nel mese,
 * le ore di ognuna giorno per giorno e il totale per persona.
 */
export function estraiRiepilogoCantiere(riepilogo, nomeCantiere) {
  const righe = riepilogo.righe
    .map((r) => {
      const celle = {};
      let totOre = 0;
      let giorniLavorati = 0;
      Object.entries(r.celle).forEach(([k, c]) => {
        const ore = c.perCantiere?.[nomeCantiere] || 0;
        if (ore > 0) {
          celle[k] = { ore };
          totOre += ore;
          giorniLavorati++;
        }
      });
      return {
        collaboratore: r.collaboratore,
        celle,
        totOre,
        giorniLavorati,
      };
    })
    .filter((r) => r.totOre > 0);

  const totaliGiorno = {};
  riepilogo.giorni.forEach((d) => {
    const k = format(d, "yyyy-MM-dd");
    totaliGiorno[k] = righe.reduce((s, r) => s + (r.celle[k]?.ore || 0), 0);
  });

  return {
    cantiereNome: nomeCantiere,
    giorni: riepilogo.giorni,
    righe,
    totaliGiorno,
    totale: righe.reduce((s, r) => s + r.totOre, 0),
  };
}