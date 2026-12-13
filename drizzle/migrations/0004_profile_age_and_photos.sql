
-- Age group is computed from the verified birth date only
REVOKE INSERT, UPDATE ON public.members FROM authenticated;
GRANT INSERT (id, username, photo_path, bio, show_city_or_state, here_for, hidden_from_browse) ON public.members TO authenticated;
GRANT UPDATE (username, photo_path, bio, show_city_or_state, here_for, hidden_from_browse, last_active) ON public.members TO authenticated;

ALTER TABLE public.members ADD CONSTRAINT members_bio_200 CHECK (bio IS NULL OR char_length(bio) <= 200) NOT VALID;
ALTER TABLE public.members ADD CONSTRAINT members_username_chars CHECK (username ~ '^[A-Za-z0-9_]{3,24}$') NOT VALID;

CREATE OR REPLACE FUNCTION public.age_group_for(_birth date)
RETURNS public.age_group LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT CASE
    WHEN _birth IS NULL THEN NULL
    WHEN date_part('year', age(current_date, _birth)) < 18 THEN NULL
    WHEN date_part('year', age(current_date, _birth)) <= 24 THEN '18-24'::public.age_group
    WHEN date_part('year', age(current_date, _birth)) <= 34 THEN '25-34'::public.age_group
    WHEN date_part('year', age(current_date, _birth)) <= 44 THEN '35-44'::public.age_group
    WHEN date_part('year', age(current_date, _birth)) <= 54 THEN '45-54'::public.age_group
    WHEN date_part('year', age(current_date, _birth)) <= 64 THEN '55-64'::public.age_group
    ELSE '65+'::public.age_group END
$$;

-- Owner records the birth date from the ID when reviewing
ALTER TABLE public.verifications ADD COLUMN birth_date date;
GRANT UPDATE (birth_date) ON public.verifications TO authenticated;

CREATE OR REPLACE FUNCTION public.apply_verification_result()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'approved' AND OLD.status IS DISTINCT FROM 'approved' THEN
    UPDATE public.member_private SET birth_date = coalesce(NEW.birth_date, birth_date), updated_at = now()
      WHERE member_id = NEW.member_id;
    UPDATE public.members m SET verified = true,
      age_group = public.age_group_for((SELECT birth_date FROM public.member_private WHERE member_id = NEW.member_id))
      WHERE m.id = NEW.member_id;
  END IF;
  RETURN NULL;
END $$;

-- Approval needs a birth date showing 18+
CREATE OR REPLACE FUNCTION public.require_adult_on_approve()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.status = 'approved' AND OLD.status IS DISTINCT FROM 'approved' THEN
    IF NEW.birth_date IS NULL THEN RAISE EXCEPTION 'Enter the birth date from the ID before approving'; END IF;
    IF date_part('year', age(current_date, NEW.birth_date)) < 18 THEN RAISE EXCEPTION 'This person is under 18'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER verifications_require_adult BEFORE UPDATE ON public.verifications
  FOR EACH ROW EXECUTE FUNCTION public.require_adult_on_approve();

-- Daily birthday refresh
CREATE OR REPLACE FUNCTION public.refresh_age_groups()
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.members m SET age_group = public.age_group_for(p.birth_date)
  FROM public.member_private p
  WHERE p.member_id = m.id AND p.birth_date IS NOT NULL
    AND m.age_group IS DISTINCT FROM public.age_group_for(p.birth_date);
$$;
REVOKE EXECUTE ON FUNCTION public.refresh_age_groups() FROM PUBLIC, anon, authenticated;

-- Profile photos: own folder writes; verified members, owner and staff can view
CREATE POLICY "Members upload own photo" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'member-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Members replace own photo" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'member-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Members delete own photo" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'member-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Verified members view photos" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'member-photos' AND ((storage.foldername(name))[1] = auth.uid()::text
    OR public.is_verified_member(auth.uid()) OR public.is_staff(auth.uid())));
