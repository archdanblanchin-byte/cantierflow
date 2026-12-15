// Giorno di calendario italiano (Europe/Rome): le correzioni "entro la
// giornata" si chiudono alla mezzanotte locale, non dopo 24 ore mobili.
const formattatore = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Rome",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function giornoRoma(value = Date.now()) {
  const date = new Date(value);
  if (!Number.isFinite(+date)) return "";
  return formattatore.format(date);
}

export function stessoGiornoRoma(value, now = Date.now()) {
  const date = new Date(value);
  return !!value && Number.isFinite(+date) && giornoRoma(date) === giornoRoma(now);
}