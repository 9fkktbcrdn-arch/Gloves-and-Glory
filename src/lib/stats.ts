import type { Database } from "@/lib/database.types";

type GameRow = Database["public"]["Tables"]["games"]["Row"];

export function cleanSheet(game: Pick<GameRow, "goals_conceded_count">): boolean {
  return game.goals_conceded_count === 0;
}

export function savePercentage(game: Pick<GameRow, "saves_count" | "shots_on_goal_count">): number | null {
  if (game.shots_on_goal_count === 0) return null;
  return (game.saves_count / game.shots_on_goal_count) * 100;
}

export function shotAccuracyAgainst(game: Pick<GameRow, "shots_count" | "shots_on_goal_count">): number | null {
  if (game.shots_count === 0) return null;
  return (game.shots_on_goal_count / game.shots_count) * 100;
}

export function resultWL(
  game: Pick<GameRow, "our_score" | "their_score">,
): "W" | "L" | "D" {
  if (game.our_score > game.their_score) return "W";
  if (game.our_score < game.their_score) return "L";
  return "D";
}
