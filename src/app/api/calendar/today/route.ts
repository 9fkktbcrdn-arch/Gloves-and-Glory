import { NextResponse } from "next/server";
import { google } from "googleapis";

const KEYWORDS = /\b(vs|v\.|game|match|soccer|tournament|cup|league)\b/i;

function parseOpponent(title: string): string {
  const t = title.trim();
  const vs = t.match(/\bvs\.?\s+(.+)/i);
  if (vs?.[1]) return vs[1].trim();
  const v = t.match(/\bv\.?\s+(.+)/i);
  if (v?.[1]) return v[1].trim();
  return t;
}

export async function GET() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;
  const calendarId = process.env.GOOGLE_CALENDAR_ID ?? "primary";

  if (!clientId || !clientSecret || !refreshToken) {
    return NextResponse.json({ match: null, configured: false });
  }

  try {
    const oauth2 = new google.auth.OAuth2(clientId, clientSecret);
    oauth2.setCredentials({ refresh_token: refreshToken });
    const cal = google.calendar({ version: "v3", auth: oauth2 });

    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    const res = await cal.events.list({
      calendarId,
      timeMin: start.toISOString(),
      timeMax: end.toISOString(),
      singleEvents: true,
      orderBy: "startTime",
    });

    const events = res.data.items ?? [];
    const teamHint = process.env.GOOGLE_TEAM_NAME_HINT;

    const filtered = events.filter((e) => {
      const title = e.summary ?? "";
      if (!title) return false;
      if (!KEYWORDS.test(title)) return false;
      if (teamHint && !title.toLowerCase().includes(teamHint.toLowerCase())) return false;
      return true;
    });

    const best = filtered[0];
    if (!best) return NextResponse.json({ match: null, configured: true });

    const loc = best.location ?? "";
    const date = (best.start?.date ?? best.start?.dateTime ?? start.toISOString()).slice(0, 10);

    return NextResponse.json({
      configured: true,
      match: {
        opponent: parseOpponent(best.summary ?? ""),
        location: loc,
        date,
        title: best.summary,
      },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Calendar error";
    return NextResponse.json({ error: message, match: null, configured: true }, { status: 200 });
  }
}
