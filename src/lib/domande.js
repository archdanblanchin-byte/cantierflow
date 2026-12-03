import { Users, Sprout, Compass } from "lucide-react";

// Focus stabili (chiave di salvataggio + etichette/icone per le viste aggregate)
export const DOMANDE_FOCUS = [
  { key: "umore_gruppo", titolo: "Umore del gruppo", icon: Users, color: "#7C5CE0", bg: "bg-[#7C5CE0]/10" },
  { key: "crescita_personale", titolo: "Crescita personale", icon: Sprout, color: "#10B981", bg: "bg-[#10B981]/10" },
  { key: "chiarezza_direttive", titolo: "Comunicazione", icon: Compass, color: "#F59E0B", bg: "bg-[#F59E0B]/10" },
];

// Varianti di domande per ogni focus: stesse dimensioni, domande diverse.
// La rotazione è deterministica in base al numero settimana, così tutti vedono
// le stesse domande nello stesso periodo.
export const DOMANDE_LIBRARY = {
  umore_gruppo: [
    "Come ti sei trovato con il tuo gruppo di lavoro?",
    "Com'è stata l'atmosfera del gruppo questa settimana?",
    "Ti sei sentito in sintonia con i tuoi colleghi?",
    "Quanto ti sei sentito supportato dalla tua squadra?",
    "Il clima del team è stato sereno e collaborativo?",
  ],
  crescita_personale: [
    "Quanto senti di essere cresciuto a livello professionale?",
    "Hai imparato qualcosa di nuovo questa settimana?",
    "Ti senti più competente rispetto a prima?",
    "Questa settimana ti ha messo alla prova in modo utile?",
    "Quanto hai potuto mettere in gioco le tue capacità?",
  ],
  chiarezza_direttive: [
    "Quanto chiare sono state le direttive ricevute?",
    "Le indicazioni di lavoro erano comprensibili?",
    "Sapevi sempre cosa ci si aspettava da te?",
    "La comunicazione interna ti è arrivata chiara?",
    "Hai avuto le informazioni necessarie per lavorare bene?",
  ],
};

// DOMANDE rimane per compatibilità (viste aggregate: usa solo titolo/icona/color).
export const DOMANDE = DOMANDE_FOCUS.map((f) => ({
  ...f,
  domanda: DOMANDE_LIBRARY[f.key][0],
}));

export const EMOJI_SCALA = ["😞", "😕", "😐", "🙂", "🤩"];

// Domande della settimana corrente, ruotate in base al numero settimana.
export function domandeAttuali(settimana) {
  const weekNum = parseInt((settimana || "").split("-")[1] || "1", 10);
  return DOMANDE_FOCUS.map((f) => {
    const varianti = DOMANDE_LIBRARY[f.key];
    const idx = ((weekNum - 1) % varianti.length + varianti.length) % varianti.length;
    return { ...f, domanda: varianti[idx] };
  });
}

export function settimanaCorrente() {
  const now = new Date();
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-${String(weekNo).padStart(2, "0")}`;
}

// Finestra di compilazione: aperta dal venerdì al sabato sera.
export function finestraAperta(now = new Date()) {
  const g = now.getDay(); // 0=dom, 5=ven, 6=sab
  return g === 5 || g === 6;
}

// Testo per la prossima apertura (venerdì).
export function prossimaApertura(now = new Date()) {
  const g = now.getDay();
  let giorniAlVenerdi = (5 - g + 7) % 7;
  if (g === 6) giorniAlVenerdi = 6; // sabato -> prossimo venerdì
  if (g === 0) giorniAlVenerdi = 5; // domenica -> venerdì
  if (g === 5) giorniAlVenerdi = 0; // già venerdì
  const ven = new Date(now);
  ven.setDate(now.getDate() + giorniAlVenerdi);
  return ven.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
}