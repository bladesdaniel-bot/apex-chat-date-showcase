DROP POLICY IF EXISTS "Anyone reads spot counts" ON public.founding_spots;
REVOKE SELECT ON public.founding_spots FROM anon;
GRANT SELECT ON public.founding_spots TO authenticated;
CREATE POLICY "Signed-in members read spot counts" ON public.founding_spots
  FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL AND id = 1);