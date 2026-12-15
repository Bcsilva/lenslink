const MONOGRAMS = ["#b8432f", "#1f4d3a", "#243e73", "#7a4a12", "#6b2d5b"];

export function formatMoney(cents: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

export function formatDuration(minutes: number) {
  if (minutes % 60 === 0) {
    const hours = minutes / 60;
    return hours === 1 ? "1 hour" : `${hours} hours`;
  }
  if (minutes < 60) return `${minutes} minutes`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `${hours} hr ${rest} min`;
}

export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function monogramColor(id: string) {
  let n = 0;
  for (const ch of id) n = (n + ch.charCodeAt(0)) % MONOGRAMS.length;
  return MONOGRAMS[n] ?? MONOGRAMS[0];
}

export function statusLabel(status: string) {
  switch (status) {
    case "requested":
      return "Requested";
    case "upcoming":
      return "Upcoming";
    case "completed":
      return "Completed";
    case "cancelled":
      return "Cancelled";
    default:
      return status;
  }
}
