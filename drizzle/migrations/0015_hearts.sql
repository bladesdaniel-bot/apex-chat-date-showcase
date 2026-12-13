CREATE TABLE public.hearts (
  from_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  to_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  note text CHECK (char_length(note) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (from_id, to_id),
  CHECK (from_id <> to_id)
);
CREATE INDEX hearts_to_idx ON public.hearts(to_id, created_at DESC);
GRANT SELECT ON public.hearts TO authenticated;
GRANT DELETE ON public.hearts TO authenticated;
GRANT ALL ON public.hearts TO service_role;
ALTER TABLE public.hearts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "See hearts you sent or got" ON public.hearts FOR SELECT TO authenticated
  USING ((auth.uid() = from_id OR auth.uid() = to_id) AND NOT public.is_blocked_between(from_id, to_id));
CREATE POLICY "Take back your heart" ON public.hearts FOR DELETE TO authenticated
  USING (auth.uid() = from_id);