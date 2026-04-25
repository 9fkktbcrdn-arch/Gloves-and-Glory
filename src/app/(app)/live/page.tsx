"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { defaultSeasonLabel } from "@/lib/season";
import { jsonFetch } from "@/lib/json-fetch";
import { InstallBanner } from "@/components/InstallBanner";
import { DEFAULT_OUR_TEAM_OPTIONS, loadOurTeamOptions } from "@/lib/team-options";

type CalendarMatch = { opponent: string; location: string; date: string; title?: string };

export default function LiveSetupPage() {
  const router = useRouter();
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [homeTeam, setHomeTeam] = useState("Team");
  const [ourTeamOptions, setOurTeamOptions] = useState<string[]>(DEFAULT_OUR_TEAM_OPTIONS);
  const [opponent, setOpponent] = useState("");
  const [date, setDate] = useState(today);
  const [homeAway, setHomeAway] = useState<"home" | "away">("home");
  const [busy, setBusy] = useState(false);
  const [calNote, setCalNote] = useState<string | null>(null);

  useEffect(() => {
    setOurTeamOptions(loadOurTeamOptions());
  }, []);

  useEffect(() => {
    setHomeTeam((prev) => (ourTeamOptions.includes(prev) ? prev : ourTeamOptions[0] ?? "Team"));
  }, [ourTeamOptions]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/calendar/today");
        const data = (await res.json()) as {
          match: CalendarMatch | null;
          configured?: boolean;
          error?: string;
        };
        if (cancelled) return;
        if (!data.configured) {
          setCalNote("Connect Google Calendar in deployment settings to auto-fill games.");
          return;
        }
        if (data.error) {
          setCalNote(data.error);
          return;
        }
        if (data.match) {
          setOpponent(data.match.opponent);
          setDate(data.match.date.slice(0, 10));
          setCalNote("Pulled from Google Calendar — confirm below.");
        } else {
          setCalNote("No matching soccer events found today — enter details manually.");
        }
      } catch {
        if (!cancelled) setCalNote("Calendar unavailable — enter details manually.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function start() {
    setBusy(true);
    try {
      const { game } = await jsonFetch<{ game: { id: string } }>("/api/games", {
        method: "POST",
        body: JSON.stringify({
          home_team: homeTeam,
          opponent,
          home_away: homeAway,
          game_date: date,
          season: defaultSeasonLabel(),
        }),
      });
      router.push(`/game/${game.id}/track`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: "0 auto" }}>
      <InstallBanner />
      <header style={{ marginBottom: 18 }}>
        <div style={{ fontFamily: "var(--font-head)", fontSize: 34, fontWeight: 800, letterSpacing: -0.5 }}>
          Gloves & Glory
        </div>
        <div style={{ color: "var(--muted)", marginTop: 6, fontSize: 15 }}>Pre-match setup</div>
      </header>

      {calNote ? (
        <div
          style={{
            marginBottom: 14,
            padding: 12,
            borderRadius: 14,
            border: "1px solid var(--line)",
            background: "var(--bg-elevated)",
            color: "var(--muted)",
            fontSize: 13,
            lineHeight: 1.4,
          }}
        >
          {calNote}
        </div>
      ) : null}

      <section
        style={{
          borderRadius: 18,
          border: "1px solid var(--line)",
          background: "var(--bg-elevated)",
          boxShadow: "var(--shadow)",
          padding: 14,
          display: "grid",
          gap: 12,
        }}
      >
        <label style={{ display: "grid", gap: 8 }}>
          <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600 }}>Our Team</div>
          <select
            value={homeTeam}
            onChange={(e) => setHomeTeam(e.target.value)}
            style={{
              width: "100%",
              borderRadius: 14,
              border: "1px solid var(--line)",
              padding: "12px 12px",
              background: "color-mix(in oklab, var(--bg) 70%, transparent)",
              color: "var(--text)",
              outline: "none",
              fontSize: 16,
            }}
          >
            {ourTeamOptions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <Field label="Opponent" value={opponent} onChange={setOpponent} placeholder="Lightning" />
        <Field label="Date (YYYY-MM-DD)" value={date} onChange={setDate} placeholder="2026-04-25" />

        <div>
          <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 8, fontWeight: 600 }}>Home / Away</div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              padding: 4,
              borderRadius: 14,
              border: "1px solid var(--line)",
              background: "color-mix(in oklab, var(--bg) 70%, transparent)",
              gap: 4,
            }}
          >
            <SegmentedButton active={homeAway === "home"} onClick={() => setHomeAway("home")} label="Home" />
            <SegmentedButton active={homeAway === "away"} onClick={() => setHomeAway("away")} label="Away" />
          </div>
        </div>
      </section>

      <button
        type="button"
        onClick={start}
        disabled={busy}
        style={{
          marginTop: 16,
          width: "100%",
          border: "none",
          borderRadius: 16,
          padding: "16px 16px",
          background: "linear-gradient(180deg, color-mix(in oklab, var(--green) 92%, white), var(--green))",
          color: "#04140a",
          fontWeight: 800,
          fontSize: 16,
          letterSpacing: 0.2,
          boxShadow: "0 18px 40px rgba(29, 185, 84, 0.22)",
        }}
      >
        {busy ? "Starting…" : "Start Game"}
      </button>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <label style={{ display: "grid", gap: 8 }}>
      <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600 }}>{label}</div>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        type={type}
        style={{
          width: "100%",
          borderRadius: 14,
          border: "1px solid var(--line)",
          padding: "12px 12px",
          background: "color-mix(in oklab, var(--bg) 70%, transparent)",
          color: "var(--text)",
          outline: "none",
          fontSize: 16,
        }}
      />
    </label>
  );
}

function SegmentedButton({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        border: "none",
        borderRadius: 12,
        padding: "10px 10px",
        fontWeight: 800,
        letterSpacing: 0.2,
        background: active ? "color-mix(in oklab, var(--green) 22%, transparent)" : "transparent",
        color: active ? "var(--text)" : "var(--muted)",
      }}
    >
      {label}
    </button>
  );
}
