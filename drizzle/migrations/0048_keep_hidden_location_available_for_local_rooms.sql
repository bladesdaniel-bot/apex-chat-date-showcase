CREATE OR REPLACE FUNCTION public.has_verified_location(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT EXISTS (SELECT 1 FROM public.members m LEFT JOIN public.member_private p ON p.member_id=m.id WHERE m.id=_user_id AND m.location_verified_at IS NOT NULL AND coalesce(p.location_city,m.city) IS NOT NULL AND coalesce(p.location_state,m.state) IS NOT NULL)
$$;
CREATE OR REPLACE FUNCTION public.ensure_city_rooms() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c text; s text;
BEGIN
 SELECT coalesce(location_city,NEW.city), coalesce(location_state,NEW.state) INTO c,s FROM public.member_private WHERE member_id=NEW.id;
 c := coalesce(c,NEW.city); s := coalesce(s,NEW.state);
 IF NEW.verified AND c IS NOT NULL AND s IS NOT NULL AND NEW.location_verified_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.rooms WHERE type='city_age' AND lower(city)=lower(c) AND state=s) THEN
 INSERT INTO public.rooms (type,name,city,state,age_group) SELECT 'city_age', c || ', ' || s || ' · ' || g, c,s,g::public.age_group FROM unnest(ARRAY['18-24','25-34','35-44','45-54','55-64','65+']) g ON CONFLICT DO NOTHING;
 END IF;
 RETURN NULL;
END;
$$;