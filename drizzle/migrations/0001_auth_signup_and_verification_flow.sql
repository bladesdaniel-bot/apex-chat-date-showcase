
-- Create member + private rows on signup
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  base text;
  candidate text;
BEGIN
  base := lower(regexp_replace(coalesce(NEW.raw_user_meta_data->>'username', ''), '[^a-zA-Z0-9_]', '', 'g'));
  IF char_length(base) < 3 THEN base := 'member' || substr(replace(NEW.id::text,'-',''),1,6); END IF;
  base := substr(base, 1, 19);
  candidate := base;
  WHILE EXISTS (SELECT 1 FROM public.members WHERE lower(username) = candidate) LOOP
    candidate := base || floor(random()*9000 + 1000)::int::text;
  END LOOP;
  INSERT INTO public.members(id, username) VALUES (NEW.id, candidate);
  INSERT INTO public.member_private(member_id, email, phone) VALUES (NEW.id, NEW.email, NEW.phone);
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- Keep private email/phone in sync when confirmed in auth
CREATE OR REPLACE FUNCTION public.sync_auth_contact()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.member_private SET email = NEW.email, phone = NEW.phone, updated_at = now()
  WHERE member_id = NEW.id;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.sync_auth_contact() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER on_auth_user_contact_changed AFTER UPDATE OF email, phone ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.sync_auth_contact();

-- Reviewer is always the signed-in owner, never sent from the browser
CREATE OR REPLACE FUNCTION public.stamp_verification_review()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    NEW.reviewer_id := auth.uid();
    NEW.reviewed_at := now();
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.stamp_verification_review() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER verifications_stamp_review BEFORE UPDATE ON public.verifications
  FOR EACH ROW EXECUTE FUNCTION public.stamp_verification_review();

-- Approval flips members.verified
CREATE OR REPLACE FUNCTION public.apply_verification_result()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'approved' AND OLD.status IS DISTINCT FROM 'approved' THEN
    UPDATE public.members SET verified = true WHERE id = NEW.member_id;
  END IF;
  RETURN NULL;
END $$;
REVOKE EXECUTE ON FUNCTION public.apply_verification_result() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER verifications_apply_result AFTER UPDATE ON public.verifications
  FOR EACH ROW EXECUTE FUNCTION public.apply_verification_result();

-- Owner needs to see the usernames of people waiting for review (pending members are not browseable)
-- already covered: staff can read all members.

-- Storage: members upload into their own folder only, cannot read back; only the owner can read
CREATE POLICY "Members upload own verification files" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'verification-docs' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Owner reads verification files" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'verification-docs' AND public.has_staff_role(auth.uid(), 'owner'));
