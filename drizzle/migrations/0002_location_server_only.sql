
-- Profile location can only be set by the server from GPS
REVOKE INSERT, UPDATE ON public.members FROM authenticated;
GRANT INSERT (id, username, photo_path, bio, show_city_or_state, age_group, here_for, hidden_from_browse) ON public.members TO authenticated;
GRANT UPDATE (username, photo_path, bio, show_city_or_state, age_group, here_for, hidden_from_browse, last_active) ON public.members TO authenticated;

ALTER TABLE public.members ADD COLUMN location_verified_at timestamptz;

CREATE OR REPLACE FUNCTION public.has_verified_location(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.members WHERE id = _user_id AND location_verified_at IS NOT NULL AND city IS NOT NULL AND state IS NOT NULL)
$$;
CREATE OR REPLACE FUNCTION public.room_open_to(_user_id uuid, _room_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = _room_id
    AND (r.type = 'interest' OR public.has_verified_location(_user_id)))
$$;
REVOKE EXECUTE ON FUNCTION public.has_verified_location(uuid), public.room_open_to(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_verified_location(uuid), public.room_open_to(uuid, uuid) TO authenticated;

-- Without a verified location, members can only join and post in interest rooms (incl. Main Lounge)
DROP POLICY "Verified members join rooms" ON public.room_members;
CREATE POLICY "Verified members join rooms" ON public.room_members FOR INSERT TO authenticated
  WITH CHECK (member_id = auth.uid() AND public.is_verified_member(auth.uid()) AND public.room_open_to(auth.uid(), room_id));

DROP POLICY "Room members post as themselves" ON public.messages;
CREATE POLICY "Room members post as themselves" ON public.messages FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.uid() AND public.is_verified_member(auth.uid())
    AND public.is_in_room(auth.uid(), room_id) AND public.room_open_to(auth.uid(), room_id));
