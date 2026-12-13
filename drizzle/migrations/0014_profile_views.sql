CREATE TABLE public.profile_views (
  viewer_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  viewed_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  day date NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  viewed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (viewer_id, viewed_id, day)
);
CREATE INDEX profile_views_viewed_idx ON public.profile_views (viewed_id, viewed_at DESC);
GRANT ALL ON public.profile_views TO service_role;
ALTER TABLE public.profile_views ENABLE ROW LEVEL SECURITY;