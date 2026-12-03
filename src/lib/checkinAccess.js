// Accesso riservato alle statistiche e ai risultati del check-in.
// Oltre agli amministratori dell'app, possono vedere Enrico e Jack.
const ALLOWED_EMAILS = [
  "quadrettiblanchin@gmail.com", // Enrico Quadretti
  "jackpittura@gmail.com", // Jack Blanchin
];

export function puoVedereStatistiche(user) {
  if (!user) return false;
  if (user.role === "admin") return true;
  const email = (user.email || "").toLowerCase().trim();
  return ALLOWED_EMAILS.some((e) => e.toLowerCase() === email);
}

export { ALLOWED_EMAILS };