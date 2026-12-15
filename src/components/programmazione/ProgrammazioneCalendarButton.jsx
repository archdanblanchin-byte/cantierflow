import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

function parseDate(s) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function fmtKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// Icona calendario: apre un mese e porta subito alla giornata scelta.
export default function ProgrammazioneCalendarButton({ value, onChange, onDir }) {
  const [open, setOpen] = useState(false);
  const selezionata = parseDate(value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0 h-9 w-9 rounded-xl"
          title="Cerca una giornata sul calendario"
        >
          <CalendarDays className="w-5 h-5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto p-0">
        <Calendar
          mode="single"
          selected={selezionata}
          defaultMonth={selezionata}
          initialFocus
          onSelect={(d) => {
            if (!d) return;
            onDir?.(0);
            onChange(fmtKey(d));
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}