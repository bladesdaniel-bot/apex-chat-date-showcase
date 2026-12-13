CREATE TABLE public.member_signin_network (
 member_id uuid PRIMARY KEY REFERENCES public.members(id) ON DELETE CASCADE,
 ip_address inet NOT NULL,
 city text,
 region text,
 country text,
 recorded_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.member_signin_network TO authenticated;
GRANT ALL ON public.member_signin_network TO service_role;
ALTER TABLE public.member_signin_network ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read signin network" ON public.member_signin_network FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
COMMENT ON TABLE public.member_signin_network IS 'First observed authenticated connection after next-sign-in capture enabled; not original signup data. Server-written, staff-readable only.';