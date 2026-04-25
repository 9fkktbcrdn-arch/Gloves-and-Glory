import { NextResponse } from "next/server";
import { reverseEventDelta } from "@/lib/game-mutations";
import { mapEventRow, mapGameRow, getSql } from "@/lib/db";
import type { EventRow } from "@/lib/database.types";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const sql = getSql();

  const [game] = await sql`SELECT * FROM games WHERE id = ${id}::uuid`;
  if (!game) return NextResponse.json({ error: "Game not found" }, { status: 404 });
  const g = mapGameRow(game as unknown as Record<string, unknown>);

  const [last] = await sql`
    SELECT * FROM events
    WHERE game_id = ${id}::uuid
    ORDER BY created_at DESC
    LIMIT 1
  `;
  if (!last) return NextResponse.json({ error: "Nothing to undo" }, { status: 400 });
  const lastRow = mapEventRow(last as unknown as Record<string, unknown>);

  let toRemove: EventRow[] = [lastRow];
  if (lastRow.linked_group_id) {
    const group = await sql`
      SELECT * FROM events WHERE linked_group_id = ${lastRow.linked_group_id}::uuid
    `;
    toRemove = group.map((e) => mapEventRow(e as unknown as Record<string, unknown>));
  }

  let agg = { ...g };
  for (const ev of toRemove) {
    const rev = reverseEventDelta(ev.type);
    agg = {
      ...agg,
      saves_count: agg.saves_count + (rev.saves_count ?? 0),
      goals_conceded_count: agg.goals_conceded_count + (rev.goals_conceded_count ?? 0),
      catches_count: agg.catches_count + (rev.catches_count ?? 0),
      distribution_count: agg.distribution_count + (rev.distribution_count ?? 0),
      shots_count: agg.shots_count + (rev.shots_count ?? 0),
      shots_on_goal_count: agg.shots_on_goal_count + (rev.shots_on_goal_count ?? 0),
      our_score: agg.our_score + (rev.our_score ?? 0),
      their_score: agg.their_score + (rev.their_score ?? 0),
    };
  }

  const ids = toRemove.map((e) => e.id);
  const nextRevision = (g.revision ?? 0) + 1;

  const results = await sql.transaction((tx) => [
    tx.query("DELETE FROM events WHERE id = ANY($1::uuid[])", [ids]),
    tx`
      UPDATE games
      SET
        saves_count = ${agg.saves_count},
        goals_conceded_count = ${agg.goals_conceded_count},
        catches_count = ${agg.catches_count},
        distribution_count = ${agg.distribution_count},
        shots_count = ${agg.shots_count},
        shots_on_goal_count = ${agg.shots_on_goal_count},
        our_score = ${agg.our_score},
        their_score = ${agg.their_score},
        revision = ${nextRevision}
      WHERE id = ${id}::uuid
      RETURNING *
    `,
  ]);
  const gameRows = results[1] as Record<string, unknown>[] | undefined;
  const u = gameRows?.[0];
  if (!u) return NextResponse.json({ error: "update failed" }, { status: 400 });

  return NextResponse.json({ game: mapGameRow(u), removed: toRemove });
}
