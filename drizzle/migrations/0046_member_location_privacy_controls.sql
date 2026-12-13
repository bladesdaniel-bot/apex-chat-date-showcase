ALTER TABLE public.members ADD COLUMN location_hidden boolean NOT NULL DEFAULT false;
ALTER TABLE public.member_private ADD COLUMN location_city text, ADD COLUMN location_state text;
UPDATE public.member_private p SET location_city = m.city, location_state = m.state FROM public.members m WHERE m.id = p.member_id;
CREATE TABLE public.location_privacy_settings (id boolean PRIMARY KEY DEFAULT true CHECK (id), location_hiding_enabled boolean NOT NULL DEFAULT true);
GRANT SELECT ON public.location_privacy_settings TO authenticated;
GRANT UPDATE (location_hiding_enabled) ON public.location_privacy_settings TO authenticated;
GRANT ALL ON public.location_privacy_settings TO service_role;
ALTER TABLE public.location_privacy_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated read location feature" ON public.location_privacy_settings FOR SELECT TO authenticated USING (id = true);
CREATE POLICY "Owner changes location feature" ON public.location_privacy_settings FOR UPDATE TO authenticated USING (id = true AND public.has_staff_role(auth.uid(), 'owner')) WITH CHECK (id = true AND public.has_staff_role(auth.uid(), 'owner'));
INSERT INTO public.location_privacy_settings (id, location_hiding_enabled) VALUES (true, true);
CREATE FUNCTION public.protect_hidden_member_location() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE saved_city text; saved_state text;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.location_hidden IS DISTINCT FROM OLD.location_hidden THEN
    IF NOT coalesce((SELECT location_hiding_enabled FROM public.location_privacy_settings WHERE id = true), false) THEN
      RAISE EXCEPTION 'Location privacy changes are currently unavailable';
    END IF;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.location_hidden AND NOT NEW.location_hidden THEN
      SELECT location_city, location_state INTO saved_city, saved_state FROM public.member_private WHERE member_id = NEW.id;
      NEW.city := saved_city; NEW.state := saved_state;
    END IF;
    IF NEW.city IS NOT NULL OR NEW.state IS NOT NULL THEN
      UPDATE public.member_private SET location_city = NEW.city, location_state = NEW.state WHERE member_id = NEW.id;
    END IF;
  END IF;
  IF NEW.location_hidden THEN NEW.city := NULL; NEW.state := NULL; END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.protect_hidden_member_location() FROM public, anon, authenticated;
CREATE TRIGGER protect_hidden_member_location BEFORE INSERT OR UPDATE ON public.members FOR EACH ROW EXECUTE FUNCTION public.protect_hidden_member_location();
COMMENT ON COLUMN public.member_private.location_city IS 'Captured profile city; owner-only private row reads and staff-authorized profile function. Preserved when public location is hidden.';
COMMENT ON COLUMN public.members.location_hidden IS 'Hides public city, state and distance; captured city/state stay available to authorized staff. Disabling changes never resets this choice.';