CREATE OR REPLACE FUNCTION public.grant_free_founding(_member uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM subscriptions WHERE member_id = _member AND status IN ('active','trialing','past_due')) THEN
    RETURN false;
  END IF;
  IF NOT public.claim_free_founding_spot() THEN RETURN false; END IF;
  INSERT INTO subscriptions (member_id, plan, price_id, price_cents, status, stripe_subscription_id, cancel_at_period_end, holds_founding_spot, updated_at)
  VALUES (_member, 'founding_free', 'founding_free', 0, 'active', NULL, false, true, now())
  ON CONFLICT (member_id) DO UPDATE SET plan='founding_free', price_id='founding_free', price_cents=0, status='active',
    stripe_subscription_id=NULL, cancel_at_period_end=false, holds_founding_spot=true, updated_at=now();
  UPDATE members SET founding_badge = true WHERE id = _member;
  INSERT INTO audit_log (actor_id, action, target_member_id, details)
  VALUES (auth.uid(), 'founding_free_auto', _member, '{}'::jsonb);
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.grant_free_founding(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.grant_free_founding(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.on_member_verified_grant_founding()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.verified AND NOT coalesce(OLD.verified, false) THEN
    PERFORM public.grant_free_founding(NEW.id);
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.on_member_verified_grant_founding() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER members_grant_founding_on_verify
AFTER UPDATE OF verified ON public.members
FOR EACH ROW EXECUTE FUNCTION public.on_member_verified_grant_founding();