import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import MaterialeCombobox from "@/components/wizard/MaterialeCombobox";
import { Plus, Trash2, Package } from "lucide-react";
import DettaturaRapportino from "@/components/wizard/DettaturaRapportino";
import InfoHint from "@/components/wizard/InfoHint";
import NumeroInput from "@/components/wizard/NumeroInput";
import { Switch } from "@/components/ui/switch";

export default function Step5Materiali({ data, onChange, materialiBase }) {
  const materiali = data.materiali || [];

  const addMateriale = () => {
    onChange({
      materiali: [
        ...materiali,
        { materiale_id: "", nome: "", descrizione_custom: "", descrizione: "", unita_misura: "", quantita: 0 },
      ],
    });
  };

  const updateMateriale = (index, updates) => {
    const updated = [...materiali];
    updated[index] = { ...updated[index], ...updates };
    onChange({ materiali: updated });
  };

  const removeMateriale = (index) => {
    onChange({ materiali: materiali.filter((_, i) => i !== index) });
  };



  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
          <Package className="w-5 h-5 text-primary" />
        </div>
        <div className="flex items-center gap-1.5">
          <h2 className="text-lg font-semibold">Aggiungi materiale</h2>
          <InfoHint title="Cosa segnare per ogni materiale">
            <p>
              Scegli come aggiungere i materiali: <strong>Manuale</strong> una riga alla volta, oppure{" "}
              <strong>Dettatura</strong> parlando.
            </p>
            <p>
              Con la dettatura puoi dettare nuovi materiali, correggere quantità o chiedere di rimuovere una voce.
            </p>
            <ul className="list-disc pl-4 space-y-0.5">
              <li><span className="font-medium text-foreground">Materiale</span>: cosa è stato usato (es. pittura bianca opaca, malta fine).</li>
              <li><span className="font-medium text-foreground">Quantità</span>: quanto ne è stato usato (es. 3, 0,5).</li>
              <li><span className="font-medium text-foreground">Unità / tipo di confezione</span>: secchio, sacco, tanica, kg, m, pz…</li>
              <li><span className="font-medium text-foreground">Provenienza</span>: dove l'avete preso — fornitore o magazzino (capannone).</li>
            </ul>
          </InfoHint>
        </div>
      </div>

      {/* Controlli di inserimento — manuale e dettatura affiancati */}
      <div className="flex gap-2 sticky top-0 z-10 -mx-1 px-1 py-1 bg-background/95 backdrop-blur">
        <Button onClick={addMateriale} className="flex-1 gap-2 h-11 justify-center bg-primary/90 hover:bg-primary">
          <Plus className="w-4 h-4" />
          Manuale
        </Button>
        <DettaturaRapportino compatto materiale righe={materiali} catalogo={materialiBase} onConfirm={(righe) => onChange({ materiali: righe })} />
      </div>

      {materiali.map((mat, i) => (
        <div key={i} className="rounded-xl border border-border p-4 bg-card space-y-3">
          <div className="flex items-start gap-3">
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Materiale</Label>
                <MaterialeCombobox
                  materiali={materialiBase}
                  value={mat.materiale_id}
                  onSelect={(m) =>
                    updateMateriale(i, { materiale_id: m.id, nome: m.nome, unita_misura: m.unita_misura || "" })
                  }
                />
                {mat.materiale_id ? (
                  <button
                    type="button"
                    onClick={() => updateMateriale(i, { materiale_id: "", nome: "", unita_misura: "" })}
                    className="text-[11px] text-muted-foreground underline mt-1"
                  >
                    Usa un materiale personalizzato
                  </button>
                ) : null}
              </div>
              {!mat.materiale_id && (
                <div>
                  <Label className="text-xs text-muted-foreground">Nome personalizzato</Label>
                  <Input
                    value={mat.descrizione_custom || ""}
                    onChange={(e) => updateMateriale(i, { descrizione_custom: e.target.value })}
                    className="mt-1"
                    placeholder="Nome materiale..."
                  />
                </div>
              )}
            </div>
            <Button variant="ghost" size="icon" className="mt-5 text-destructive" onClick={() => removeMateriale(i)}>
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs text-muted-foreground">Unità di misura</Label>
              <Input
                value={mat.unita_misura || ""}
                onChange={(e) => updateMateriale(i, { unita_misura: e.target.value })}
                className="mt-1"
                placeholder="Es. kg, m, pz..."
              />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Quantità</Label>
              <NumeroInput
                compact
                value={mat.quantita ?? 0}
                onChange={(v) => updateMateriale(i, { quantita: v })}
              />
            </div>
          </div>
          {(() => {
            const base = materialiBase.find((b) => b.id === mat.materiale_id);
            if (!base?.gestito_magazzino) return null;
            return (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2">
                <div>
                  <p className="text-xs font-semibold text-amber-900">Preso dal capannone</p>
                  <p className="text-[11px] text-amber-800">
                    Giacenza magazzino: {Number(base.giacenza || 0)} {base.unita_misura || ""}
                  </p>
                </div>
                <Switch
                  checked={!!mat.da_capannone}
                  onCheckedChange={(v) => updateMateriale(i, { da_capannone: v })}
                />
              </div>
            );
          })()}
          <div>
            <Label className="text-xs text-muted-foreground">Note / specifica (dove preso, dettagli)</Label>
            <Textarea
              value={mat.descrizione || ""}
              onChange={(e) => updateMateriale(i, { descrizione: e.target.value })}
              className="mt-1"
              placeholder="Es. ritirati al capannone, pittura bianca opaca..."
              rows={2}
            />
          </div>
        </div>
      ))}

      {materiali.length === 0 && (
        <div className="rounded-xl border-2 border-dashed border-border p-8 text-center text-muted-foreground">
          <Package className="w-8 h-8 mx-auto mb-2 opacity-40" />
          <p className="text-sm">Nessun materiale aggiunto</p>
          <p className="text-xs mt-1">Puoi saltare questo step se non sono stati utilizzati materiali</p>
        </div>
      )}
    </div>
  );
}