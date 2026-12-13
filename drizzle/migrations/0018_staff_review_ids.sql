DROP POLICY IF EXISTS "Owner reviews verifications" ON public.verifications;
DROP POLICY IF EXISTS "Owner updates verifications" ON public.verifications;
CREATE POLICY "Staff reviews verifications" ON public.verifications FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff updates verifications" ON public.verifications FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
DROP POLICY IF EXISTS "Owner reads verification files" ON storage.objects;
CREATE POLICY "Staff reads verification files" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'verification-docs' AND public.is_staff(auth.uid()));