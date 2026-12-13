CREATE TABLE public.verification_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  id_required boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.verification_settings (id) VALUES (true);
ALTER TABLE public.verification_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads verification settings" ON public.verification_settings FOR SELECT USING (true);
CREATE POLICY "Owner changes verification settings" ON public.verification_settings FOR UPDATE TO authenticated
  USING (public.has_staff_role(auth.uid(), 'owner')) WITH CHECK (public.has_staff_role(auth.uid(), 'owner'));
GRANT SELECT ON public.verification_settings TO anon, authenticated;
GRANT UPDATE (id_required, updated_at) ON public.verification_settings TO authenticated;

CREATE OR REPLACE FUNCTION public.is_verified_member(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.members m WHERE m.id = _user_id AND m.status = 'active'
    AND (m.verified
      OR EXISTS (SELECT 1 FROM public.verifications v WHERE v.member_id = m.id AND v.status = 'pending')
      OR (m.photo_path IS NOT NULL AND NOT (SELECT s.id_required FROM public.verification_settings s WHERE s.id))))
$$;