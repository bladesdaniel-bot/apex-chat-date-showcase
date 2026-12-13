ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS environment text NOT NULL DEFAULT 'sandbox',
  ADD COLUMN IF NOT EXISTS price_id text,
  ADD COLUMN IF NOT EXISTS current_period_end timestamptz,
  ADD COLUMN IF NOT EXISTS cancel_at_period_end boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS card_brand text,
  ADD COLUMN IF NOT EXISTS card_last4 text,
  ADD COLUMN IF NOT EXISTS holds_founding_spot boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS reminder_sent_for timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_stripe_sub_idx ON public.subscriptions(stripe_subscription_id) WHERE stripe_subscription_id IS NOT NULL;

-- one free trial per verified person (by member and by hashed ID number)
CREATE TABLE public.trial_claims (
  member_id uuid PRIMARY KEY REFERENCES public.members(id) ON DELETE CASCADE,
  id_number_hash text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.trial_claims TO service_role;
ALTER TABLE public.trial_claims ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.payment_disputes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  stripe_dispute_id text NOT NULL UNIQUE,
  stripe_charge_id text,
  amount_cents integer,
  reason text,
  status text NOT NULL DEFAULT 'open',
  environment text NOT NULL DEFAULT 'sandbox',
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz
);
GRANT SELECT ON public.payment_disputes TO authenticated;
GRANT ALL ON public.payment_disputes TO service_role;
ALTER TABLE public.payment_disputes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads disputes" ON public.payment_disputes FOR SELECT TO authenticated
  USING (public.has_staff_role(auth.uid(),'owner'));

-- atomic founding spot counters (server only)
CREATE OR REPLACE FUNCTION public.claim_free_founding_spot() RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE ok boolean;
BEGIN
  UPDATE founding_spots SET free_used = free_used + 1, updated_at = now()
   WHERE id = 1 AND free_used < free_total RETURNING true INTO ok;
  RETURN coalesce(ok, false);
END $$;
CREATE OR REPLACE FUNCTION public.hold_paid_founding_spot() RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE ok boolean;
BEGIN
  UPDATE founding_spots SET paid_used_or_held = paid_used_or_held + 1, updated_at = now()
   WHERE id = 1 AND free_used >= free_total AND paid_used_or_held < paid_total RETURNING true INTO ok;
  RETURN coalesce(ok, false);
END $$;
CREATE OR REPLACE FUNCTION public.release_paid_founding_spot() RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE founding_spots SET paid_used_or_held = greatest(paid_used_or_held - 1, 0), updated_at = now() WHERE id = 1;
$$;
REVOKE ALL ON FUNCTION public.claim_free_founding_spot() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.hold_paid_founding_spot() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_paid_founding_spot() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_free_founding_spot() TO service_role;
GRANT EXECUTE ON FUNCTION public.hold_paid_founding_spot() TO service_role;
GRANT EXECUTE ON FUNCTION public.release_paid_founding_spot() TO service_role;