import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import type { EventRow, GameRow } from "@/lib/database.types";

let _sql: NeonQueryFunction<false, false> | null = null;

export function getSql(): NeonQueryFunction<false, false> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("Missing DATABASE_URL (Neon connection string)");
  }
  if (!_sql) {
    _sql = neon(url);
  }
  return _sql;
}

/** Normalize driver quirks (e.g. bigint) for API JSON. */
export function mapGameRow(r: Record<string, unknown>): GameRow {
  return {
    ...r,
    revision: toNum(r.revision),
    our_score: toNum(r.our_score),
    their_score: toNum(r.their_score),
    timer_accumulated_seconds: toNum(r.timer_accumulated_seconds),
    total_match_time_seconds: r.total_match_time_seconds == null ? null : toNum(r.total_match_time_seconds),
    saves_count: toNum(r.saves_count),
    goals_conceded_count: toNum(r.goals_conceded_count),
    catches_count: toNum(r.catches_count),
    distribution_count: toNum(r.distribution_count),
    shots_count: toNum(r.shots_count),
    shots_on_goal_count: toNum(r.shots_on_goal_count),
  } as GameRow;
}

export function mapEventRow(r: Record<string, unknown>): EventRow {
  return {
    ...r,
    game_clock_seconds: toNum(r.game_clock_seconds),
    revision: toNum(r.revision),
  } as EventRow;
}

function toNum(v: unknown): number {
  if (typeof v === "number" && !Number.isNaN(v)) return v;
  if (typeof v === "string") return parseInt(v, 10) || 0;
  if (typeof v === "bigint") return Number(v);
  return 0;
}
