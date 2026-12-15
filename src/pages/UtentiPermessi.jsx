import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ShieldAlert, Users, LayoutGrid } from "lucide-react";
import BottomNav from "@/components/BottomNav";
import ListaPersone from "@/components/accessi/ListaPersone";
import MatriceRuoli from "@/components/accessi/MatriceRuoli";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "persone", label: "Persone", icon: Users },
  { key: "matrice", label: "Ruoli e accessi", icon: LayoutGrid },
];

export default function UtentiPermessi({ initialTab = "persone" }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [tab, setTab] = useState(initialTab);
  const isAdmin = user?.role === "admin";

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="text-center">
          <ShieldAlert className="w-12 h-12 text-destructive/40 mx-auto mb-3" />
          <p className="font-semibold text-muted-foreground">Accesso riservato agli amministratori</p>
          <Button variant="outline" className="mt-4 gap-2" onClick={() => navigate("/")}>
            <ArrowLeft className="w-4 h-4" /> Torna alla Home
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="bg-card border-b border-border sticky top-0 z-10 safe-area-top-pt">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="font-bold text-lg">Utenti e accessi</h1>
            <p className="text-xs text-muted-foreground">Persone, inviti, ruoli e permessi</p>
          </div>
        </div>
        <div className="max-w-3xl mx-auto px-4 pb-3">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-muted">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={cn(
                  "flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium transition-colors",
                  tab === t.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
                )}
              >
                <t.icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-6">
        {tab === "persone" ? <ListaPersone /> : <MatriceRuoli />}
      </div>

      <BottomNav />
    </div>
  );
}