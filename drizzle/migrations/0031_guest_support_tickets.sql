CREATE TABLE public.guest_support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  username text,
  topic text NOT NULL,
  message text NOT NULL,
  status public.ticket_status NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.guest_support_tickets TO authenticated;
GRANT ALL ON public.guest_support_tickets TO service_role;
ALTER TABLE public.guest_support_tickets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read guest tickets" ON public.guest_support_tickets FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff update guest tickets" ON public.guest_support_tickets FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE INDEX guest_support_tickets_email_idx ON public.guest_support_tickets (email, created_at);