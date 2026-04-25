import type { EventType } from "@/lib/database.types";

export type GameCountPatch = {
  saves_count?: number;
  goals_conceded_count?: number;
  catches_count?: number;
  distribution_count?: number;
  shots_count?: number;
  shots_on_goal_count?: number;
  our_score?: number;
  their_score?: number;
};

export function applyEventDelta(type: EventType): GameCountPatch {
  switch (type) {
    case "save":
      return { saves_count: 1 };
    case "goal_conceded":
      return { goals_conceded_count: 1 };
    case "catch":
      return { catches_count: 1 };
    case "distribution":
      return { distribution_count: 1 };
    case "shot":
      return { shots_count: 1 };
    case "shot_on_goal":
      return { shots_on_goal_count: 1 };
    case "notable_play":
      return {};
    case "our_goal":
      return { our_score: 1 };
    default:
      return {};
  }
}

export function reverseEventDelta(type: EventType): GameCountPatch {
  const d = applyEventDelta(type);
  const out: GameCountPatch = {};
  for (const k of Object.keys(d) as (keyof GameCountPatch)[]) {
    const v = d[k];
    if (v) (out as Record<string, number>)[k] = -v;
  }
  return out;
}
