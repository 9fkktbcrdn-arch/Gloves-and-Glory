import { NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import type { NotificationPrefs } from "@/lib/notification-prefs";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      game_id: string;
      endpoint: string;
      keys: { p256dh: string; auth: string };
      notification_prefs?: NotificationPrefs;
      user_agent?: string;
    };
    if (!body.game_id || !body.endpoint || !body.keys?.p256dh || !body.keys?.auth) {
      return NextResponse.json({ error: "game_id, endpoint, keys required" }, { status: 400 });
    }

    const sql = getSql();
    const prefs = JSON.stringify(body.notification_prefs ?? {});
    const [row] = await sql`
      INSERT INTO push_subscriptions (game_id, endpoint, p256dh, auth, user_agent, notification_prefs)
      VALUES (
        ${body.game_id}::uuid,
        ${body.endpoint},
        ${body.keys.p256dh},
        ${body.keys.auth},
        ${body.user_agent ?? null},
        ${prefs}::jsonb
      )
      ON CONFLICT (endpoint) DO UPDATE SET
        game_id = EXCLUDED.game_id,
        p256dh = EXCLUDED.p256dh,
        auth = EXCLUDED.auth,
        user_agent = EXCLUDED.user_agent,
        notification_prefs = EXCLUDED.notification_prefs
      RETURNING *
    `;
    if (!row) return NextResponse.json({ error: "upsert failed" }, { status: 400 });
    return NextResponse.json({ subscription: row });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Bad request";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
