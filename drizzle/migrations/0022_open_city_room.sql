CREATE OR REPLACE FUNCTION public.open_city_room(_city text, _state text, _age public.age_group)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE rid uuid; c text := btrim(_city); s text := upper(btrim(_state));
BEGIN
  IF NOT public.is_verified_member(auth.uid()) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF c = '' OR length(c) > 60 OR s !~ '^[A-Z]{2}$' OR _age NOT IN ('18-24','25-34','35-44','45-54','55-64','65+') THEN
    RAISE EXCEPTION 'Bad room';
  END IF;
  INSERT INTO public.rooms (type, name, city, state, age_group)
  SELECT 'city_age', c || ', ' || s || ' · ' || g, c, s, g::public.age_group
  FROM unnest(ARRAY['18-24','25-34','35-44','45-54','55-64','65+']) g
  ON CONFLICT DO NOTHING;
  SELECT id INTO rid FROM public.rooms WHERE type='city_age' AND lower(city)=lower(c) AND state=s AND age_group=_age LIMIT 1;
  RETURN rid;
END $$;
REVOKE ALL ON FUNCTION public.open_city_room(text, text, public.age_group) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.open_city_room(text, text, public.age_group) TO authenticated;