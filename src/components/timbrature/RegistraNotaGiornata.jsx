import { useEffect, useRef, useState } from 'react';
import { Mic, Square, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import useRegistrazione, { tempoVocale } from '@/lib/useRegistrazione';

export default function RegistraNotaGiornata({ minutiGiornata, nota, onSave, disabled }) {
  const [avviando, setAvviando] = useState(false);
  const [errore, setErrore] = useState('');
  const contesto = useRef(null);
  contesto.current = { minutiGiornata, nota, onSave, disabled };
  const segnala = (messaggio) => setErrore(messaggio);
  const analizza = async (audio) => {
    const { nota: originale, minutiGiornata } = contesto.current;
    const { data } = await base44.functions.invoke('salvaNotaVocaleTimbratura', { azione: 'testo', audio, minutiGiornata, nota: originale });
    if (typeof data?.testo !== 'string') {
      segnala('Nessuna modifica riconosciuta. La nota è rimasta invariata.');
      return;
    }
    if (contesto.current.nota !== originale || contesto.current.disabled) {
      segnala('La nota è cambiata durante l’elaborazione: ripeti la dettatura per non perdere le modifiche.');
      return;
    }
    try {
      await contesto.current.onSave(data.testo);
      if (data.avviso) toast.warning(data.avviso);
    } catch {
      segnala('Il testo è nella nota, ma non è stato salvato. Premi Salva nota per riprovare.');
    }
  };
  const { stato, secondi, avvia, ferma } = useRegistrazione({ filePrivato: true, onAudio: analizza, onErrore: segnala });
  useEffect(() => { if (stato === 'registrazione' && secondi >= 300) ferma(); }, [stato, secondi, ferma]);
  const elabora = stato === 'elaborazione';
  const bloccato = disabled || avviando || elabora;
  return <div className="ml-auto">
    <Button type="button" size="sm" variant={stato === 'registrazione' ? 'destructive' : 'default'} disabled={stato !== 'registrazione' && bloccato} onClick={async () => { if (stato === 'registrazione') return ferma(); setErrore(''); setAvviando(true); try { await avvia(); } finally { setAvviando(false); } }}>
      {avviando || elabora ? <Loader2 className="animate-spin" /> : stato === 'registrazione' ? <Square /> : <Mic />}{stato === 'registrazione' ? `Termina ${tempoVocale(secondi)}` : elabora ? 'Elaborazione…' : 'Registra audio'}
    </Button>
    {errore && <p role="alert" className="mt-1 text-xs text-destructive">{errore}</p>}
  </div>;
}