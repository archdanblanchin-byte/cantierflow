import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import {
  MapPin, Truck, Users, Zap, Wrench, Package, FileText, AlertTriangle,
} from "lucide-react";
import { fmtOre } from "@/lib/timbratureUtils";
import { useClassificazioneSpostamento } from "@/hooks/useClassificazioneSpostamento";
import NotaSpostamentoLavorativo from "@/components/timbrature/NotaSpostamentoLavorativo";
import InfoHint from "@/components/wizard/InfoHint";

function Section({ icon: Icon, title, children }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Icon className="w-4 h-4 text-primary" />
        <h3 className="font-semibold text-sm">{title}</h3>
      </div>
      <div className="pl-6">{children}</div>
    </div>
  );
}

function Row({ label, value }) {
  if (!value && value !== 0) return null;
  return (
    <div className="flex justify-between text-sm py-1">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

export default function Step6Riepilogo({ data }) {
  const sommaOreNormali = (data.lavorazioni_normali || []).reduce((s, l) => s + (l.ore_totali || 0), 0);
  const sommaOreExtra = (data.lavorazioni_extra || []).reduce((s, l) => s + (l.ore || 0), 0);
  const oreLavoratori = (data.collaboratori || []).reduce((s, c) => s + (c.ore_lavorate || 0), 0) || (data.ore_totali_squadra || 0);
  const oreExtra = data.has_lavorazioni_extra ? sommaOreExtra : 0;
  const delta = oreLavoratori - oreExtra - sommaOreNormali;
  const bilanciato = Math.abs(delta) < 0.01;
  // Classificazione spostamenti secondo la regola delle 8 ore (calcolo giornaliero)
  const { data: classificazione } = useClassificazioneSpostamento(data.user_email, data.data);
  const spoTipo = classificazione?.spostamentoTipo;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
          <FileText className="w-5 h-5 text-primary" />
        </div>
        <div className="flex items-center gap-1.5">
          <h2 className="text-lg font-semibold">Riepilogo</h2>
          <InfoHint title="Prima dell'invio">
            <p>Verifica tutti i dati del rapportino: cantiere, squadra, lavorazioni e materiali.</p>
            <p>Il pulsante «Invia» resta bloccato finché le ore dei lavoratori non sono tutte assegnate alle lavorazioni.</p>
          </InfoHint>
        </div>
      </div>

      {!bilanciato && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">Ore non in pareggio: {delta > 0 ? "mancano" : "sforato di"} {fmtOre(Math.abs(delta))}</p>
            <p className="text-xs mt-0.5">Torna allo step Lavorazioni e assegna tutte le ore dei collaboratori. Il pulsante «Invia» resta bloccato finché le ore non tornano.</p>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-border bg-card divide-y divide-border">
        <div className="p-4">
          <Section icon={MapPin} title="Cantiere">
            <Row label="Nome" value={data.cantiere_nome} />
            <Row label="Data" value={data.data ? format(new Date(data.data), "d MMMM yyyy, HH:mm", { locale: it }) : ""} />
            <Row label="Compilatore" value={data.user_email} />
            {data.note_generali && <Row label="Note" value={data.note_generali} />}
            {(data.foto || []).length > 0 && (
              <div className="flex gap-2 mt-2">
                {data.foto.map((url, i) => (
                  <img key={i} src={url} alt="" className="w-12 h-12 rounded-lg object-cover border" />
                ))}
              </div>
            )}
          </Section>
        </div>

        {(data.ore_utilizzo_piattaforma > 0 || data.ore_noleggio_mezzi > 0 || data.ore_noleggio_plexi > 0) && (
          <div className="p-4">
            <Section icon={Truck} title="Mezzi / Noleggi">
              <Row label="Piattaforma aerea" value={data.ore_utilizzo_piattaforma ? fmtOre(data.ore_utilizzo_piattaforma) : null} />
              <Row label="Noleggio mezzi" value={data.ore_noleggio_mezzi ? `${data.descrizione_noleggio_mezzi || ""} — ${fmtOre(data.ore_noleggio_mezzi)}` : null} />
              <Row label="Noleggio plexi" value={data.ore_noleggio_plexi ? `${data.descrizione_noleggio_plexi || ""} — ${fmtOre(data.ore_noleggio_plexi)}` : null} />
            </Section>
          </div>
        )}

        <div className="p-4">
          <Section icon={Users} title={`Collaboratori (${(data.collaboratori || []).length})`}>
            <Row label="Ore lavorazione" value={fmtOre(data.ore_totali_squadra || 0)} />
            <div className="flex justify-between text-sm py-1 items-center">
              <span className="text-muted-foreground">Ore spostamento (auto)</span>
              <div className="flex items-center gap-2">
                <span className="font-medium">{fmtOre(data.ore_spostamento || 0)}</span>
                {spoTipo && (
                  <Badge variant="outline" className={`text-[10px] ${spoTipo === "trasferta" ? "bg-amber-50 text-amber-700 border-amber-300" : "bg-emerald-50 text-emerald-700 border-emerald-300"}`}>
                    {spoTipo === "trasferta" ? "Trasferta" : "Ore lavorative"}
                  </Badge>
                )}
              </div>
            </div>
            <Row label="Totale ore cantiere" value={fmtOre((data.ore_totali_squadra || 0) + (data.ore_spostamento || 0))} />
            {spoTipo === "lavorative" && (data.ore_spostamento || 0) > 0 && (
              <div className="pt-1"><NotaSpostamentoLavorativo /></div>
            )}
            {(data.collaboratori || []).map((c, i) => (
              <div key={i} className="flex items-center justify-between py-1 text-sm">
                <span>{c.nome}</span>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="text-xs">{fmtOre(c.ore_lavorate)}</Badge>
                  {c.note_imprevisti && <span className="text-xs text-muted-foreground italic">{c.note_imprevisti}</span>}
                </div>
              </div>
            ))}
          </Section>
        </div>

        {data.has_lavorazioni_extra && (data.lavorazioni_extra || []).length > 0 && (
          <div className="p-4">
            <Section icon={Zap} title={`Lavorazioni Extra (${fmtOre(sommaOreExtra)})`}>
              {(data.lavorazioni_extra || []).map((l, i) => (
                <div key={i} className="flex justify-between text-sm py-1">
                  <span>{l.descrizione || "—"}</span>
                  <Badge variant="secondary" className="text-xs">{fmtOre(l.ore)}</Badge>
                </div>
              ))}
            </Section>
          </div>
        )}

        <div className="p-4">
          <Section icon={Wrench} title={`Lavorazioni Normali (${fmtOre(sommaOreNormali)})`}>
            {(data.lavorazioni_normali || []).map((l, i) => (
              <div key={i} className="py-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="font-medium">{l.tipo_lavorazione_nome || l.descrizione_custom || "—"}</span>
                  <Badge variant="secondary" className="text-xs">{fmtOre(l.ore_totali)}</Badge>
                </div>
                {l.descrizione && (
                  <p className="text-xs text-muted-foreground mt-0.5">{l.descrizione}</p>
                )}
              </div>
            ))}
          </Section>
        </div>

        {(data.materiali || []).length > 0 && (
          <div className="p-4">
            <Section icon={Package} title={`Materiali (${data.materiali.length})`}>
              {(data.materiali || []).map((m, i) => (
                <div key={i} className="py-1 text-sm">
                  <div className="flex justify-between">
                    <span>{m.nome || m.descrizione_custom || "—"}</span>
                    <span className="font-medium">{m.quantita} {m.unita_misura}</span>
                  </div>
                  {m.descrizione && (
                    <p className="text-xs text-muted-foreground mt-0.5">{m.descrizione}</p>
                  )}
                </div>
              ))}
            </Section>
          </div>
        )}
      </div>
    </div>
  );
}