import webpush from "web-push";
import { getSql } from "@/lib/db";
import type { NotificationPrefs } from "@/lib/notification-prefs";

function initWebPush() {
  const subject = process.env.VAPID_SUBJECT;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!subject || !publicKey || !privateKey) return false;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  return true;
}

function mergePrefs(stored: unknown): NotificationPrefs {
  const base = {
    our_goal: true,
    goal_conceded: true,
    save: false,
    catch: false,
    distribution: false,
    shot_combo: false,
    halftime_end: true,
  };
  if (!stored || typeof stored !== "object") return base;
  return { ...base, ...(stored as object) } as NotificationPrefs;
}

export async function notifyGameSubscribers(opts: {
  gameId: string;
  title: string;
  body: string;
  tag: string;
  kind: keyof NotificationPrefs;
}) {
  if (!initWebPush()) return;
  const sql = getSql();
  const subs = await sql`
    SELECT * FROM push_subscriptions WHERE game_id = ${opts.gameId}::uuid
  `;
  if (!subs.length) return;

  const payload = JSON.stringify({
    title: opts.title,
    body: opts.body,
    tag: opts.tag,
    url: `/game/${opts.gameId}`,
  });

  await Promise.all(
    subs.map(async (row) => {
      const r = row as {
        endpoint: string;
        p256dh: string;
        auth: string;
        notification_prefs: unknown;
      };
      const prefs = mergePrefs(r.notification_prefs);
      if (!prefs[opts.kind]) return;
      try {
        await webpush.sendNotification(
          {
            endpoint: r.endpoint,
            keys: { p256dh: r.p256dh, auth: r.auth },
          },
          payload,
        );
      } catch {
        /* ignore invalid subscriptions */
      }
    }),
  );
}
