"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { Database } from "@/lib/database.types";
import { eventLabel } from "@/lib/event-labels";
import { jsonFetch } from "@/lib/json-fetch";
import { cleanSheet, savePercentage, shotAccuracyAgainst } from "@/lib/stats";
import { formatClock } from "@/lib/timer";

type GameRow = Database["public"]["Tables"]["games"]["Row"];
type EventRow = Database["public"]["Tables"]["events"]["Row"];

export function SummaryClient({ gameId }: { gameId: string }) {
  const [game, setGame] = useState<GameRow | null>(null);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [notes, setNotes] = useState("");
  const [ourScore, setOurScore] = useState(0);
  const [theirScore, setTheirScore] = useState(0);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const { game: g } = await jsonFetch<{ game: GameRow }>(`/api/games/${gameId}`);
    setGame(g);
    setNotes(g.notes ?? "");
    setOurScore(g.our_score);
    setTheirScore(g.their_score);
    const { events: data } = await jsonFetch<{ events: EventRow[] }>(`/api/games/${gameId}/events`);
    setEvents(data ?? []);
  }, [gameId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const sp = game ? savePercentage(game) : null;
  const sa = game ? shotAccuracyAgainst(game) : null;
  const cs = game ? cleanSheet(game) : false;

  async function persistPatch(patch: Record<string, unknown>) {
    await jsonFetch(`/api/games/${gameId}`, { method: "PATCH", body: JSON.stringify(patch) });
    await refresh();
  }

  async function saveGame() {
    setBusy(true);
    try {
      await persistPatch({
        notes,
        our_score: ourScore,
        their_score: theirScore,
        status: "saved",
      });
    } finally {
      setBusy(false);
    }
  }

  async function attachVideo(ev: EventRow, file: File | null) {
    if (!file) return;
    if (!navigator.onLine) {
      alert("Video upload requires a connection.");
      return;
    }
    const fd = new FormData();
    fd.append("file", file);
    await fetch(`/api/games/${gameId}/events/${ev.id}/video`, { method: "POST", body: fd });
    await refresh();
  }

  if (!game) {
    return (
      <div style={{ padding: 16 }}>
        <div style={{ height: 14, borderRadius: 12, background: "var(--line)", marginBottom: 10 }} />
        <div style={{ height: 14, borderRadius: 12, background: "var(--line)", width: "70%" }} />
      </div>
    );
  }

  return (
    <div style={{ padding: 16, maxWidth: 760, margin: "0 auto", paddingBottom: 32 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, marginBottom: 12 }}>
        <Link href={`/game/${gameId}/track`} style={{ color: "var(--muted)", fontWeight: 800 }}>
          Back
        </Link>
        <Link href="/history" style={{ color: "var(--green)", fontWeight: 900 }}>
          History
        </Link>
      </div>

      <header style={{ marginBottom: 14 }}>
        <div style={{ fontFamily: "var(--font-head)", fontSize: 30, fontWeight: 900, letterSpacing: -0.4 }}>Final</div>
        <div style={{ color: "var(--muted)", marginTop: 6, fontWeight: 700 }}>
          {game.game_date} · {game.home_away === "home" ? "Home" : "Away"} · {game.location || "Location TBD"}
        </div>
      </header>

      <section
        style={{
          borderRadius: 18,
          border: "1px solid var(--line)",
          background: "var(--bg-elevated)",
          padding: 14,
          boxShadow: "var(--shadow)",
          display: "grid",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
          <div style={{ fontWeight: 900, fontSize: 18 }}>{game.opponent || "Opponent"}</div>
          <div style={{ color: "var(--muted)", fontWeight: 800, fontSize: 12 }}>vs Team</div>
        </div>

        <div
          style={{
            fontFamily: "var(--font-head)",
            fontVariantNumeric: "tabular-nums",
            fontSize: 44,
            fontWeight: 900,
            letterSpacing: -0.6,
            display: "flex",
            gap: 10,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <input
            aria-label="Our score"
            value={ourScore}
            onChange={(e) => setOurScore(Number(e.target.value))}
            type="number"
            style={{
              width: 90,
              textAlign: "center",
              font: "inherit",
              borderRadius: 14,
              border: "1px solid var(--line)",
              background: "color-mix(in oklab, var(--bg) 70%, transparent)",
              color: "var(--text)",
              padding: 8,
            }}
          />
          <span>—</span>
          <input
            aria-label="Their score"
            value={theirScore}
            onChange={(e) => setTheirScore(Number(e.target.value))}
            type="number"
            style={{
              width: 90,
              textAlign: "center",
              font: "inherit",
              borderRadius: 14,
              border: "1px solid var(--line)",
              background: "color-mix(in oklab, var(--bg) 70%, transparent)",
              color: "var(--text)",
              padding: 8,
            }}
          />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <HeroStat label="Save %" value={sp == null ? "N/A" : `${sp.toFixed(0)}%`} />
          <HeroStat label="Clean sheet" value={cs ? "YES" : "NO"} />
        </div>
        <div style={{ color: "var(--muted)", fontWeight: 800, fontSize: 13 }}>
          Shot accuracy against: {sa == null ? "N/A" : `${sa.toFixed(0)}%`}
        </div>
        <div style={{ color: "var(--muted)", fontWeight: 800, fontSize: 13 }}>
          Match time: {formatClock(game.total_match_time_seconds ?? game.timer_accumulated_seconds ?? 0)}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
          <Pill k="Saves" v={game.saves_count} />
          <Pill k="GC" v={game.goals_conceded_count} />
          <Pill k="Catches" v={game.catches_count} />
          <Pill k="Dist" v={game.distribution_count} />
          <Pill k="Shots" v={game.shots_count} />
          <Pill k="SOG" v={game.shots_on_goal_count} />
        </div>
      </section>

      <section style={{ marginTop: 14 }}>
        <div style={{ fontWeight: 900, marginBottom: 10 }}>Event timeline</div>
        <div style={{ position: "relative", paddingLeft: 18 }}>
          <div
            style={{
              position: "absolute",
              left: 6,
              top: 6,
              bottom: 6,
              width: 2,
              background: "color-mix(in oklab, var(--green) 35%, var(--line))",
              borderRadius: 99,
            }}
          />
          <div style={{ display: "grid", gap: 12 }}>
            {events.map((e) => (
              <div key={e.id} style={{ display: "grid", gridTemplateColumns: "92px 1fr auto", gap: 10, alignItems: "center" }}>
                <div style={{ fontVariantNumeric: "tabular-nums", color: "var(--muted)", fontWeight: 800 }}>
                  {formatClock(e.game_clock_seconds)}
                </div>
                <div style={{ fontWeight: 900 }}>{eventLabel(e.type)}</div>
                <VideoButton
                  hasVideo={Boolean(e.video_url)}
                  onOpen={() => {
                    if (e.video_url) window.open(e.video_url, "_blank", "noopener,noreferrer");
                  }}
                  onPick={(file) => void attachVideo(e, file)}
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section style={{ marginTop: 14 }}>
        <div style={{ fontWeight: 900, marginBottom: 8 }}>Game notes</div>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={5}
          style={{
            width: "100%",
            borderRadius: 16,
            border: "1px solid var(--line)",
            padding: 12,
            background: "color-mix(in oklab, var(--bg) 70%, transparent)",
            color: "var(--text)",
            resize: "vertical",
          }}
        />
      </section>

      <button
        type="button"
        disabled={busy}
        onClick={() => void saveGame()}
        style={{
          marginTop: 14,
          width: "100%",
          borderRadius: 16,
          border: "none",
          padding: "14px 14px",
          fontWeight: 900,
          fontSize: 15,
          background: "linear-gradient(180deg, color-mix(in oklab, var(--green) 92%, white), var(--green))",
          color: "#04140a",
        }}
      >
        {busy ? "Saving…" : game.status === "saved" ? "Update saved game" : "Save game"}
      </button>
    </div>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ borderRadius: 16, border: "1px solid var(--line)", padding: 12, background: "color-mix(in oklab, var(--bg) 70%, transparent)" }}>
      <div style={{ color: "var(--muted)", fontSize: 12, fontWeight: 800 }}>{label}</div>
      <div style={{ fontFamily: "var(--font-head)", fontSize: 34, fontWeight: 900, marginTop: 6 }}>{value}</div>
    </div>
  );
}

function Pill({ k, v }: { k: string; v: number }) {
  return (
    <div style={{ borderRadius: 14, border: "1px solid var(--line)", padding: 10, textAlign: "center" }}>
      <div style={{ color: "var(--muted)", fontSize: 11, fontWeight: 900 }}>{k}</div>
      <div style={{ fontWeight: 900, fontSize: 18, marginTop: 6 }}>{v}</div>
    </div>
  );
}

function VideoButton({
  hasVideo,
  onPick,
  onOpen,
}: {
  hasVideo: boolean;
  onPick: (file: File | null) => void;
  onOpen: () => void;
}) {
  if (hasVideo) {
    return (
      <button
        type="button"
        onClick={onOpen}
        style={{
          borderRadius: 12,
          border: "1px solid color-mix(in oklab, var(--green) 55%, var(--line))",
          padding: "8px 10px",
          fontWeight: 900,
          fontSize: 12,
          background: "var(--green-soft)",
          color: "var(--text)",
        }}
      >
        ▶ Clip
      </button>
    );
  }
  return (
    <label
      style={{
        borderRadius: 12,
        border: "1px solid var(--line)",
        padding: "8px 10px",
        fontWeight: 900,
        fontSize: 12,
        color: "var(--muted)",
        cursor: "pointer",
      }}
    >
      ＋ Video
      <input
        type="file"
        accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
        style={{ display: "none" }}
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null;
          e.target.value = "";
          onPick(f);
        }}
      />
    </label>
  );
}
