"use client";

import type { ReactElement } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Database } from "@/lib/database.types";
import { defaultSeasonLabel } from "@/lib/season";
import { cleanSheet, resultWL, savePercentage } from "@/lib/stats";
import { jsonFetch } from "@/lib/json-fetch";

type GameRow = Database["public"]["Tables"]["games"]["Row"];
type Filter = "all" | "home" | "away";

export default function TrendsPage() {
  const defaultSeason = useMemo(() => defaultSeasonLabel(), []);
  const [season, setSeason] = useState(defaultSeason);
  const [seasonList, setSeasonList] = useState<string[]>([]);
  const [games, setGames] = useState<GameRow[] | null>(null);
  const [filter, setFilter] = useState<Filter>("all");

  const seasonOptions = useMemo(() => {
    const s = new Set<string>([defaultSeason, ...seasonList]);
    return Array.from(s).sort((a, b) => b.localeCompare(a));
  }, [defaultSeason, seasonList]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { seasons } = await jsonFetch<{ seasons: string[] }>("/api/seasons");
        if (!cancelled) setSeasonList(seasons);
      } catch {
        if (!cancelled) setSeasonList([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (seasonOptions.length && !seasonOptions.includes(season)) {
      setSeason(seasonOptions[0]);
    }
  }, [seasonOptions, season]);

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

  const filtered = useMemo(() => {
    const g = games ?? [];
    return g.filter((x) => {
      if (filter === "home") return x.home_away === "home";
      if (filter === "away") return x.home_away === "away";
      return true;
    });
  }, [games, filter]);

  const chartData = useMemo(() => {
    return filtered
      .slice()
      .sort((a, b) => a.game_date.localeCompare(b.game_date))
      .map((g) => ({
        date: g.game_date,
        savePct: savePercentage(g) ?? null,
        goalsConceded: g.goals_conceded_count,
        clean: cleanSheet(g) ? 1 : 0,
        distribution: g.distribution_count,
        saves: g.saves_count,
        shots: g.shots_count,
        sog: g.shots_on_goal_count,
      }));
  }, [filtered]);

  const runningCleanSheets = useMemo(() => {
    let n = 0;
    return chartData.map((row) => {
      n += row.clean;
      return { ...row, cleanRunning: n };
    });
  }, [chartData]);

  const averages = useMemo(() => {
    const n = filtered.length;
    const denom = n || 1;
    const sps = filtered.map((g) => savePercentage(g)).filter((x): x is number => x != null);
    const avgSp = sps.length ? sps.reduce((a, b) => a + b, 0) / sps.length : null;
    const avgGc = filtered.reduce((a, g) => a + g.goals_conceded_count, 0) / denom;
    const totalCs = filtered.reduce((a, g) => a + (cleanSheet(g) ? 1 : 0), 0);
    const avgDist = filtered.reduce((a, g) => a + g.distribution_count, 0) / denom;
    const avgShots = filtered.reduce((a, g) => a + g.shots_count, 0) / denom;
    const avgSog = filtered.reduce((a, g) => a + g.shots_on_goal_count, 0) / denom;

    const seasonGames = games ?? [];
    const homeGames = seasonGames.filter((g) => g.home_away === "home");
    const awayGames = seasonGames.filter((g) => g.home_away === "away");
    const record = (arr: GameRow[]) => {
      let w = 0,
        l = 0,
        d = 0;
      for (const g of arr) {
        const r = resultWL(g);
        if (r === "W") w++;
        if (r === "L") l++;
        if (r === "D") d++;
      }
      return { w, l, d };
    };

    return {
      games: n,
      avgSp,
      avgGc,
      totalCs,
      avgDist,
      avgShots,
      avgSog,
      home: record(homeGames),
      away: record(awayGames),
    };
  }, [filtered, games]);

  return (
    <div style={{ padding: 16, maxWidth: 900, margin: "0 auto", paddingBottom: 28 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
        <div style={{ fontFamily: "var(--font-head)", fontSize: 30, fontWeight: 900 }}>Trends</div>
        <select
          value={season}
          onChange={(e) => setSeason(e.target.value)}
          style={{
            borderRadius: 14,
            border: "1px solid var(--line)",
            background: "var(--bg-elevated)",
            color: "var(--text)",
            padding: "10px 10px",
            fontWeight: 800,
          }}
        >
          {seasonOptions.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginTop: 12 }}>
        {(["all", "home", "away"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            style={{
              borderRadius: 14,
              border: "1px solid " + (filter === k ? "color-mix(in oklab, var(--green) 55%, var(--line))" : "var(--line)"),
              padding: "10px 10px",
              fontWeight: 900,
              background: filter === k ? "var(--green-soft)" : "transparent",
              color: "var(--text)",
            }}
          >
            {k === "all" ? "All" : k === "home" ? "Home" : "Away"}
          </button>
        ))}
      </div>

      {games == null ? (
        <div style={{ marginTop: 14, display: "grid", gap: 10 }}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} style={{ height: 220, borderRadius: 18, background: "var(--line)", opacity: 0.55 }} />
          ))}
        </div>
      ) : (
        <div style={{ marginTop: 14, display: "grid", gap: 14 }}>
          <ChartCard title="Save % (game)">
            <LineChart data={chartData} margin={{ left: 6, right: 6, top: 10, bottom: 0 }}>
              <CartesianGrid stroke="color-mix(in oklab, var(--line) 70%, transparent)" />
              <XAxis dataKey="date" tick={{ fill: "var(--muted)", fontSize: 11 }} />
              <YAxis domain={[0, 100]} tick={{ fill: "var(--muted)", fontSize: 11 }} />
              <Tooltip
                contentStyle={{ background: "var(--bg-elevated)", border: "1px solid var(--line)", borderRadius: 12 }}
                labelStyle={{ color: "var(--muted)", fontWeight: 800 }}
              />
              <Line type="monotone" dataKey="savePct" stroke="var(--green)" strokeWidth={2} dot={{ r: 3 }} name="Save %" />
            </LineChart>
          </ChartCard>

          <ChartCard title="Goals conceded / game">
            <LineChart data={chartData} margin={{ left: 6, right: 6, top: 10, bottom: 0 }}>
              <CartesianGrid stroke="color-mix(in oklab, var(--line) 70%, transparent)" />
              <XAxis dataKey="date" tick={{ fill: "var(--muted)", fontSize: 11 }} />
              <YAxis tick={{ fill: "var(--muted)", fontSize: 11 }} />
              <Tooltip contentStyle={{ background: "var(--bg-elevated)", border: "1px solid var(--line)", borderRadius: 12 }} />
              <Line type="monotone" dataKey="goalsConceded" stroke="var(--danger)" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ChartCard>

          <ChartCard title="Clean sheets (running)">
            <LineChart data={runningCleanSheets} margin={{ left: 6, right: 6, top: 10, bottom: 0 }}>
              <CartesianGrid stroke="color-mix(in oklab, var(--line) 70%, transparent)" />
              <XAxis dataKey="date" tick={{ fill: "var(--muted)", fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fill: "var(--muted)", fontSize: 11 }} />
              <Tooltip contentStyle={{ background: "var(--bg-elevated)", border: "1px solid var(--line)", borderRadius: 12 }} />
              <Line type="monotone" dataKey="cleanRunning" stroke="var(--amber)" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ChartCard>

          <ChartCard title="Distribution / game">
            <LineChart data={chartData} margin={{ left: 6, right: 6, top: 10, bottom: 0 }}>
              <CartesianGrid stroke="color-mix(in oklab, var(--line) 70%, transparent)" />
              <XAxis dataKey="date" tick={{ fill: "var(--muted)", fontSize: 11 }} />
              <YAxis tick={{ fill: "var(--muted)", fontSize: 11 }} />
              <Tooltip contentStyle={{ background: "var(--bg-elevated)", border: "1px solid var(--line)", borderRadius: 12 }} />
              <Line type="monotone" dataKey="distribution" stroke="var(--orange)" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ChartCard>

          <ChartCard title="Saves / game">
            <LineChart data={chartData} margin={{ left: 6, right: 6, top: 10, bottom: 0 }}>
              <CartesianGrid stroke="color-mix(in oklab, var(--line) 70%, transparent)" />
              <XAxis dataKey="date" tick={{ fill: "var(--muted)", fontSize: 11 }} />
              <YAxis tick={{ fill: "var(--muted)", fontSize: 11 }} />
              <Tooltip contentStyle={{ background: "var(--bg-elevated)", border: "1px solid var(--line)", borderRadius: 12 }} />
              <Line type="monotone" dataKey="saves" stroke="var(--green)" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ChartCard>

          <ChartCard title="Shots vs shots on goal">
            <LineChart data={chartData} margin={{ left: 6, right: 6, top: 10, bottom: 0 }}>
              <CartesianGrid stroke="color-mix(in oklab, var(--line) 70%, transparent)" />
              <XAxis dataKey="date" tick={{ fill: "var(--muted)", fontSize: 11 }} />
              <YAxis tick={{ fill: "var(--muted)", fontSize: 11 }} />
              <Tooltip contentStyle={{ background: "var(--bg-elevated)", border: "1px solid var(--line)", borderRadius: 12 }} />
              <Line type="monotone" dataKey="shots" stroke="var(--slate)" strokeWidth={2} dot={{ r: 3 }} name="Shots" />
              <Line type="monotone" dataKey="sog" stroke="var(--amber)" strokeWidth={2} dot={{ r: 3 }} name="SOG" />
            </LineChart>
          </ChartCard>
        </div>
      )}

      <section style={{ marginTop: 16, display: "grid", gap: 10 }}>
        <div style={{ fontWeight: 900, fontSize: 16 }}>Season averages ({filter})</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
          <AvgCard label="Games" v={String(averages.games)} />
          <AvgCard label="Avg save %" v={averages.avgSp == null ? "N/A" : `${averages.avgSp.toFixed(0)}%`} />
          <AvgCard label="Avg GC / game" v={averages.games ? averages.avgGc.toFixed(2) : "—"} />
          <AvgCard label="Clean sheets" v={String(averages.totalCs)} />
          <AvgCard label="Avg distribution" v={averages.games ? averages.avgDist.toFixed(1) : "—"} />
          <AvgCard label="Avg shots" v={averages.games ? averages.avgShots.toFixed(1) : "—"} />
          <AvgCard label="Avg SOG" v={averages.games ? averages.avgSog.toFixed(1) : "—"} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <AvgCard label="Home record" v={`${averages.home.w}-${averages.home.l}-${averages.home.d}`} />
          <AvgCard label="Away record" v={`${averages.away.w}-${averages.away.l}-${averages.away.d}`} />
        </div>
      </section>
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: ReactElement }) {
  return (
    <div style={{ borderRadius: 18, border: "1px solid var(--line)", background: "var(--bg-elevated)", padding: 10 }}>
      <div style={{ fontWeight: 900, marginBottom: 6 }}>{title}</div>
      <div style={{ width: "100%", height: 220 }}>
        <ResponsiveContainer>{children}</ResponsiveContainer>
      </div>
    </div>
  );
}

function AvgCard({ label, v }: { label: string; v: string }) {
  return (
    <div style={{ borderRadius: 16, border: "1px solid var(--line)", padding: 12, background: "color-mix(in oklab, var(--bg) 70%, transparent)" }}>
      <div style={{ color: "var(--muted)", fontSize: 12, fontWeight: 900 }}>{label}</div>
      <div style={{ fontFamily: "var(--font-head)", fontSize: 26, fontWeight: 900, marginTop: 6 }}>{v}</div>
    </div>
  );
}
