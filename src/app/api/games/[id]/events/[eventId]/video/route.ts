import { put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { mapEventRow, getSql } from "@/lib/db";

type Ctx = { params: Promise<{ id: string; eventId: string }> };

export async function POST(req: Request, ctx: Ctx) {
  try {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      return NextResponse.json(
        { error: "Video upload requires BLOB_READ_WRITE_TOKEN (Vercel Blob)" },
        { status: 503 },
      );
    }

    const { id, eventId } = await ctx.params;
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof Blob) || file.size === 0) {
      return NextResponse.json({ error: "file required" }, { status: 400 });
    }

    const path = `gloves-glory/${id}/${eventId}-${Date.now()}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    const blob = await put(path, buffer, {
      access: "public",
      contentType: file.type || "video/mp4",
    });
    const video_url = blob.url;

    const sql = getSql();
    const [ev] = await sql`
      UPDATE events
      SET video_url = ${video_url}
      WHERE id = ${eventId}::uuid AND game_id = ${id}::uuid
      RETURNING *
    `;
    if (!ev) return NextResponse.json({ error: "event not found" }, { status: 400 });
    return NextResponse.json({ event: mapEventRow(ev as unknown as Record<string, unknown>), video_url });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Bad request";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
