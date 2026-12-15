import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Plus, Sun, CloudRain, Trash2, CheckSquare, X, Copy } from "lucide-react";
import { toast } from "sonner";
import ProgrammazioneCard from "@/components/programmazione/ProgrammazioneCard";
import ProgrammazioneFormDialog from "@/components/programmazione/ProgrammazioneFormDialog";
import WeekDateStrip from "@/components/programmazione/WeekDateStrip";
import DuplicaProgrammazioneDialog from "@/components/programmazione/DuplicaProgrammazioneDialog";
import AvvisoDuplicati from "@/components/programmazione/AvvisoDuplicati";
import { trovaDuplicati } from "@/lib/duplicatiProgrammazione";
import { usePermessi } from "@/hooks/usePermessi";

export default function Programmazione() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const embed = params.get("embed") === "1";
  const qc = useQueryClient();
  const today = new Date().toISOString().slice(0, 10);
  const domani = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const [dataSelezionata, setDataSelezionata] = useState(domani);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [duplicaOpen, setDuplicaOpen] = useState(false);
  const [duplicaCantiere, setDuplicaCantiere] = useState(null);
  const [editing, setEditing] = useState(null);
  const { isGestore } = usePermessi();
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [dir, setDir] = useState(0);

  const { data: programmi = [], isLoading } = useQuery({
    queryKey: ["programmazioni", dataSelezionata],
    queryFn: () => base44.entities.Programmazione.filter({ data: dataSelezionata }, "tipo_giornata"),
  });

  const normali = programmi.filter((p) => p.tipo_giornata === "normale");
  const pioggia = programmi.filter((p) => p.tipo_giornata === "pioggia");
  const duplicati = trovaDuplicati(programmi);

  const reload = () => {
    qc.invalidateQueries({ queryKey: ["programmazioni", dataSelezionata] });
    qc.invalidateQueries({ queryKey: ["programma"] });
    qc.invalidateQueries({ queryKey: ["programmazione-giorno"] });
  };

  const handleNew = () => { setEditing(null); setDialogOpen(true); };
  const handleEdit = (item) => { setEditing(item); setDialogOpen(true); };
  const handleDuplicate = (item) => { setDuplicaCantiere(item.cantiere_id || null); setDuplicaOpen(true); };
  const apriDuplicaGiornata = () => { setDuplicaCantiere(null); setDuplicaOpen(true); };
  const chiudiDuplica = () => { setDuplicaOpen(false); setDuplicaCantiere(null); };

  const handleDelete = async (item) => {
    if (!confirm("Eliminare questa programmazione?")) return;
    try {
      await base44.entities.Programmazione.delete(item.id);
      toast.success("Programmazione eliminata");
      reload();
    } catch {
      toast.error("Errore nell'eliminazione");
    }
  };

  const handlePublish = async (item) => {
    try {
      await base44.entities.Programmazione.update(item.id, { stato: "pubblicato" });
      toast.success("Programmazione pubblicata");
      reload();
    } catch {
      toast.error("Errore nella pubblicazione");
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const enterSelect = () => { setSelectMode(true); setSelectedIds(new Set()); };
  const exitSelect = () => { setSelectMode(false); setSelectedIds(new Set()); };

  const handleDeleteGroup = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`Eliminare ${selectedIds.size} programmazioni selezionate?`)) return;
    try {
      for (const id of selectedIds) {
        await base44.entities.Programmazione.delete(id);
      }
      toast.success(`${selectedIds.size} programmazioni eliminate`);
      exitSelect();
      reload();
    } catch {
      toast.error("Errore nell'eliminazione di gruppo");
    }
  };

  const renderGroup = (items, label, Icon, color) => (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${color}`}>
          <Icon className="w-4 h-4 text-white" />
        </div>
        <h3 className="font-semibold text-sm">{label}</h3>
        <span className="text-xs text-muted-foreground">({items.length})</span>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground pl-9">Nessuna programmazione</p>
      ) : (
        <div className="space-y-3">
          {items.map((p) => (
            <ProgrammazioneCard
              key={p.id}
              item={p}
              canManage={isGestore}
              selectable={selectMode}
              selected={selectedIds.has(p.id)}
              onToggleSelect={() => toggleSelect(p.id)}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onPublish={handlePublish}
              onDuplicate={handleDuplicate}
              duplicati={duplicati}
            />
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="bg-card border-b border-border sticky top-0 z-10 safe-area-top-pt">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-3">
          {!embed && (
            <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
          )}
          <div className="flex-1">
            <h1 className="font-bold text-lg">Programmazione</h1>
            <p className="text-xs text-muted-foreground">Pianifica e pubblica le giornate</p>
          </div>
          {isGestore && !selectMode && (
            <Button variant="outline" size="icon" onClick={enterSelect} title="Seleziona multipla">
              <CheckSquare className="w-4 h-4" />
            </Button>
          )}
          {isGestore && !selectMode && (
            <Button
              variant="outline"
              size="icon"
              onClick={apriDuplicaGiornata}
              disabled={programmi.length === 0}
              title="Duplica la giornata nei giorni successivi"
            >
              <Copy className="w-4 h-4" />
            </Button>
          )}
          <Button className="gap-2" onClick={handleNew}>
            <Plus className="w-4 h-4" />Nuova
          </Button>
          {isGestore && selectMode && (
            <Button variant="ghost" size="sm" onClick={exitSelect}>
              <X className="w-4 h-4" />Annulla
            </Button>
          )}
        </div>
        <WeekDateStrip value={dataSelezionata} onChange={setDataSelezionata} dir={dir} onDir={setDir} />
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        {selectMode && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card p-3 shadow-sm sticky top-[120px] z-10">
            <span className="text-sm font-medium">{selectedIds.size} selezionate</span>
            <Button
              variant="destructive"
              size="sm"
              className="gap-2"
              disabled={selectedIds.size === 0}
              onClick={handleDeleteGroup}
            >
              <Trash2 className="w-4 h-4" />Elimina selezionate
            </Button>
          </div>
        )}
        <AnimatePresence mode="popLayout" custom={dir}>
          <motion.div
            key={dataSelezionata}
            initial={dir === 0 ? { opacity: 0 } : dir > 0 ? { x: 60, opacity: 0 } : { x: -60, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={dir === 0 ? { opacity: 0 } : dir > 0 ? { x: -60, opacity: 0 } : { x: 60, opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
          >
            {isLoading ? (
              <p className="text-center text-sm text-muted-foreground py-8">Caricamento...</p>
            ) : (
              <>
                <AvvisoDuplicati duplicati={duplicati} />
                {renderGroup(normali, "Giornata normale", Sun, "bg-amber-500")}
                {renderGroup(pioggia, "Giornata di pioggia", CloudRain, "bg-blue-500")}
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <ProgrammazioneFormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSaved={reload}
        editing={editing}
        defaultData={dataSelezionata}
      />

      <DuplicaProgrammazioneDialog
        open={duplicaOpen}
        onClose={chiudiDuplica}
        dataOrigine={dataSelezionata}
        programmi={programmi}
        cantiereIniziale={duplicaCantiere}
        onDone={reload}
      />
    </div>
  );
}