import { NextResponse } from "next/server";
import { applyEventDelta } from "@/lib/game-mutations";
import { mapEventRow, mapGameRow, getSql } from "@/lib/db";
import type { EventType, GameHalf } from "@/lib/database.types";
import { notifyGameSubscribers } from "@/lib/push-server";
import { formatClock } from "@/lib/timer";

type Ctx = { params: Promise<{ id: string }> };

type Body = {
  type: EventType;
  game_clock_seconds: number;
  half: GameHalf;
  linked_group_id?: string | null;
};

export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const sql = getSql();
  const rows = await sql`
    SELECT * FROM events
    WHERE game_id = ${id}::uuid
    ORDER BY created_at ASC
  `;
  return NextResponse.json({
    events: rows.map((r) => mapEventRow(r as unknown as Record<string, unknown>)),
  });
}

export async function POST(req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const body = (await req.json()) as Body;
    if (!body?.type || body.game_clock_seconds == null || !body.half) {
      return NextResponse.json({ error: "type, game_clock_seconds, half required" }, { status: 400 });
    }

    const sql = getSql();
    const [game] = await sql`SELECT * FROM games WHERE id = ${id}::uuid`;
    if (!game) return NextResponse.json({ error: "Game not found" }, { status: 404 });

    const g = mapGameRow(game as unknown as Record<string, unknown>);
    const delta = applyEventDelta(body.type);
    const nextRevision = (g.revision ?? 0) + 1;

    const results = await sql.transaction([
      sql`
        INSERT INTO events (game_id, type, game_clock_seconds, half, linked_group_id, revision)
        VALUES (
          ${id}::uuid,
          ${body.type},
          ${body.game_clock_seconds},
          ${body.half},
          ${body.linked_group_id ?? null},
          ${nextRevision}
        )
        RETURNING *
      `,
      sql`
        UPDATE games
        SET
          saves_count = ${g.saves_count + (delta.saves_count ?? 0)},
          goals_conceded_count = ${g.goals_conceded_count + (delta.goals_conceded_count ?? 0)},
          catches_count = ${g.catches_count + (delta.catches_count ?? 0)},
          distribution_count = ${g.distribution_count + (delta.distribution_count ?? 0)},
          shots_count = ${g.shots_count + (delta.shots_count ?? 0)},
          shots_on_goal_count = ${g.shots_on_goal_count + (delta.shots_on_goal_count ?? 0)},
          our_score = ${g.our_score + (delta.our_score ?? 0)},
          their_score = ${g.their_score + (delta.their_score ?? 0)},
          revision = ${nextRevision}
        WHERE id = ${id}::uuid
        RETURNING *
      `,
    ]);

    const eventRows = results[0] as { id: string; type: EventType }[] | undefined;
    const gameRows = results[1] as Record<string, unknown>[] | undefined;
    const event = eventRows?.[0];
    const updatedRow = gameRows?.[0];
    if (!event || !updatedRow) return NextResponse.json({ error: "transaction failed" }, { status: 400 });
    const updated = mapGameRow(updatedRow);
    const eventRow = mapEventRow(event as unknown as Record<string, unknown>);

    const clock = formatClock(body.game_clock_seconds);
    if (body.type === "our_goal") {
      void notifyGameSubscribers({
        gameId: id,
        kind: "our_goal",
        title: "⚽ GOAL",
        body: `Team ${updated.our_score}, Opponent ${updated.their_score} (${clock})`,
        tag: `goal-${event.id}`,
      });
    } else if (body.type === "goal_conceded") {
      void notifyGameSubscribers({
        gameId: id,
        kind: "goal_conceded",
        title: "⚽ Goal conceded",
        body: `Team ${updated.our_score}, Opponent ${updated.their_score} (${clock})`,
        tag: `gc-${event.id}`,
      });
    } else if (body.type === "save") {
      void notifyGameSubscribers({
        gameId: id,
        kind: "save",
        title: "🧤 Save",
        body: `${clock}`,
        tag: `save-${event.id}`,
      });
    } else if (body.type === "catch") {
      void notifyGameSubscribers({
        gameId: id,
        kind: "catch",
        title: "🧤 Catch",
        body: `${clock}`,
        tag: `catch-${event.id}`,
      });
    } else if (body.type === "distribution") {
      void notifyGameSubscribers({
        gameId: id,
        kind: "distribution",
        title: "➡️ Distribution",
        body: `${clock}`,
        tag: `dist-${event.id}`,
      });
    } else if (body.type === "shot" || body.type === "shot_on_goal") {
      void notifyGameSubscribers({
        gameId: id,
        kind: "shot_combo",
        title: "🎯 Shot",
        body: `${clock}`,
        tag: `shot-${event.id}`,
      });
    }

    return NextResponse.json({ game: updated, event: eventRow });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Bad request";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
