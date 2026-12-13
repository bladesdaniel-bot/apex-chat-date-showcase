CREATE TABLE public.member_signup_network (
 member_id uuid PRIMARY KEY REFERENCES public.members(id) ON DELETE CASCADE,
 ip_address inet,
 city text,
 region text,
 country text,
 recorded_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.member_signup_network TO authenticated;
GRANT ALL ON public.member_signup_network TO service_role;
ALTER TABLE public.member_signup_network ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read signup network" ON public.member_signup_network FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
COMMENT ON TABLE public.member_signup_network IS 'Original signup connection only; never backfilled from later logins. Staff-only approximate IP location, not GPS.';