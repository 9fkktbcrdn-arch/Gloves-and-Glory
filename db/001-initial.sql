-- Gloves & Glory — initial schema (Neon / generic Postgres)
-- Run in Neon SQL editor or: psql "$DATABASE_URL" -f db/001-initial.sql

CREATE TYPE public.event_type AS ENUM (
  'save',
  'goal_conceded',
  'catch',
  'distribution',
  'shot',
  'shot_on_goal',
  'notable_play',
  'our_goal'
);

CREATE TYPE public.game_home_away AS ENUM ('home', 'away');

CREATE TYPE public.game_status AS ENUM (
  'setup',
  'live',
  'paused',
  'ended',
  'saved'
);

CREATE TYPE public.game_half AS ENUM ('1st', '2nd');

CREATE TABLE public.games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  game_date date NOT NULL,
  home_team text NOT NULL DEFAULT 'Team',
  opponent text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '',
  home_away public.game_home_away NOT NULL DEFAULT 'home',
  season text NOT NULL DEFAULT 'Fall 2025',

  notes text,

  status public.game_status NOT NULL DEFAULT 'setup',

  timer_running boolean NOT NULL DEFAULT false,
  timer_segment_started_at timestamptz,
  timer_accumulated_seconds integer NOT NULL DEFAULT 0 CHECK (timer_accumulated_seconds >= 0),
  current_half public.game_half NOT NULL DEFAULT '1st',

  our_score integer NOT NULL DEFAULT 0 CHECK (our_score >= 0),
  their_score integer NOT NULL DEFAULT 0 CHECK (their_score >= 0),

  saves_count integer NOT NULL DEFAULT 0 CHECK (saves_count >= 0),
  goals_conceded_count integer NOT NULL DEFAULT 0 CHECK (goals_conceded_count >= 0),
  catches_count integer NOT NULL DEFAULT 0 CHECK (catches_count >= 0),
  distribution_count integer NOT NULL DEFAULT 0 CHECK (distribution_count >= 0),
  shots_count integer NOT NULL DEFAULT 0 CHECK (shots_count >= 0),
  shots_on_goal_count integer NOT NULL DEFAULT 0 CHECK (shots_on_goal_count >= 0),

  total_match_time_seconds integer CHECK (total_match_time_seconds IS NULL OR total_match_time_seconds >= 0),

  revision bigint NOT NULL DEFAULT 0
);

CREATE INDEX games_game_date_idx ON public.games (game_date DESC);
CREATE INDEX games_season_date_idx ON public.games (season, game_date DESC);
CREATE INDEX games_status_idx ON public.games (status);

CREATE TABLE public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id uuid NOT NULL REFERENCES public.games (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),

  type public.event_type NOT NULL,
  game_clock_seconds integer NOT NULL CHECK (game_clock_seconds >= 0),
  half public.game_half NOT NULL,
  wall_timestamp timestamptz NOT NULL DEFAULT now(),

  video_url text,
  linked_group_id uuid,
  revision bigint NOT NULL DEFAULT 0
);

CREATE INDEX events_game_id_created_idx ON public.events (game_id, created_at);
CREATE INDEX events_game_id_revision_idx ON public.events (game_id, revision DESC);

CREATE TABLE public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  game_id uuid NOT NULL REFERENCES public.games (id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_agent text,
  notification_prefs jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX push_subscriptions_game_id_idx ON public.push_subscriptions (game_id);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER games_set_updated_at
BEFORE UPDATE ON public.games
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY games_select_all ON public.games FOR SELECT USING (true);
CREATE POLICY games_insert_all ON public.games FOR INSERT WITH CHECK (true);
CREATE POLICY games_update_all ON public.games FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY games_delete_all ON public.games FOR DELETE USING (true);

CREATE POLICY events_select_all ON public.events FOR SELECT USING (true);
CREATE POLICY events_insert_all ON public.events FOR INSERT WITH CHECK (true);
CREATE POLICY events_update_all ON public.events FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY events_delete_all ON public.events FOR DELETE USING (true);

CREATE POLICY push_subscriptions_select_all ON public.push_subscriptions FOR SELECT USING (true);
CREATE POLICY push_subscriptions_insert_all ON public.push_subscriptions FOR INSERT WITH CHECK (true);
CREATE POLICY push_subscriptions_update_all ON public.push_subscriptions FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY push_subscriptions_delete_all ON public.push_subscriptions FOR DELETE USING (true);
