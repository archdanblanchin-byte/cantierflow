import React from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { DOMANDE } from "@/lib/domande";

export default function GraficoAndamento({ dati }) {
  return (
    <div className="bg-card border border-border rounded-3xl p-6 shadow-sm">
      <h3 className="font-semibold text-lg mb-1">Andamento settimanale</h3>
      <p className="text-sm text-muted-foreground mb-6">Media delle risposte, settimana per settimana</p>
      <ResponsiveContainer width="100%" height={320}>
        <LineChart data={dati} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
          <XAxis dataKey="settimana" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
          <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
          <Tooltip contentStyle={{ borderRadius: 16, border: "1px solid hsl(var(--border))", fontSize: 13 }} />
          <Legend wrapperStyle={{ fontSize: 13 }} />
          {DOMANDE.map((d) => (
            <Line
              key={d.key}
              type="monotone"
              dataKey={d.key}
              name={d.titolo}
              stroke={d.color}
              strokeWidth={3}
              dot={{ r: 5, strokeWidth: 2, fill: "#fff" }}
              activeDot={{ r: 7 }}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}