"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  defaultNotificationPrefs,
  loadLocalNotificationPrefs,
  saveLocalNotificationPrefs,
  type NotificationPrefs,
} from "@/lib/notification-prefs";
import { jsonFetch } from "@/lib/json-fetch";

export function ViewerPushPanel({ gameId }: { gameId: string }) {
  const [prefs, setPrefs] = useState<NotificationPrefs>(defaultNotificationPrefs);
  const [status, setStatus] = useState<string | null>(null);
  const [iosNote, setIosNote] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const hydrated = useRef(false);

  useEffect(() => {
    setPrefs(loadLocalNotificationPrefs());
    const ua = navigator.userAgent;
    setIosNote(/iPhone|iPad|iPod/i.test(ua));
    hydrated.current = true;
  }, []);

  const vapid = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  const supported = useMemo(() => typeof window !== "undefined" && "PushManager" in window && "serviceWorker" in navigator, []);

  const buildResubscribeBody = useCallback(async (): Promise<{
    game_id: string;
    endpoint: string;
    keys: { p256dh: string; auth: string };
    notification_prefs: NotificationPrefs;
    user_agent: string;
  } | null> => {
    if (!supported) return null;
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return null;
    const json = sub.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return null;
    return {
      game_id: gameId,
      endpoint: json.endpoint,
      keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
      notification_prefs: prefs,
      user_agent: navigator.userAgent,
    };
  }, [supported, gameId, prefs]);

  async function enablePush() {
    setStatus(null);
    if (!supported) {
      setStatus("Push not supported in this browser.");
      return;
    }
    if (!vapid) {
      setStatus("Missing NEXT_PUBLIC_VAPID_PUBLIC_KEY on server.");
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm !== "granted") {
      setStatus("Notifications blocked.");
      return;
    }
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapid),
    });
    const json = sub.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
      setStatus("Could not create subscription.");
      return;
    }
    await jsonFetch("/api/push/subscribe", {
      method: "POST",
      body: JSON.stringify({
        game_id: gameId,
        endpoint: json.endpoint,
        keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
        notification_prefs: prefs,
        user_agent: navigator.userAgent,
      }),
    });
    setStatus("Notifications enabled for this match.");
  }

  function updatePrefs(next: NotificationPrefs) {
    setPrefs(next);
    saveLocalNotificationPrefs(next);
  }

  useEffect(() => {
    if (!hydrated.current) return;
    let cancelled = false;
    const t = window.setTimeout(() => {
      void (async () => {
        try {
          const body = await buildResubscribeBody();
          if (!body || cancelled) return;
          await jsonFetch("/api/push/subscribe", { method: "POST", body: JSON.stringify(body) });
        } catch {
          /* ignore */
        }
      })();
    }, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [buildResubscribeBody]);

  return (
    <div style={{ padding: "0 12px 10px", maxWidth: 720, margin: "0 auto" }}>
      <div
        style={{
          borderRadius: 16,
          border: "1px solid var(--line)",
          background: "var(--bg-elevated)",
          padding: 12,
          display: "grid",
          gap: 10,
        }}
      >
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          style={{
            border: "1px solid var(--line)",
            background: "transparent",
            color: "var(--text)",
            borderRadius: 12,
            padding: "10px 12px",
            fontWeight: 800,
            textAlign: "left",
          }}
        >
          {expanded ? "Hide push options" : "Show push options"}
        </button>
        {expanded ? (
          <>
            <div style={{ fontWeight: 900, letterSpacing: 0.2 }}>Viewer notifications</div>
            {iosNote ? (
              <div style={{ color: "var(--muted)", fontSize: 12, lineHeight: 1.4 }}>
                iOS 16.4+ in Safari supports Web Push for installed PWAs. Add to Home Screen for best results.
              </div>
            ) : null}
            <div style={{ color: "var(--muted)", fontSize: 12, lineHeight: 1.4 }}>
              Toggle filters update the server automatically when push is enabled.
            </div>
            <div style={{ display: "grid", gap: 8 }}>
              <ToggleRow label="Our goals" value={prefs.our_goal} onChange={(v) => updatePrefs({ ...prefs, our_goal: v })} />
              <ToggleRow label="Goals conceded" value={prefs.goal_conceded} onChange={(v) => updatePrefs({ ...prefs, goal_conceded: v })} />
              <ToggleRow label="Saves" value={prefs.save} onChange={(v) => updatePrefs({ ...prefs, save: v })} />
              <ToggleRow label="Catches" value={prefs.catch} onChange={(v) => updatePrefs({ ...prefs, catch: v })} />
              <ToggleRow label="Distribution" value={prefs.distribution} onChange={(v) => updatePrefs({ ...prefs, distribution: v })} />
              <ToggleRow label="Shots / SOG" value={prefs.shot_combo} onChange={(v) => updatePrefs({ ...prefs, shot_combo: v })} />
              <ToggleRow label="Halftime / end" value={prefs.halftime_end} onChange={(v) => updatePrefs({ ...prefs, halftime_end: v })} />
            </div>
            <button
              type="button"
              onClick={() => void enablePush()}
              style={{
                borderRadius: 14,
                border: "1px solid color-mix(in oklab, var(--green) 45%, var(--line))",
                background: "var(--green-soft)",
                color: "var(--text)",
                fontWeight: 900,
                padding: "12px 12px",
              }}
            >
              Enable push for this game
            </button>
            {status ? <div style={{ color: "var(--muted)", fontSize: 13 }}>{status}</div> : null}
          </>
        ) : null}
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", fontSize: 13 }}>
      <span style={{ color: "var(--muted)", fontWeight: 700 }}>{label}</span>
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}
