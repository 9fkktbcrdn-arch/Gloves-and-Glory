ALTER TABLE public.games
ADD COLUMN IF NOT EXISTS home_team text NOT NULL DEFAULT 'Team';
