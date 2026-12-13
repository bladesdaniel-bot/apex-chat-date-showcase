
ALTER TABLE public.rooms ADD COLUMN IF NOT EXISTS description text;
CREATE UNIQUE INDEX IF NOT EXISTS rooms_city_age_unique ON public.rooms (lower(city), state, age_group) WHERE type = 'city_age';
CREATE UNIQUE INDEX IF NOT EXISTS rooms_interest_name_unique ON public.rooms (name) WHERE type = 'interest';

INSERT INTO public.rooms (type, name, description) VALUES
 ('interest','Main Lounge','The big open room for every adult 18 and up. Start here.'),
 ('interest','Boaters & Water People','Liveaboards, weekend sailors and lake regulars.'),
 ('interest','90s Throwback','Old-school chat energy. Music, movies, nostalgia.'),
 ('interest','Night Owls','Up late after a shift? Somebody else is too.'),
 ('interest','New Here','Friendly hosts help you learn the ropes.')
ON CONFLICT DO NOTHING;

-- Mutes and kicks
CREATE TABLE public.room_bans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('mute','kick')),
  until timestamptz NOT NULL,
  by_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.room_bans TO authenticated;
GRANT ALL ON public.room_bans TO service_role;
ALTER TABLE public.room_bans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage room bans" ON public.room_bans FOR ALL TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()) AND by_id = auth.uid());
CREATE POLICY "Members see own room bans" ON public.room_bans FOR SELECT TO authenticated
  USING (member_id = auth.uid());
CREATE TRIGGER audit_room_bans AFTER INSERT OR DELETE ON public.room_bans
  FOR EACH ROW EXECUTE FUNCTION public.audit_staff_change();

CREATE OR REPLACE FUNCTION public.has_room_ban(_user_id uuid, _room_id uuid, _kind text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.room_bans WHERE member_id=_user_id AND room_id=_room_id
    AND until > now() AND (kind=_kind OR (_kind='mute' AND kind='kick')))
$$;

-- Posting: interest rooms for any verified member; city rooms only in your own city + age group
CREATE OR REPLACE FUNCTION public.can_post_in_room(_user_id uuid, _room_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_verified_member(_user_id)
    AND public.is_in_room(_user_id, _room_id)
    AND NOT public.has_room_ban(_user_id, _room_id, 'mute')
    AND EXISTS (SELECT 1 FROM public.rooms r JOIN public.members m ON m.id=_user_id
      WHERE r.id=_room_id AND (r.type='interest' OR (
        public.has_verified_location(_user_id) AND lower(r.city)=lower(m.city)
        AND r.state=m.state AND r.age_group=m.age_group)))
$$;

-- Messages are only written by the scam-shield server function
DROP POLICY IF EXISTS "Room members post as themselves" ON public.messages;
REVOKE INSERT ON public.messages FROM authenticated;

-- Kicked members cannot rejoin until the kick ends
DROP POLICY IF EXISTS "Verified members join rooms" ON public.room_members;
CREATE POLICY "Verified members join rooms" ON public.room_members FOR INSERT TO authenticated
  WITH CHECK (member_id = auth.uid() AND public.is_verified_member(auth.uid())
    AND public.room_open_to(auth.uid(), room_id) AND NOT public.has_room_ban(auth.uid(), room_id, 'kick'));

-- Safe public cards for people in rooms (no private data; respects city/state choice)
CREATE OR REPLACE FUNCTION public.member_cards(_ids uuid[])
RETURNS TABLE (id uuid, username text, photo_path text, verified boolean, here_for here_for, city text, state text, is_staff boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT m.id, m.username, m.photo_path, m.verified, m.here_for,
    CASE WHEN m.show_city_or_state='city' THEN m.city ELSE NULL END, m.state,
    public.is_staff(m.id)
  FROM public.members m
  WHERE m.id = ANY(_ids) AND m.status='active'
    AND (public.is_verified_member(auth.uid()) OR public.is_staff(auth.uid()))
    AND (m.id = auth.uid() OR NOT public.is_blocked_between(auth.uid(), m.id))
$$;
REVOKE EXECUTE ON FUNCTION public.member_cards(uuid[]) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.member_cards(uuid[]) TO authenticated;

-- Auto-create the six age-group rooms for a city the first time a verified member lives there
CREATE OR REPLACE FUNCTION public.ensure_city_rooms()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.verified AND NEW.city IS NOT NULL AND NEW.state IS NOT NULL AND NEW.location_verified_at IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.rooms WHERE type='city_age' AND lower(city)=lower(NEW.city) AND state=NEW.state) THEN
    INSERT INTO public.rooms (type, name, city, state, age_group)
    SELECT 'city_age', NEW.city || ', ' || NEW.state || ' · ' || g, NEW.city, NEW.state, g::public.age_group
    FROM unnest(ARRAY['18-24','25-34','35-44','45-54','55-64','65+']) g
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER members_ensure_city_rooms AFTER INSERT OR UPDATE OF city, state, verified, location_verified_at ON public.members
  FOR EACH ROW EXECUTE FUNCTION public.ensure_city_rooms();

-- Backfill for members already verified with a location
INSERT INTO public.rooms (type, name, city, state, age_group)
SELECT DISTINCT 'city_age'::room_type, m.city || ', ' || m.state || ' · ' || g, m.city, m.state, g::public.age_group
FROM public.members m CROSS JOIN unnest(ARRAY['18-24','25-34','35-44','45-54','55-64','65+']) g
WHERE m.verified AND m.city IS NOT NULL AND m.state IS NOT NULL AND m.location_verified_at IS NOT NULL
ON CONFLICT DO NOTHING;

ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.room_members;
