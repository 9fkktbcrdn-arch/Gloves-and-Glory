"use client";

import { useMemo, useState } from "react";
import { DEFAULT_OUR_TEAM_OPTIONS, loadOurTeamOptions, saveOurTeamOptions } from "@/lib/team-options";

export default function SettingsPage() {
  const initial = useMemo(() => loadOurTeamOptions().join("\n"), []);
  const [text, setText] = useState(initial);
  const [msg, setMsg] = useState<string | null>(null);

  function save() {
    const lines = text
      .split("\n")
      .map((x) => x.trim())
      .filter((x) => x.length > 0);
    if (!lines.length) {
      setMsg("Add at least one team name.");
      return;
    }
    saveOurTeamOptions(lines);
    setMsg("Saved. Live setup dropdown is updated.");
    window.setTimeout(() => setMsg(null), 1800);
  }

  function resetDefaults() {
    setText(DEFAULT_OUR_TEAM_OPTIONS.join("\n"));
    saveOurTeamOptions(DEFAULT_OUR_TEAM_OPTIONS);
    setMsg("Reset to default teams.");
    window.setTimeout(() => setMsg(null), 1800);
  }

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: "0 auto" }}>
      <header style={{ marginBottom: 14 }}>
        <div style={{ fontFamily: "var(--font-head)", fontSize: 30, fontWeight: 900 }}>Settings</div>
        <div style={{ color: "var(--muted)", marginTop: 6, fontSize: 14 }}>
          Edit the “Our Team” dropdown options (one team name per line).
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
        <label style={{ display: "grid", gap: 8 }}>
          <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 700 }}>Our Team options</div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={8}
            placeholder={"Team\nGloves & Glory\nTigers"}
            style={{
              width: "100%",
              borderRadius: 14,
              border: "1px solid var(--line)",
              padding: "12px 12px",
              background: "color-mix(in oklab, var(--bg) 70%, transparent)",
              color: "var(--text)",
              outline: "none",
              fontSize: 16,
              resize: "vertical",
            }}
          />
        </label>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <button
            type="button"
            onClick={save}
            style={{
              border: "none",
              borderRadius: 14,
              padding: "12px 12px",
              background: "linear-gradient(180deg, color-mix(in oklab, var(--green) 90%, white), var(--green))",
              color: "#04140a",
              fontWeight: 900,
              fontSize: 14,
            }}
          >
            Save
          </button>
          <button
            type="button"
            onClick={resetDefaults}
            style={{
              borderRadius: 14,
              border: "1px solid var(--line)",
              padding: "12px 12px",
              background: "transparent",
              color: "var(--muted)",
              fontWeight: 800,
              fontSize: 14,
            }}
          >
            Reset Defaults
          </button>
        </div>
      </section>

      {msg ? (
        <div style={{ marginTop: 10, color: "var(--green)", fontWeight: 800, fontSize: 13 }}>{msg}</div>
      ) : null}
    </div>
  );
}

