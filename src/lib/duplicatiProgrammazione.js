const chiave = (v) => String(v || "").trim().toLowerCase();

function conta(vals) {
  const map = new Map();
  vals.forEach((v) => {
    const k = chiave(v);
    if (!k) return;
    map.set(k, (map.get(k) || 0) + 1);
  });
  return map;
}

function doppi(map) {
  return [...map.entries()].filter(([, n]) => n > 1).map(([k]) => k);
}

// Nomi che compaiono più di una volta nella stessa giornata.
export function trovaDuplicati(programmi = []) {
  return {
    cantieri: doppi(conta(programmi.map((p) => p.cantiere_nome))),
    collaboratori: doppi(conta(programmi.flatMap((p) => (p.collaboratori || []).map((c) => c.nome)))),
    furgoni: doppi(conta(programmi.flatMap((p) => (p.furgoni || []).map((f) => f.nome)))),
  };
}

export function nomeDoppio(nome, elenco = []) {
  return elenco.includes(chiave(nome));
}

export function haDuplicati(duplicati) {
  if (!duplicati) return false;
  return ["cantieri", "collaboratori", "furgoni"].some((k) => (duplicati[k] || []).length > 0);
}