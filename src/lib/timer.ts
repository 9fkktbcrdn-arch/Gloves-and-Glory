import type { Database } from "@/lib/database.types";

type GameTimerFields = Pick<
  Database["public"]["Tables"]["games"]["Row"],
  "timer_running" | "timer_accumulated_seconds" | "timer_segment_started_at"
>;

export function effectiveElapsedSeconds(game: GameTimerFields, nowMs = Date.now()): number {
  let total = game.timer_accumulated_seconds;
  if (game.timer_running && game.timer_segment_started_at) {
    const start = new Date(game.timer_segment_started_at).getTime();
    total += Math.max(0, Math.floor((nowMs - start) / 1000));
  }
  return total;
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}
