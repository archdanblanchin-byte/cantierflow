import React from "react";
import { motion } from "framer-motion";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

export default function StatCard({ domanda, media, trend, index }) {
  const Icon = domanda.icon;
  const TrendIcon = trend > 0 ? TrendingUp : trend < 0 ? TrendingDown : Minus;
  const trendColor =
    trend > 0
      ? "text-emerald-600 bg-emerald-50"
      : trend < 0
        ? "text-red-500 bg-red-50"
        : "text-muted-foreground bg-muted";

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
      className="bg-card border border-border rounded-3xl p-6 shadow-sm"
    >
      <div className="flex items-center justify-between mb-4">
        <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${domanda.bg}`}>
          <Icon className="w-5 h-5" style={{ color: domanda.color }} />
        </div>
        <div className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${trendColor}`}>
          <TrendIcon className="w-3.5 h-3.5" />
          {trend === null ? "—" : `${trend > 0 ? "+" : ""}${trend.toFixed(1)}`}
        </div>
      </div>
      <p className="text-sm text-muted-foreground font-medium">{domanda.titolo}</p>
      <div className="flex items-end gap-2 mt-1">
        <span className="text-4xl font-bold text-foreground">{media !== null ? media.toFixed(1) : "—"}</span>
        <span className="text-muted-foreground text-sm mb-1.5">/ 5</span>
      </div>
      <div className="mt-3 h-2 rounded-full bg-muted overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: media !== null ? `${(media / 5) * 100}%` : "0%" }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="h-full rounded-full"
          style={{ backgroundColor: domanda.color }}
        />
      </div>
    </motion.div>
  );
}