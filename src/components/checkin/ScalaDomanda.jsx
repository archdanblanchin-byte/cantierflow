import React from "react";
import { motion } from "framer-motion";
import { EMOJI_SCALA } from "@/lib/domande";

export default function ScalaDomanda({ domanda, valore, onChange, index }) {
  const Icon = domanda.icon;
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.12 }}
      className="bg-card rounded-3xl border border-border p-6 md:p-8 shadow-sm"
    >
      <div className="flex items-center gap-4 mb-6">
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${domanda.bg}`}>
          <Icon className="w-6 h-6" style={{ color: domanda.color }} />
        </div>
        <div>
          <p className="text-xs uppercase tracking-widest font-semibold" style={{ color: domanda.color }}>
            {domanda.titolo}
          </p>
          <h3 className="font-semibold text-lg text-foreground leading-snug">{domanda.domanda}</h3>
        </div>
      </div>
      <div className="grid grid-cols-5 gap-2 md:gap-3">
        {[1, 2, 3, 4, 5].map((n) => {
          const attivo = valore === n;
          return (
            <motion.button
              key={n}
              whileTap={{ scale: 0.9 }}
              onClick={() => onChange(n)}
              className={`rounded-2xl py-3 md:py-4 flex flex-col items-center gap-1 border-2 transition-all duration-200 ${
                attivo
                  ? "border-transparent text-white shadow-lg scale-105"
                  : "border-border bg-muted/50 hover:border-foreground/20"
              }`}
              style={attivo ? { backgroundColor: domanda.color } : {}}
            >
              <span className="text-xl md:text-2xl">{EMOJI_SCALA[n - 1]}</span>
              <span className={`text-sm font-bold ${attivo ? "text-white" : "text-muted-foreground"}`}>{n}</span>
            </motion.button>
          );
        })}
      </div>
    </motion.div>
  );
}