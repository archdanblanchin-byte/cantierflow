import { useRef, useState } from "react";
import { Info } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/**
 * Icona "i" in un cerchio: la spiegazione resta nascosta finché non ci si
 * avvicina col mouse o non si tocca l'icona. Serve a tenere il wizard compatto
 * senza perdere le istruzioni di compilazione.
 */
export default function InfoHint({ title, children, side = "top", className, icona: Icona = Info }) {
  const [aperto, setAperto] = useState(false);
  // true quando l'utente ha bloccato la finestrella con un tocco/click
  const bloccato = useRef(false);

  const chiudi = () => {
    bloccato.current = false;
    setAperto(false);
  };

  return (
    <Popover
      open={aperto}
      onOpenChange={(o) => {
        setAperto(o);
        if (!o) bloccato.current = false;
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={title || "Informazioni"}
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse" && !bloccato.current) setAperto(true);
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse" && !bloccato.current) chiudi();
          }}
          className={cn(
            "inline-flex items-center justify-center w-5 h-5 rounded-full border border-muted-foreground/40 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0 align-middle",
            className
          )}
        >
          <Icona className="w-3 h-3" />
        </button>
      </PopoverTrigger>
      <PopoverContent side={side} align="start" className="w-72 text-[12px] leading-relaxed space-y-2">
        {title && <p className="font-semibold text-foreground text-[13px]">{title}</p>}
        <div className="text-muted-foreground space-y-1.5">{children}</div>
      </PopoverContent>
    </Popover>
  );
}