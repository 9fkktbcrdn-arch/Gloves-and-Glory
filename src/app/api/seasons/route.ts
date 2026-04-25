import { NextResponse } from "next/server";
import { getSql } from "@/lib/db";

export async function GET() {
  const sql = getSql();
  const rows = await sql`SELECT season FROM games`;
  const set = new Set<string>();
  for (const row of rows) {
    const s = (row as { season: string }).season;
    if (s) set.add(s);
  }
  const seasons = Array.from(set).sort((a, b) => b.localeCompare(a));
  return NextResponse.json({ seasons });
}
