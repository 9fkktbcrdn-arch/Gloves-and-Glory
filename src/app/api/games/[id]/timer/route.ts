import { NextResponse } from "next/server";
import { mapGameRow, getSql } from "@/lib/db";
import type { GameUpdate } from "@/lib/database.types";
import { notifyGameSubscribers } from "@/lib/push-server";
import { effectiveElapsedSeconds, formatClock } from "@/lib/timer";

type Ctx = { params: Promise<{ id: string }> };

type Action = "start" | "pause" | "resume" | "end";

function segmentElapsedMs(segmentStartedAt: string | null, nowMs: number): number {
  if (!segmentStartedAt) return 0;
  return Math.max(0, nowMs - new Date(segmentStartedAt).getTime());
}

export async function POST(req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const { action } = (await req.json()) as { action: Action };
    if (!action) return NextResponse.json({ error: "action required" }, { status: 400 });

    const sql = getSql();
    const [game] = await sql`SELECT * FROM games WHERE id = ${id}::uuid`;
    if (!game) return NextResponse.json({ error: "Game not found" }, { status: 404 });

    const g = mapGameRow(game as unknown as Record<string, unknown>);

    const now = new Date();
    const nowMs = now.getTime();
    const nextRevision = (g.revision ?? 0) + 1;

    let patch: Record<string, unknown> = { revision: nextRevision };

    if (action === "start") {
      if (g.status === "ended" || g.status === "saved") {
        return NextResponse.json({ error: "Game already finished" }, { status: 400 });
      }
      patch = {
        ...patch,
        status: "live",
        timer_running: true,
        timer_segment_started_at: now.toISOString(),
        timer_accumulated_seconds: 0,
        current_half: "1st",
      };
    } else if (action === "pause") {
      const add = g.timer_running
        ? Math.floor(segmentElapsedMs(g.timer_segment_started_at, nowMs) / 1000)
        : 0;
      patch = {
        ...patch,
        status: "paused",
        timer_running: false,
        timer_segment_started_at: null,
        timer_accumulated_seconds: g.timer_accumulated_seconds + add,
      };
    } else if (action === "resume") {
      const add = g.timer_running
        ? Math.floor(segmentElapsedMs(g.timer_segment_started_at, nowMs) / 1000)
        : 0;
      const accumulated = g.timer_accumulated_seconds + add;
      const nextHalf = g.status === "paused" && g.current_half === "1st" ? "2nd" : g.current_half;
      patch = {
        ...patch,
        status: "live",
        timer_running: true,
        timer_segment_started_at: now.toISOString(),
        timer_accumulated_seconds: accumulated,
        current_half: nextHalf,
      };
    } else if (action === "end") {
      const add = g.timer_running
        ? Math.floor(segmentElapsedMs(g.timer_segment_started_at, nowMs) / 1000)
        : 0;
      const total = g.timer_accumulated_seconds + add;
      patch = {
        ...patch,
        status: "ended",
        timer_running: false,
        timer_segment_started_at: null,
        timer_accumulated_seconds: total,
        total_match_time_seconds: total,
      };
    }

    const keys = Object.keys(patch) as (keyof GameUpdate)[];
    const values = keys.map((k) => patch[k as string]!);
    const setSql = keys.map((k, i) => `${String(k)} = $${i + 1}`).join(", ");
    const q = `UPDATE games SET ${setSql} WHERE id = $${keys.length + 1}::uuid RETURNING *`;
    const rows = await sql.query(q, [...values, id]);
    const row = rows[0] as Record<string, unknown> | undefined;
    if (!row) return NextResponse.json({ error: "update failed" }, { status: 400 });
    const updated = mapGameRow(row);

    if (action === "pause") {
      const t = formatClock(updated.timer_accumulated_seconds);
      void notifyGameSubscribers({
        gameId: id,
        kind: "halftime_end",
        title: "⏸️ Clock stopped",
        body: `Team ${updated.our_score}, Opponent ${updated.their_score} — ${t}`,
        tag: `pause-${updated.revision}`,
      });
    }
    if (action === "end") {
      const t = formatClock(updated.total_match_time_seconds ?? updated.timer_accumulated_seconds);
      void notifyGameSubscribers({
        gameId: id,
        kind: "halftime_end",
        title: "🏁 Game ended",
        body: `Team ${updated.our_score}, Opponent ${updated.their_score} — ${t}`,
        tag: `end-${updated.revision}`,
      });
    }

    return NextResponse.json({
      game: updated,
      displaySeconds: effectiveElapsedSeconds({
        timer_running: updated.timer_running,
        timer_accumulated_seconds: updated.timer_accumulated_seconds,
        timer_segment_started_at: updated.timer_segment_started_at,
      }),
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Bad request";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
