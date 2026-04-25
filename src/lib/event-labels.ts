import type { EventType } from "@/lib/database.types";

const labels: Record<EventType, string> = {
  save: "Save",
  goal_conceded: "Goal Conceded",
  catch: "Catch",
  distribution: "Distribution",
  shot: "Shot",
  shot_on_goal: "Shot on Goal",
  notable_play: "Notable Play",
  our_goal: "Our Goal",
};

export function eventLabel(type: EventType): string {
  return labels[type] ?? type;
}
