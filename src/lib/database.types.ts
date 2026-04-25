export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type Relationships = [];

export type GameHalf = "1st" | "2nd";
export type GameHomeAway = "home" | "away";
export type GameStatus = "setup" | "live" | "paused" | "ended" | "saved";

export type EventType =
  | "save"
  | "goal_conceded"
  | "catch"
  | "distribution"
  | "shot"
  | "shot_on_goal"
  | "notable_play"
  | "our_goal";

export interface Database {
  public: {
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
    Tables: {
      games: {
        Relationships: Relationships;
        Row: {
          id: string;
          created_at: string;
          updated_at: string;
          game_date: string;
          home_team: string;
          opponent: string;
          location: string;
          home_away: GameHomeAway;
          season: string;
          notes: string | null;
          status: GameStatus;
          timer_running: boolean;
          timer_segment_started_at: string | null;
          timer_accumulated_seconds: number;
          current_half: GameHalf;
          our_score: number;
          their_score: number;
          saves_count: number;
          goals_conceded_count: number;
          catches_count: number;
          distribution_count: number;
          shots_count: number;
          shots_on_goal_count: number;
          total_match_time_seconds: number | null;
          revision: number;
        };
        Insert: {
          id?: string;
          created_at?: string;
          updated_at?: string;
          game_date: string;
          home_team?: string;
          opponent?: string;
          location?: string;
          home_away?: GameHomeAway;
          season?: string;
          notes?: string | null;
          status?: GameStatus;
          timer_running?: boolean;
          timer_segment_started_at?: string | null;
          timer_accumulated_seconds?: number;
          current_half?: GameHalf;
          our_score?: number;
          their_score?: number;
          saves_count?: number;
          goals_conceded_count?: number;
          catches_count?: number;
          distribution_count?: number;
          shots_count?: number;
          shots_on_goal_count?: number;
          total_match_time_seconds?: number | null;
          revision?: number;
        };
        Update: {
          id?: string;
          created_at?: string;
          updated_at?: string;
          game_date?: string;
          home_team?: string;
          opponent?: string;
          location?: string;
          home_away?: GameHomeAway;
          season?: string;
          notes?: string | null;
          status?: GameStatus;
          timer_running?: boolean;
          timer_segment_started_at?: string | null;
          timer_accumulated_seconds?: number;
          current_half?: GameHalf;
          our_score?: number;
          their_score?: number;
          saves_count?: number;
          goals_conceded_count?: number;
          catches_count?: number;
          distribution_count?: number;
          shots_count?: number;
          shots_on_goal_count?: number;
          total_match_time_seconds?: number | null;
          revision?: number;
        };
      };
      events: {
        Relationships: Relationships;
        Row: {
          id: string;
          game_id: string;
          created_at: string;
          type: EventType;
          game_clock_seconds: number;
          half: GameHalf;
          wall_timestamp: string;
          video_url: string | null;
          linked_group_id: string | null;
          revision: number;
        };
        Insert: {
          id?: string;
          game_id: string;
          created_at?: string;
          type: EventType;
          game_clock_seconds: number;
          half: GameHalf;
          wall_timestamp?: string;
          video_url?: string | null;
          linked_group_id?: string | null;
          revision?: number;
        };
        Update: {
          id?: string;
          game_id?: string;
          created_at?: string;
          type?: EventType;
          game_clock_seconds?: number;
          half?: GameHalf;
          wall_timestamp?: string;
          video_url?: string | null;
          linked_group_id?: string | null;
          revision?: number;
        };
      };
      push_subscriptions: {
        Relationships: Relationships;
        Row: {
          id: string;
          created_at: string;
          game_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          user_agent: string | null;
          notification_prefs: Json;
        };
        Insert: {
          id?: string;
          created_at?: string;
          game_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          user_agent?: string | null;
          notification_prefs?: Json;
        };
        Update: {
          id?: string;
          created_at?: string;
          game_id?: string;
          endpoint?: string;
          p256dh?: string;
          auth?: string;
          user_agent?: string | null;
          notification_prefs?: Json;
        };
      };
    };
  };
}

export type GameRow = Database["public"]["Tables"]["games"]["Row"];
export type EventRow = Database["public"]["Tables"]["events"]["Row"];
export type GameUpdate = Database["public"]["Tables"]["games"]["Update"];
export type EventInsert = Database["public"]["Tables"]["events"]["Insert"];
