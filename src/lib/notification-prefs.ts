export type NotificationPrefs = {
  our_goal: boolean;
  goal_conceded: boolean;
  save: boolean;
  catch: boolean;
  distribution: boolean;
  shot_combo: boolean;
  halftime_end: boolean;
};

export const defaultNotificationPrefs: NotificationPrefs = {
  our_goal: true,
  goal_conceded: true,
  save: false,
  catch: false,
  distribution: false,
  shot_combo: false,
  halftime_end: true,
};

const STORAGE_KEY = "gg-notification-prefs";

export function loadLocalNotificationPrefs(): NotificationPrefs {
  if (typeof window === "undefined") return defaultNotificationPrefs;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultNotificationPrefs;
    const parsed = JSON.parse(raw) as Partial<NotificationPrefs>;
    return { ...defaultNotificationPrefs, ...parsed };
  } catch {
    return defaultNotificationPrefs;
  }
}

export function saveLocalNotificationPrefs(prefs: NotificationPrefs) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
}

export function shouldNotifyServer(prefs: NotificationPrefs, kind: keyof NotificationPrefs): boolean {
  return Boolean(prefs[kind]);
}
