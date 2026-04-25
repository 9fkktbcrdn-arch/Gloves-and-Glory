export const DEFAULT_OUR_TEAM_OPTIONS = ["Team", "Gloves & Glory", "Tigers", "Dragons", "Sharks", "Eagles"];

const STORAGE_KEY = "gg.ourTeamOptions.v1";

export function loadOurTeamOptions(): string[] {
  if (typeof window === "undefined") return DEFAULT_OUR_TEAM_OPTIONS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_OUR_TEAM_OPTIONS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_OUR_TEAM_OPTIONS;
    const cleaned = parsed
      .map((x) => (typeof x === "string" ? x.trim() : ""))
      .filter((x) => x.length > 0);
    return cleaned.length ? cleaned : DEFAULT_OUR_TEAM_OPTIONS;
  } catch {
    return DEFAULT_OUR_TEAM_OPTIONS;
  }
}

export function saveOurTeamOptions(options: string[]) {
  if (typeof window === "undefined") return;
  const cleaned = options.map((x) => x.trim()).filter((x) => x.length > 0);
  const unique = Array.from(new Set(cleaned));
  if (!unique.length) return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(unique));
}

