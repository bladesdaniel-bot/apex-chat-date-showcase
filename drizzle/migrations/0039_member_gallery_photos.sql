CREATE TABLE public.member_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX member_photos_member_idx ON public.member_photos(member_id, created_at);
GRANT SELECT, INSERT, DELETE ON public.member_photos TO authenticated;
GRANT ALL ON public.member_photos TO service_role;
ALTER TABLE public.member_photos ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.limit_member_photos() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF (SELECT count(*) FROM public.member_photos WHERE member_id = NEW.member_id) >= 15 THEN
    RAISE EXCEPTION 'Gallery is full (15 photos max).';
  END IF;
  IF split_part(NEW.path, '/', 1) <> NEW.member_id::text THEN RAISE EXCEPTION 'Bad photo path'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER member_photos_limit BEFORE INSERT ON public.member_photos FOR EACH ROW EXECUTE FUNCTION public.limit_member_photos();

CREATE POLICY "Own gallery insert" ON public.member_photos FOR INSERT TO authenticated WITH CHECK (member_id = auth.uid());
CREATE POLICY "Own gallery delete" ON public.member_photos FOR DELETE TO authenticated USING (member_id = auth.uid());
CREATE POLICY "View galleries" ON public.member_photos FOR SELECT TO authenticated USING (
  member_id = auth.uid() OR public.is_staff(auth.uid())
  OR (public.is_verified_member(auth.uid()) AND NOT public.is_blocked_between(auth.uid(), member_id))
);