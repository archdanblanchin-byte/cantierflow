import {
  ClipboardList, Building2, Camera, BookUser,
  CalendarDays, BarChart2, Settings, Car,
  HardHat, Clock, CalendarClock, StickyNote, Hammer, FileText, Archive, Package, PaintBucket, ListTodo, ClipboardCheck, Ruler, Smile,
} from "lucide-react";

export const RUOLI = [
  { key: "admin", label: "Amministratore", color: "bg-red-500", descrizione: "Accesso completo a tutte le sezioni" },
  { key: "responsabile_tecnico", label: "Responsabile Tecnico", color: "bg-blue-500", descrizione: "Supervisione tecnica e cantieri" },
  { key: "capocantiere", label: "Capocantiere", color: "bg-green-500", descrizione: "Gestione cantieri e rapportini" },
  { key: "collaboratore", label: "Collaboratore", color: "bg-slate-500", descrizione: "Accesso base" },
  { key: "ospite", label: "Ospite", color: "bg-violet-500", descrizione: "Sola lettura sulle sezioni abilitate" },
];

export const SEZIONI_APP = [
  { key: "timbratura", label: "Timbratura", path: "/timbratura", icon: Clock, color: "bg-emerald-600" },
  { key: "rapportini", label: "Rapportino", path: "/rapportini", icon: ClipboardList, color: "bg-blue-500" },
  { key: "cantieri", label: "Cantiere", path: "/cantieri", icon: Building2, color: "bg-emerald-500" },
  { key: "archivio_cantieri", label: "Archivio Cantieri", path: "/archivio-cantieri", icon: Archive, color: "bg-emerald-700" },
  { key: "foto", label: "Foto", path: "/foto", icon: Camera, color: "bg-purple-500" },
  { key: "anagrafe", label: "Anagrafe", path: "/anagrafe", icon: BookUser, color: "bg-slate-600" },
  { key: "inventario", label: "Magazzino", path: "/inventario", icon: Package, color: "bg-lime-600" },
  { key: "campioni", label: "Campioni e avanzi", path: "/campioni", icon: PaintBucket, color: "bg-fuchsia-600" },
  { key: "sopralluogo", label: "Sopralluogo", path: "/sopralluogo", icon: ClipboardCheck, color: "bg-orange-600" },
  { key: "strumenti", label: "Strumenti", path: "/strumenti", icon: Ruler, color: "bg-indigo-600" },
  { key: "ore_lavoratori", label: "Ore Lavoratori", path: "/ore-lavoratori", icon: Clock, color: "bg-amber-500" },
  { key: "programmazione", label: "Programmazione", path: "/programmazione", icon: CalendarClock, color: "bg-sky-500" },
  { key: "programma", label: "Programma", path: "/programma", icon: CalendarDays, color: "bg-orange-500" },
  { key: "cronoprogramma", label: "Cronoprogramma", path: "/cronoprogramma", icon: BarChart2, color: "bg-cyan-500" },
  { key: "permessi_ferie", label: "Calendario", path: "/permessi-ferie", icon: CalendarDays, color: "bg-rose-600" },
  { key: "uso_furgoni", label: "Uso Furgoni", path: "/uso-furgoni", icon: Car, color: "bg-zinc-700" },
  { key: "note", label: "Note", path: "/note", icon: StickyNote, color: "bg-teal-600" },
  { key: "task", label: "Task", path: "/task", icon: ListTodo, color: "bg-emerald-600" },
  { key: "workflow", label: "WorkFlow", path: "/workflow", icon: Hammer, color: "bg-amber-700" },
  { key: "checkin", label: "Check-in", path: "/checkin", icon: Smile, color: "bg-violet-600" },
  { key: "documenti", label: "Documenti", path: "/documenti", icon: FileText, color: "bg-indigo-600" },
  { key: "impostazioni", label: "Impostazioni", path: "/impostazioni", icon: Settings, color: "bg-slate-700", adminOnly: true },
];

export const PERMESSI_DEFAULT = {
  admin: SEZIONI_APP.map(s => s.key),
  responsabile_tecnico: ["strumenti", "sopralluogo", "rapportini", "timbratura", "cantieri", "archivio_cantieri", "foto", "anagrafe", "inventario", "campioni", "ore_lavoratori", "programmazione", "programma", "cronoprogramma", "permessi_ferie", "uso_furgoni", "note", "task", "workflow", "documenti", "checkin"],
  capocantiere: ["strumenti", "sopralluogo", "rapportini", "timbratura", "cantieri", "archivio_cantieri", "foto", "anagrafe", "inventario", "campioni", "ore_lavoratori", "programmazione", "programma", "permessi_ferie", "uso_furgoni", "note", "task", "workflow", "documenti", "checkin"],
  collaboratore: ["rapportini", "timbratura", "cantieri", "archivio_cantieri", "foto", "inventario", "campioni", "permessi_ferie", "uso_furgoni", "note", "task", "workflow", "documenti", "checkin"],
  ospite: ["cantieri", "archivio_cantieri", "foto", "documenti", "campioni", "note", "checkin"],
};

export function getRuoloLabel(key) {
  return RUOLI.find(r => r.key === key)?.label || key;
}

export function getRuoloColor(key) {
  return RUOLI.find(r => r.key === key)?.color || "bg-slate-500";
}

export const ICON_HOME = HardHat;