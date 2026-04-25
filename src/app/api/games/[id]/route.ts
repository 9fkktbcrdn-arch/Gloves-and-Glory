import { NextResponse } from "next/server";
import { mapGameRow, getSql } from "@/lib/db";
import type { GameUpdate } from "@/lib/database.types";

type Ctx = { params: Promise<{ id: string }> };

const allowed: (keyof GameUpdate)[] = [
  "home_team",
  "opponent",
  "location",
  "home_away",
  "season",
  "notes",
  "status",
  "game_date",
  "our_score",
  "their_score",
  "total_match_time_seconds",
  "timer_running",
  "timer_segment_started_at",
  "timer_accumulated_seconds",
  "current_half",
  "saves_count",
  "goals_conceded_count",
  "catches_count",
  "distribution_count",
  "shots_count",
  "shots_on_goal_count",
];

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const patch = (await req.json()) as Record<string, unknown>;
    const sql = getSql();

    const [cur] = await sql`SELECT revision FROM games WHERE id = ${id}::uuid`;
    if (!cur) return NextResponse.json({ error: "not found" }, { status: 404 });

    const nextRevision = Number((cur as { revision: unknown }).revision) + 1;
    const update: Record<string, unknown> = { revision: nextRevision };
    for (const k of allowed) {
      if (k in patch) update[k] = patch[k];
    }

    const keys = Object.keys(update).filter(
      (k) => (allowed as string[]).includes(k) || k === "revision",
    );
    const values = keys.map((k) => update[k]!);
    const setSql = keys.map((k, i) => `${k} = $${i + 1}`).join(", ");
    const q = `UPDATE games SET ${setSql} WHERE id = $${keys.length + 1}::uuid RETURNING *`;
    const rows = await sql.query(q, [...values, id]);
    const row = rows[0] as Record<string, unknown> | undefined;
    if (!row) return NextResponse.json({ error: "update failed" }, { status: 400 });
    return NextResponse.json({ game: mapGameRow(row) });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Bad request";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const sql = getSql();
  const [row] = await sql`SELECT * FROM games WHERE id = ${id}::uuid`;
  if (!row) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ game: mapGameRow(row as unknown as Record<string, unknown>) });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const sql = getSql();
    const rows = await sql.query("DELETE FROM games WHERE id = $1::uuid RETURNING id", [id]);
    if (!rows[0]) return NextResponse.json({ error: "not found" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Delete failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
