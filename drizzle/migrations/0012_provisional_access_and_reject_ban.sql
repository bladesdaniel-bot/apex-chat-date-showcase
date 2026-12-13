CREATE OR REPLACE FUNCTION public.is_verified_member(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.members m WHERE m.id = _user_id AND m.status = 'active'
    AND (m.verified OR EXISTS (SELECT 1 FROM public.verifications v WHERE v.member_id = m.id AND v.status = 'pending')))
$$;

DROP POLICY IF EXISTS "Verified members browse active members" ON public.members;
CREATE POLICY "Verified members browse active members" ON public.members FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_staff(auth.uid())
    OR (public.is_verified_member(auth.uid()) AND public.is_verified_member(id) AND NOT hidden_from_browse));

CREATE OR REPLACE FUNCTION public.apply_verification_result()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p record;
BEGIN
  IF NEW.status = 'approved' AND OLD.status IS DISTINCT FROM 'approved' THEN
    UPDATE public.member_private SET birth_date = coalesce(NEW.birth_date, birth_date), updated_at = now()
      WHERE member_id = NEW.member_id;
    UPDATE public.members m SET verified = true,
      age_group = public.age_group_for((SELECT birth_date FROM public.member_private WHERE member_id = NEW.member_id))
      WHERE m.id = NEW.member_id;
  ELSIF NEW.status = 'rejected' AND OLD.status IS DISTINCT FROM 'rejected' AND NEW.type = 'sign_up' THEN
    SELECT email, phone INTO p FROM public.member_private WHERE member_id = NEW.member_id;
    UPDATE public.members SET status = 'banned', hidden_from_browse = true WHERE id = NEW.member_id;
    INSERT INTO public.banned_identities (banned_member_id, email, phone, id_number_hash)
      VALUES (NEW.member_id, p.email, p.phone, NEW.id_number_hash);
    INSERT INTO public.audit_log (actor_id, action, target_table, target_id, target_member_id, details)
      VALUES (auth.uid(), 'verification_rejected_ban', 'verifications', NEW.id::text, NEW.member_id, '{}'::jsonb);
  END IF;
  RETURN NULL;
END $$;
REVOKE EXECUTE ON FUNCTION public.apply_verification_result() FROM PUBLIC, anon, authenticated;