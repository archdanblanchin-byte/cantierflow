import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Trash2, Info } from "lucide-react";
import { toast } from "sonner";
import CestinoCard from "@/components/cestino/CestinoCard";
import { caricaCestino, ripristina, eliminaDefinitivamente } from "@/lib/cestinoRapportini";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export default function CestinoRapportini() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [voci, setVoci] = useState([]);
  const [loading, setLoading] = useState(true);
  const [daEliminare, setDaEliminare] = useState(null);

  const carica = async () => {
    try {
      setVoci(await caricaCestino());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { carica(); }, []);

  const handleRipristina = async (voce) => {
    await ripristina(voce);
    await queryClient.invalidateQueries({ queryKey: ["rapportini"] });
    toast.success("Rapportino ripristinato");
    carica();
  };

  const handleElimina = async () => {
    if (!daEliminare) return;
    await eliminaDefinitivamente(daEliminare);
    setDaEliminare(null);
    toast.success("Rapportino eliminato definitivamente");
    carica();
  };

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="bg-card border-b border-border safe-area-top-pt">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="font-bold text-lg">Cestino rapportini</h1>
            <p className="text-xs text-muted-foreground">
              {loading ? "..." : `${voci.length} recuperabil${voci.length === 1 ? "e" : "i"} oggi`}
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-5 space-y-4">
        <div className="flex items-start gap-2 rounded-xl border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <p>I rapportini eliminati restano qui fino a fine giornata. Domani vengono cancellati definitivamente.</p>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => <Skeleton key={i} className="h-32 rounded-xl" />)}
          </div>
        ) : voci.length === 0 ? (
          <div className="text-center py-16">
            <Trash2 className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
            <p className="text-muted-foreground font-medium">Il cestino è vuoto</p>
            <p className="text-sm text-muted-foreground mt-1">I rapportini eliminati oggi compariranno qui</p>
          </div>
        ) : (
          <div className="space-y-3">
            {voci.map((v) => (
              <CestinoCard
                key={v.id}
                voce={v}
                onRipristina={handleRipristina}
                onElimina={setDaEliminare}
              />
            ))}
          </div>
        )}
      </div>

      <AlertDialog open={!!daEliminare} onOpenChange={(o) => !o && setDaEliminare(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare definitivamente?</AlertDialogTitle>
            <AlertDialogDescription>
              Il rapportino non potrà più essere recuperato.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={handleElimina} className="bg-destructive text-destructive-foreground">
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}