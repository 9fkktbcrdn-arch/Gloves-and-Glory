import { NextResponse } from "next/server";
import { mapEventRow, getSql } from "@/lib/db";

type Ctx = { params: Promise<{ id: string; eventId: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const { id, eventId } = await ctx.params;
    const body = (await req.json()) as { video_url?: string | null };
    const sql = getSql();
    const [ev] = await sql`
      UPDATE events
      SET video_url = ${body.video_url ?? null}
      WHERE id = ${eventId}::uuid AND game_id = ${id}::uuid
      RETURNING *
    `;
    if (!ev) return NextResponse.json({ error: "not found" }, { status: 400 });
    return NextResponse.json({ event: mapEventRow(ev as unknown as Record<string, unknown>) });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Bad request";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
