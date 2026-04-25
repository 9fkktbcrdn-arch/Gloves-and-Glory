import { NextResponse } from "next/server";
import { mapGameRow, getSql } from "@/lib/db";
import { defaultSeasonLabel } from "@/lib/season";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const season = searchParams.get("season");
  const active = searchParams.get("active");
  const sql = getSql();
  if (active === "1") {
    const rows = await sql`
      SELECT * FROM games
      WHERE status IN ('setup', 'live', 'paused')
      ORDER BY game_date DESC, created_at DESC
      LIMIT 1
    `;
    const game = rows[0] ? mapGameRow(rows[0] as unknown as Record<string, unknown>) : null;
    return NextResponse.json({ game });
  }

  const rows = season
    ? await sql`
        SELECT * FROM games
        WHERE status IN ('ended', 'saved') AND season = ${season}
        ORDER BY game_date DESC
      `
    : await sql`
        SELECT * FROM games
        WHERE status IN ('ended', 'saved')
        ORDER BY game_date DESC
      `;
  return NextResponse.json({ games: rows.map((r) => mapGameRow(r as unknown as Record<string, unknown>)) });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      game_date?: string;
      home_team?: string;
      opponent?: string;
      location?: string;
      home_away?: "home" | "away";
      season?: string;
    };
    const sql = getSql();
    const game_date = body.game_date ?? new Date().toISOString().slice(0, 10);
    const [row] = await sql`
      INSERT INTO games (game_date, home_team, opponent, location, home_away, season, status)
      VALUES (
        ${game_date}::date,
        ${body.home_team?.trim() || "Team"},
        ${body.opponent ?? ""},
        ${body.location ?? ""},
        ${(body.home_away ?? "home") as "home" | "away"},
        ${body.season ?? defaultSeasonLabel()},
        'setup'
      )
      RETURNING *
    `;
    if (!row) return NextResponse.json({ error: "insert failed" }, { status: 400 });
    return NextResponse.json({ game: mapGameRow(row as unknown as Record<string, unknown>) });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Bad request";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
