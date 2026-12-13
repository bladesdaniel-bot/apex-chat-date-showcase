CREATE OR REPLACE FUNCTION public.can_post_in_room(_user_id uuid, _room_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_verified_member(_user_id)
    AND public.is_in_room(_user_id, _room_id)
    AND NOT public.has_room_ban(_user_id, _room_id, 'mute')
    AND EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = _room_id)
$$;
CREATE OR REPLACE FUNCTION public.room_open_to(_user_id uuid, _room_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = _room_id)
$$;