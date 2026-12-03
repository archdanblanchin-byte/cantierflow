import { Users, Sprout, Compass } from "lucide-react";

export const DOMANDE = [
  { key: "umore_gruppo", titolo: "Umore del gruppo", domanda: "Come ti sei trovato con il tuo gruppo di lavoro?", icon: Users, color: "#7C5CE0", bg: "bg-[#7C5CE0]/10" },
  { key: "crescita_personale", titolo: "Crescita personale", domanda: "Quanto senti di essere cresciuto a livello professionale?", icon: Sprout, color: "#10B981", bg: "bg-[#10B981]/10" },
  { key: "chiarezza_direttive", titolo: "Comunicazione", domanda: "Quanto chiare sono state le direttive ricevute?", icon: Compass, color: "#F59E0B", bg: "bg-[#F59E0B]/10" },
];

export const EMOJI_SCALA = ["😞", "😕", "😐", "🙂", "🤩"];

export function settimanaCorrente() {
  const now = new Date();
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-${String(weekNo).padStart(2, "0")}`;
}