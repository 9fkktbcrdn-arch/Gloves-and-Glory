"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Database, EventType } from "@/lib/database.types";
import { applyEventDelta, reverseEventDelta } from "@/lib/game-mutations";
import { eventLabel } from "@/lib/event-labels";
import { hapticLight } from "@/lib/haptics";
import { drainOfflineQueue, enqueueOffline, peekQueueLength, popLastQueuedEventAppend } from "@/lib/offline-queue";
import { jsonFetch } from "@/lib/json-fetch";
import { effectiveElapsedSeconds, formatClock } from "@/lib/timer";
import { AnimatedNumber } from "@/components/live/AnimatedNumber";

type GameRow = Database["public"]["Tables"]["games"]["Row"];
type EventRow = Database["public"]["Tables"]["events"]["Row"];

function mergeGame(base: GameRow, patch: Partial<GameRow>): GameRow {
  return { ...base, ...patch };
}

export function LiveGameClient({ gameId, mode }: { gameId: string; mode: "track" | "view" }) {
  const router = useRouter();
  const readOnly = mode === "view";

  const [game, setGame] = useState<GameRow | null>(null);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [online, setOnline] = useState(true);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [undoToast, setUndoToast] = useState<string | null>(null);
  const [scoreBump, setScoreBump] = useState(false);
  const [tick, setTick] = useState(0);
  const mirrorRef = useRef<GameRow | null>(null);

  const refresh = useCallback(async () => {
    const { game: g } = await jsonFetch<{ game: GameRow }>(`/api/games/${gameId}`);
    setGame(g);
    const { events: evs } = await jsonFetch<{ events: EventRow[] }>(`/api/games/${gameId}/events`);
    setEvents(evs ?? []);
  }, [gameId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 250);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const poll = window.setInterval(() => {
      void refresh();
    }, 2000);
    return () => clearInterval(poll);
  }, [gameId, refresh]);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    setOnline(navigator.onLine);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  useEffect(() => {
    if (!online || !game) return;
    let cancelled = false;
    (async () => {
      const pending = await peekQueueLength();
      if (!pending) return;
      try {
        await drainOfflineQueue(async (op) => {
          if (op.kind === "event_append") {
            await jsonFetch(`/api/games/${op.gameId}/events`, {
              method: "POST",
              body: JSON.stringify(op.payload),
            });
          } else if (op.kind === "event_undo") {
            await jsonFetch(`/api/games/${op.gameId}/events/undo`, { method: "POST" });
          } else if (op.kind === "timer") {
            await jsonFetch(`/api/games/${op.gameId}/timer`, {
              method: "POST",
              body: JSON.stringify({ action: op.action }),
            });
          }
        });
        if (cancelled) return;
        mirrorRef.current = null;
        setSyncMsg("Synced");
        window.setTimeout(() => setSyncMsg(null), 1400);
        await refresh();
      } catch {
        if (!cancelled) setSyncMsg("Sync paused — retrying soon");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [online, game, refresh]);

  // `tick` forces recompute while the timer is running and while offline mirrors update.
  const displayGame = useMemo(() => {
    if (!game) return null;
    if (!online && mirrorRef.current) return mirrorRef.current;
    return game;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, online, tick]);

  const seconds = displayGame
    ? effectiveElapsedSeconds({
        timer_running: displayGame.timer_running,
        timer_accumulated_seconds: displayGame.timer_accumulated_seconds,
        timer_segment_started_at: displayGame.timer_segment_started_at,
      })
    : 0;

  async function timerAction(action: "start" | "pause" | "resume" | "end") {
    if (!displayGame || readOnly) return;
    const run = async () => {
      await jsonFetch(`/api/games/${gameId}/timer`, {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      await refresh();
    };
    try {
      if (!navigator.onLine) {
        await enqueueOffline({ kind: "timer", gameId, action });
        applyLocalMirrorFromTimer(action);
        return;
      }
      await run();
      if (action === "end") router.push(`/game/${gameId}/summary`);
    } catch {
      await enqueueOffline({ kind: "timer", gameId, action });
      applyLocalMirrorFromTimer(action);
      if (action === "end") router.push(`/game/${gameId}/summary`);
    }
  }

  async function toggleHalf() {
    if (!displayGame || readOnly || !navigator.onLine) return;
    const nextHalf = displayGame.current_half === "1st" ? "2nd" : "1st";
    await jsonFetch(`/api/games/${gameId}`, {
      method: "PATCH",
      body: JSON.stringify({ current_half: nextHalf }),
    });
    await refresh();
  }

  function applyLocalMirrorFromTimer(action: "start" | "pause" | "resume" | "end") {
    const base = mirrorRef.current ?? game;
    if (!base) return;
    const now = new Date().toISOString();
    let next: GameRow = { ...base };
    if (action === "start") {
      next = mergeGame(next, {
        status: "live",
        timer_running: true,
        timer_segment_started_at: now,
        timer_accumulated_seconds: 0,
        current_half: "1st",
      });
    } else if (action === "pause") {
      const add = next.timer_running
        ? Math.floor(
            (Date.now() - new Date(next.timer_segment_started_at ?? now).getTime()) / 1000,
          )
        : 0;
      next = mergeGame(next, {
        status: "paused",
        timer_running: false,
        timer_segment_started_at: null,
        timer_accumulated_seconds: next.timer_accumulated_seconds + Math.max(0, add),
      });
    } else if (action === "resume") {
      next = mergeGame(next, {
        status: "live",
        timer_running: true,
        timer_segment_started_at: now,
        current_half: next.status === "paused" && next.current_half === "1st" ? "2nd" : next.current_half,
      });
    } else if (action === "end") {
      const add = next.timer_running
        ? Math.floor(
            (Date.now() - new Date(next.timer_segment_started_at ?? now).getTime()) / 1000,
          )
        : 0;
      const total = next.timer_accumulated_seconds + Math.max(0, add);
      next = mergeGame(next, {
        status: "ended",
        timer_running: false,
        timer_segment_started_at: null,
        timer_accumulated_seconds: total,
        total_match_time_seconds: total,
      });
    }
    mirrorRef.current = next;
    setTick((t) => t + 1);
  }

  function applyReverseStatToMirror(type: EventType) {
    const base = mirrorRef.current ?? game;
    if (!base) return;
    const rev = reverseEventDelta(type);
    mirrorRef.current = mergeGame(base, {
      saves_count: base.saves_count + (rev.saves_count ?? 0),
      goals_conceded_count: base.goals_conceded_count + (rev.goals_conceded_count ?? 0),
      catches_count: base.catches_count + (rev.catches_count ?? 0),
      distribution_count: base.distribution_count + (rev.distribution_count ?? 0),
      shots_count: base.shots_count + (rev.shots_count ?? 0),
      shots_on_goal_count: base.shots_on_goal_count + (rev.shots_on_goal_count ?? 0),
      our_score: base.our_score + (rev.our_score ?? 0),
      their_score: base.their_score + (rev.their_score ?? 0),
      revision: Math.max(0, base.revision - 1),
    });
    setTick((t) => t + 1);
  }

  async function appendEvent(type: EventType) {
    if (!displayGame || readOnly) return;
    hapticLight();
    const game_clock_seconds = effectiveElapsedSeconds({
      timer_running: displayGame.timer_running,
      timer_accumulated_seconds: displayGame.timer_accumulated_seconds,
      timer_segment_started_at: displayGame.timer_segment_started_at,
    });
    const payload = {
      type,
      game_clock_seconds,
      half: displayGame.current_half,
    };
    const optimistic = () => {
      const base = mirrorRef.current ?? game;
      if (!base) return;
      const d = applyEventDelta(type);
      mirrorRef.current = mergeGame(base, {
        saves_count: base.saves_count + (d.saves_count ?? 0),
        goals_conceded_count: base.goals_conceded_count + (d.goals_conceded_count ?? 0),
        catches_count: base.catches_count + (d.catches_count ?? 0),
        distribution_count: base.distribution_count + (d.distribution_count ?? 0),
        shots_count: base.shots_count + (d.shots_count ?? 0),
        shots_on_goal_count: base.shots_on_goal_count + (d.shots_on_goal_count ?? 0),
        our_score: base.our_score + (d.our_score ?? 0),
        their_score: base.their_score + (d.their_score ?? 0),
        revision: base.revision + 1,
      });
      setTick((t) => t + 1);
      if (type === "our_goal" || type === "goal_conceded") {
        setScoreBump(true);
        window.setTimeout(() => setScoreBump(false), 520);
      }
    };

    try {
      if (!navigator.onLine) {
        await enqueueOffline({ kind: "event_append", gameId, payload });
        optimistic();
        return;
      }
      await jsonFetch(`/api/games/${gameId}/events`, { method: "POST", body: JSON.stringify(payload) });
      await refresh();
      if (type === "our_goal" || type === "goal_conceded") {
        setScoreBump(true);
        window.setTimeout(() => setScoreBump(false), 520);
      }
    } catch {
      await enqueueOffline({ kind: "event_append", gameId, payload });
      optimistic();
    }
  }

  async function addScore(side: "our" | "their") {
    if (!displayGame || readOnly) return;
    hapticLight();
    const patch =
      side === "our"
        ? { our_score: displayGame.our_score + 1 }
        : { their_score: displayGame.their_score + 1 };
    await jsonFetch(`/api/games/${gameId}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    await refresh();
    setScoreBump(true);
    window.setTimeout(() => setScoreBump(false), 520);
  }

  async function undo() {
    if (!displayGame || readOnly) return;
    hapticLight();

    const finishToast = (msg: string) => {
      setUndoToast(msg);
      window.setTimeout(() => setUndoToast(null), 1600);
    };

    if (!navigator.onLine) {
      const popped = await popLastQueuedEventAppend(gameId);
      if (popped) {
        const type = popped.payload.type as EventType;
        const clock = Number(popped.payload.game_clock_seconds);
        applyReverseStatToMirror(type);
        finishToast(`Removed: ${eventLabel(type)} at ${formatClock(Number.isFinite(clock) ? clock : 0)}`);
        return;
      }
      await enqueueOffline({ kind: "event_undo", gameId });
      finishToast("Connect to undo stats already synced online");
      return;
    }

    try {
      const res = await jsonFetch<{ removed: EventRow[] }>(`/api/games/${gameId}/events/undo`, { method: "POST" });
      const first = res.removed?.[0];
      finishToast(
        first
          ? `Removed: ${eventLabel(first.type)} at ${formatClock(first.game_clock_seconds)}`
          : "Removed last event",
      );
      await refresh();
    } catch {
      const popped = await popLastQueuedEventAppend(gameId);
      if (popped) {
        const type = popped.payload.type as EventType;
        applyReverseStatToMirror(type);
        finishToast(`Removed: ${eventLabel(type)} (offline queue)`);
        return;
      }
      await enqueueOffline({ kind: "event_undo", gameId });
      finishToast("Undo queued — will sync when back online");
    }
  }

  if (!displayGame) {
    return (
      <div style={{ padding: 16, color: "var(--muted)" }}>
        <div style={{ height: 12, borderRadius: 10, background: "var(--line)", marginBottom: 10 }} />
        <div style={{ height: 12, borderRadius: 10, background: "var(--line)", width: "70%" }} />
      </div>
    );
  }

  const g = displayGame;
  const live = g.status === "live";
  const homeTeam = g.home_team?.trim() ? g.home_team : "Team";
  const awayTeam = g.opponent?.trim() ? g.opponent : "Opp";

  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        gap: 10,
        padding: 12,
        overflow: "hidden",
        maxWidth: 720,
        margin: "0 auto",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <Link href="/live" style={{ color: "var(--muted)", fontWeight: 700, fontSize: 13 }}>
          Setup
        </Link>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {!online ? (
            <div style={{ color: "var(--amber)", fontWeight: 800, fontSize: 12 }}>Offline</div>
          ) : null}
          {syncMsg ? <div style={{ color: "var(--green)", fontWeight: 800, fontSize: 12 }}>{syncMsg}</div> : null}
          {live ? (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span className="livePulse" />
              <span style={{ fontWeight: 900, letterSpacing: 1.2, color: "var(--green)", fontSize: 12 }}>LIVE</span>
            </div>
          ) : null}
        </div>
        {readOnly ? (
          <Link href={`/game/${gameId}/track`} style={{ color: "var(--green)", fontWeight: 900, fontSize: 13 }}>
            Tracker view
          </Link>
        ) : (
          <Link href={`/game/${gameId}`} style={{ color: "var(--muted)", fontWeight: 800, fontSize: 13 }}>
            Viewer link
          </Link>
        )}
      </div>

      <section
        style={{
          borderRadius: 16,
          border: "1px solid var(--line)",
          background: "var(--bg-elevated)",
          padding: 12,
          display: "grid",
          gap: 10,
          boxShadow: "var(--shadow)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <div
            style={{
              fontFamily: "var(--font-head)",
              fontVariantNumeric: "tabular-nums",
              fontSize: 44,
              fontWeight: 900,
              letterSpacing: -0.5,
              lineHeight: 1,
            }}
          >
            {formatClock(seconds)}
          </div>
          <button
            type="button"
            onClick={() => void toggleHalf()}
            disabled={readOnly || !online}
            style={{
              padding: "8px 12px",
              borderRadius: 999,
              border: "1px solid var(--line)",
              fontWeight: 900,
              letterSpacing: 1,
              color: "var(--text)",
              background: "color-mix(in oklab, var(--green) 12%, transparent)",
              opacity: readOnly || !online ? 0.6 : 1,
            }}
            aria-label="Toggle half between first and second"
            title={readOnly ? "Viewer mode" : !online ? "Reconnect to change half" : "Tap to toggle half"}
          >
            {g.current_half === "1st" ? "1H" : "2H"}
          </button>
        </div>

      </section>

      <section
        className={scoreBump ? "scoreFlash" : undefined}
        style={{
          borderRadius: 16,
          border: "1px solid var(--line)",
          background: "linear-gradient(180deg, color-mix(in oklab, var(--bg-elevated) 88%, transparent), var(--bg-elevated))",
          padding: 12,
          display: "grid",
          gap: 10,
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr auto 1fr",
            alignItems: "center",
            gap: 10,
          }}
        >
          <div style={{ fontWeight: 900, fontSize: 16, textAlign: "left", lineHeight: 1.1 }}>{homeTeam}</div>
          <div
            style={{
              fontFamily: "var(--font-head)",
              fontVariantNumeric: "tabular-nums",
              fontSize: 34,
              fontWeight: 900,
              textAlign: "center",
              letterSpacing: -0.5,
            }}
          >
            <AnimatedNumber value={g.our_score} /> — <AnimatedNumber value={g.their_score} />
          </div>
          <div style={{ fontWeight: 900, fontSize: 16, textAlign: "right", color: "var(--muted)", lineHeight: 1.1 }}>{awayTeam}</div>
        </div>

        {!readOnly ? (
          <div style={{ display: "flex", justifyContent: "center", gap: 18 }}>
            <button
              type="button"
              onClick={() => void addScore("our")}
              aria-label={`${homeTeam} goal plus one`}
              style={goalChip()}
            >
              ＋ {homeTeam}
            </button>
            <button
              type="button"
              onClick={() => void addScore("their")}
              aria-label={`${awayTeam} goal plus one`}
              style={goalChip(true)}
            >
              ＋ {awayTeam}
            </button>
          </div>
        ) : null}
      </section>

      <section style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: "1fr 1fr", gridTemplateRows: "repeat(3, 1fr)", gap: 10 }}>
        <StatButton
          disabled={readOnly}
          label="Saves"
          count={g.saves_count}
          color="var(--slate)"
          soft="var(--slate-soft)"
          onClick={() => void appendEvent("save")}
        />
        <StatButton
          disabled={readOnly}
          label="Goals Conceded"
          count={g.goals_conceded_count}
          color="var(--slate)"
          soft="var(--slate-soft)"
          onClick={() => void appendEvent("goal_conceded")}
        />
        <StatButton
          disabled={readOnly}
          label="Successful Distribution"
          count={g.distribution_count}
          color="var(--slate)"
          soft="var(--slate-soft)"
          onClick={() => void appendEvent("distribution")}
        />
        <StatButton
          disabled={readOnly}
          label="Shots"
          count={g.shots_count}
          color="var(--slate)"
          soft="var(--slate-soft)"
          onClick={() => void appendEvent("shot")}
        />
        <StatButton
          disabled={readOnly}
          label="Shots on Goal"
          count={g.shots_on_goal_count}
          color="var(--slate)"
          soft="var(--slate-soft)"
          onClick={() => void appendEvent("shot_on_goal")}
        />
        <StatButton
          disabled={readOnly}
          label="Notable Play"
          hideCount
          color="var(--amber)"
          soft="var(--amber-soft)"
          onClick={() => void appendEvent("notable_play")}
        />
      </section>

      {!readOnly ? (
        <section
          style={{
            position: "sticky",
            bottom: "calc(8px + env(safe-area-inset-bottom))",
            zIndex: 5,
            borderRadius: 16,
            border: "1px solid var(--line)",
            background: "color-mix(in oklab, var(--bg-elevated) 92%, transparent)",
            backdropFilter: "blur(10px)",
            WebkitBackdropFilter: "blur(10px)",
            padding: 8,
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr 1fr",
            gap: 8,
          }}
        >
          <IconButton
            label="Start"
            disabled={g.status !== "setup" && g.status !== "paused"}
            onClick={() => void timerAction(g.status === "setup" ? "start" : "resume")}
          />
          <IconButton label="Pause" disabled={g.status !== "live"} onClick={() => void timerAction("pause")} />
          <IconButton
            label="End"
            disabled={g.status !== "live" && g.status !== "paused"}
            onClick={() => void timerAction("end")}
          />
          <IconButton label="Undo" onClick={() => void undo()} />
        </section>
      ) : (
        <div style={{ padding: 10, color: "var(--muted)", fontSize: 13 }}>Read-only viewer</div>
      )}

      {undoToast ? (
        <div style={{ textAlign: "center", color: "var(--muted)", fontSize: 13, fontWeight: 700 }}>{undoToast}</div>
      ) : null}

      {readOnly ? (
        <div style={{ overflow: "auto", maxHeight: 160, borderTop: "1px solid var(--line)", paddingTop: 10 }}>
          <div style={{ fontWeight: 900, marginBottom: 8, color: "var(--muted)", fontSize: 12 }}>Event feed</div>
          <div style={{ display: "grid", gap: 8 }}>
            {events
              .slice()
              .reverse()
              .slice(0, 12)
              .map((e) => (
                <div key={e.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13 }}>
                  <span style={{ color: "var(--muted)", fontVariantNumeric: "tabular-nums" }}>{formatClock(e.game_clock_seconds)}</span>
                  <span style={{ fontWeight: 800 }}>{eventLabel(e.type)}</span>
                </div>
              ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function goalChip(danger = false) {
  return {
    borderRadius: 999,
    border: `1px solid color-mix(in oklab, ${danger ? "var(--danger)" : "var(--green)"} 55%, transparent)`,
    background: danger ? "var(--danger-soft)" : "var(--green-soft)",
    color: "var(--text)",
    padding: "10px 14px",
    fontWeight: 900,
    fontSize: 13,
  } as const;
}

function IconButton({
  label,
  onClick,
  disabled,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      style={{
        width: "100%",
        minHeight: 52,
        borderRadius: 16,
        border: "1px solid var(--line)",
        background: disabled ? "transparent" : "color-mix(in oklab, var(--bg) 70%, transparent)",
        color: disabled ? "var(--muted)" : "var(--text)",
        fontWeight: 900,
        fontSize: 13,
        opacity: disabled ? 0.45 : 1,
        padding: "8px 10px",
      }}
    >
      {label}
    </button>
  );
}

function StatButton({
  label,
  count,
  hideCount,
  onClick,
  disabled,
  color,
  soft,
}: {
  label: string;
  count?: number;
  hideCount?: boolean;
  onClick: () => void;
  disabled?: boolean;
  color: string;
  soft: string;
}) {
  const [pressing, setPressing] = useState(false);
  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={() => setPressing(true)}
      onPointerUp={() => setPressing(false)}
      onPointerLeave={() => setPressing(false)}
      onClick={onClick}
      style={{
        borderRadius: 16,
        border: `1px solid color-mix(in oklab, ${color} 45%, var(--line))`,
        background: `linear-gradient(180deg, color-mix(in oklab, ${soft} 90%, transparent), color-mix(in oklab, ${soft} 55%, transparent))`,
        color: "var(--text)",
        padding: 10,
        minHeight: 0,
        display: "grid",
        alignContent: "center",
        gap: 8,
        transform: pressing ? "scale(0.96)" : "scale(1)",
        transition: "transform 120ms cubic-bezier(.2,.9,.2,1)",
        boxShadow: "0 14px 30px rgba(0,0,0,0.18)",
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <div style={{ fontSize: 13, fontWeight: 800, color: "color-mix(in oklab, var(--text) 72%, transparent)" }}>{label}</div>
      {hideCount ? null : (
        <div style={{ fontFamily: "var(--font-head)", fontSize: 30, fontWeight: 900, fontVariantNumeric: "tabular-nums" }}>
          <AnimatedNumber value={count ?? 0} />
        </div>
      )}
    </button>
  );
}
