"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Database } from "@/lib/database.types";
import { defaultSeasonLabel } from "@/lib/season";
import { cleanSheet, savePercentage } from "@/lib/stats";
import { jsonFetch } from "@/lib/json-fetch";

type GameRow = Database["public"]["Tables"]["games"]["Row"];

export default function HistoryPage() {
  const season = useMemo(() => defaultSeasonLabel(), []);
  const [games, setGames] = useState<GameRow[] | null>(null);
  const [liveGame, setLiveGame] = useState<GameRow | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { games: g } = await jsonFetch<{ games: GameRow[] }>(`/api/games?season=${encodeURIComponent(season)}`);
        if (!cancelled) setGames(g);
      } catch {
        if (!cancelled) setGames([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [season]);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const { game } = await jsonFetch<{ game: GameRow | null }>("/api/games?active=1");
        if (!cancelled) setLiveGame(game);
      } catch {
        if (!cancelled) setLiveGame(null);
      }
    };
    void run();
    const id = window.setInterval(() => void run(), 2000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  async function deleteGame(id: string) {
    if (deletingId) return;
    const ok = window.confirm("Delete this game from history? This cannot be undone.");
    if (!ok) return;
    setDeletingId(id);
    try {
      await jsonFetch(`/api/games/${id}`, { method: "DELETE" });
      setGames((prev) => (prev ?? []).filter((g) => g.id !== id));
    } catch {
      window.alert("Could not delete that game. Please try again.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div style={{ padding: 16, maxWidth: 760, margin: "0 auto" }}>
      <div style={{ fontFamily: "var(--font-head)", fontSize: 30, fontWeight: 900, marginBottom: 6 }}>Game history</div>
      <div style={{ color: "var(--muted)", fontWeight: 700, marginBottom: 14 }}>Season: {season}</div>

      {liveGame ? (
        <div style={{ marginBottom: 14 }}>
          <div style={{ color: "var(--muted)", fontWeight: 800, marginBottom: 8, fontSize: 13 }}>Live Game</div>
          <Link
            href={`/game/${liveGame.id}`}
            style={{
              borderRadius: 18,
              border: "1px solid color-mix(in oklab, var(--green) 55%, var(--line))",
              background: "var(--bg-elevated)",
              padding: 14,
              boxShadow: "var(--shadow)",
              display: "grid",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
              <div style={{ fontWeight: 900 }}>{liveGame.game_date}</div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 900,
                  padding: "6px 10px",
                  borderRadius: 999,
                  border: "1px solid var(--line)",
                  color: liveGame.status === "live" ? "var(--green)" : "var(--muted)",
                }}
              >
                {liveGame.status.toUpperCase()}
              </div>
            </div>
            <div style={{ fontWeight: 900, fontSize: 18, lineHeight: 1.15 }}>{liveGame.opponent || "Opponent"}</div>
            <div style={{ fontFamily: "var(--font-head)", fontSize: 34, fontWeight: 900 }}>
              {liveGame.our_score} — {liveGame.their_score}
            </div>
            <div style={{ color: "var(--muted)", fontWeight: 700, fontSize: 13 }}>Tap to open live viewer</div>
          </Link>
        </div>
      ) : null}

      {games == null ? (
        <div style={{ display: "grid", gap: 10 }}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} style={{ height: 92, borderRadius: 18, background: "var(--line)", opacity: 0.55 }} />
          ))}
        </div>
      ) : games.length === 0 ? (
        <div style={{ color: "var(--muted)", fontWeight: 700 }}>No saved games yet.</div>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {games.map((g) => {
            const sp = savePercentage(g);
            const cs = cleanSheet(g);
            return (
              <Link
                key={g.id}
                href={`/game/${g.id}/summary`}
                style={{
                  borderRadius: 18,
                  border: cs ? "1px solid color-mix(in oklab, var(--amber) 55%, var(--line))" : "1px solid var(--line)",
                  background: "var(--bg-elevated)",
                  padding: 14,
                  boxShadow: "var(--shadow)",
                  display: "grid",
                  gap: 10,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
                  <div style={{ fontWeight: 900 }}>{g.game_date}</div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 900,
                        padding: "6px 10px",
                        borderRadius: 999,
                        border: "1px solid var(--line)",
                        color: "var(--muted)",
                      }}
                    >
                      {g.home_away === "home" ? "HOME" : "AWAY"}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        void deleteGame(g.id);
                      }}
                      disabled={deletingId === g.id}
                      aria-label="Delete game"
                      style={{
                        border: "1px solid color-mix(in oklab, var(--danger) 45%, var(--line))",
                        background: "transparent",
                        color: "var(--danger)",
                        borderRadius: 10,
                        padding: "4px 8px",
                        fontWeight: 800,
                        fontSize: 12,
                        opacity: deletingId === g.id ? 0.6 : 1,
                      }}
                    >
                      {deletingId === g.id ? "Deleting…" : "Delete"}
                    </button>
                  </div>
                </div>
                <div style={{ fontWeight: 900, fontSize: 18, lineHeight: 1.15 }}>{g.opponent || "Opponent"}</div>
                <div style={{ fontFamily: "var(--font-head)", fontSize: 34, fontWeight: 900 }}>
                  {g.our_score} — {g.their_score}
                </div>
                <div style={{ display: "flex", gap: 10, color: "var(--muted)", fontWeight: 800, fontSize: 13 }}>
                  <span>Save%: {sp == null ? "N/A" : `${sp.toFixed(0)}%`}</span>
                  <span>·</span>
                  <span>Clean sheet: {cs ? "Yes" : "No"}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
