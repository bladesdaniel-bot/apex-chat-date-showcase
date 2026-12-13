CREATE TABLE public.favorites (
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  favorite_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (member_id, favorite_id),
  CHECK (member_id <> favorite_id)
);
GRANT SELECT, INSERT, DELETE ON public.favorites TO authenticated;
GRANT ALL ON public.favorites TO service_role;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own favorites read" ON public.favorites FOR SELECT TO authenticated USING (member_id = auth.uid());
CREATE POLICY "Own favorites add" ON public.favorites FOR INSERT TO authenticated WITH CHECK (member_id = auth.uid() AND NOT public.is_blocked_between(member_id, favorite_id));
CREATE POLICY "Own favorites remove" ON public.favorites FOR DELETE TO authenticated USING (member_id = auth.uid());