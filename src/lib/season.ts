/** Default season label; spec asked for Fall 2025 baseline — adjust by calendar year. */
export function defaultSeasonLabel(now = new Date()): string {
  const y = now.getFullYear();
  const m = now.getMonth(); // 0-based
  if (m >= 0 && m <= 4) return `Spring ${y}`;
  if (m >= 5 && m <= 7) return `Summer ${y}`;
  return `Fall ${y}`;
}
