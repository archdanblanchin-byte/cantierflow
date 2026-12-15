import React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MapPin, Warehouse } from "lucide-react";

// Chiede all'operatore di confermare il timbro quando la posizione GPS non
// corrisponde al cantiere: due scelte dirette, senza passaggi intermedi.
export default function ConfermaPosizioneDialog({
  open, tipo, cantiere, distanza, raggio, loading,
  onConfermaCapannone, onCambiaCantiere, onClose,
}) {
  const km = distanza != null ? (distanza / 1000).toFixed(1) : "—";
  const raggioKm = raggio ? (raggio / 1000).toFixed(1) : "1.5";

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-amber-100">
            <Warehouse className="w-5 h-5 text-amber-600" />
          </div>
          <DialogTitle>Sei fuori cantiere</DialogTitle>
          <DialogDescription>
            {tipo === "capannone" ? (
              <>La tua posizione risulta al capannone e non al cantiere <strong>{cantiere?.nome}</strong>.</>
            ) : (
              <>Sei a <strong>{km} km</strong> dal cantiere <strong>{cantiere?.nome}</strong> (raggio {raggioKm} km).</>
            )}
            {" "}Dimmi dove sei:
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="flex-col sm:flex-col gap-2">
          <Button className="w-full gap-2" disabled={loading} onClick={onConfermaCapannone}>
            <Warehouse className="w-4 h-4" /> Sono in capannone
          </Button>
          <Button variant="outline" className="w-full gap-2" disabled={loading} onClick={onCambiaCantiere}>
            <MapPin className="w-4 h-4" /> Scegli un altro cantiere
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}