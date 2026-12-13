CREATE TABLE public.maintenance_settings (
 id boolean PRIMARY KEY DEFAULT true CHECK (id),
 enabled boolean NOT NULL DEFAULT false,
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.maintenance_settings TO anon, authenticated;
GRANT UPDATE (enabled, updated_at) ON public.maintenance_settings TO authenticated;
GRANT ALL ON public.maintenance_settings TO service_role;
ALTER TABLE public.maintenance_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads maintenance status" ON public.maintenance_settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Owner changes maintenance status" ON public.maintenance_settings FOR UPDATE TO authenticated USING (public.has_staff_role(auth.uid(), 'owner'::public.staff_role)) WITH CHECK (public.has_staff_role(auth.uid(), 'owner'::public.staff_role));
INSERT INTO public.maintenance_settings (id, enabled) VALUES (true, false);