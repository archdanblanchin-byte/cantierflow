import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/AuthContext";
import { useProfiloAccesso } from "@/hooks/usePermessi";
import { motion, AnimatePresence } from "framer-motion";
import { LogOut, User as UserIcon, ChevronDown } from "lucide-react";

export default function AccountButton() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, logout } = useAuth();
  const profilo = useProfiloAccesso();
  const nome = profilo?.nome || user?.full_name || "";

  const handleLogout = async () => {
    await logout();
    queryClient.clear();
    navigate("/");
  };

  if (!user) {
    return (
      <Link
        to="/account"
        className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary text-primary-foreground text-sm font-medium hover:opacity-90"
      >
        <UserIcon className="w-4 h-4" /> Account
      </Link>
    );
  }

  const iniziale = (nome || user.email || "?").charAt(0).toUpperCase();

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full border border-border bg-card hover:bg-muted/50 transition-colors"
      >
        <span className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center font-semibold text-primary text-sm">
          {iniziale}
        </span>
        <span className="text-sm font-medium text-foreground hidden sm:inline max-w-[120px] truncate">
          {nome || user.email}
        </span>
        <ChevronDown className="w-4 h-4 text-muted-foreground" />
      </button>
      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="absolute right-0 mt-2 w-56 bg-card border border-border rounded-2xl shadow-lg z-50 p-2"
            >
              <div className="px-3 py-2 border-b border-border mb-1">
                <p className="text-sm font-medium text-foreground truncate">{nome || "Utente"}</p>
                <p className="text-xs text-muted-foreground truncate">{user.email}</p>
              </div>
              <Link
                to="/account"
                onClick={() => setOpen(false)}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-foreground hover:bg-muted transition-colors"
              >
                <UserIcon className="w-4 h-4" /> Il mio account
              </Link>
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-foreground hover:bg-muted transition-colors"
              >
                <LogOut className="w-4 h-4" /> Esci
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}