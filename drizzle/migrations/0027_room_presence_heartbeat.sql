ALTER TABLE public.room_members ADD COLUMN IF NOT EXISTS last_seen timestamptz NOT NULL DEFAULT now();
CREATE OR REPLACE FUNCTION public.active_rooms()
RETURNS TABLE(room_id uuid, type public.room_type, name text, city text, state text, age_group public.age_group, active integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT r.id, r.type, r.name, r.city, r.state, r.age_group, count(*)::int
  FROM public.room_members rm
  JOIN public.rooms r ON r.id = rm.room_id
  JOIN public.members m ON m.id = rm.member_id
  WHERE m.status = 'active' AND rm.last_seen > now() - interval '15 seconds'
  GROUP BY r.id
  ORDER BY count(*) DESC
  LIMIT 500
$$;
REVOKE ALL ON FUNCTION public.active_rooms() FROM public;
GRANT EXECUTE ON FUNCTION public.active_rooms() TO anon, authenticated;