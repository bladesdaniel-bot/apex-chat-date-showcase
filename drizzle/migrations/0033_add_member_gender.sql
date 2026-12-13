ALTER TABLE public.members ADD COLUMN IF NOT EXISTS gender text CHECK (gender IN ('man','woman','nonbinary'));
GRANT INSERT (gender), UPDATE (gender) ON public.members TO authenticated;
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  base text; candidate text; bd date; g text;
BEGIN
  base := lower(regexp_replace(coalesce(NEW.raw_user_meta_data->>'username', ''), '[^a-zA-Z0-9_]', '', 'g'));
  IF char_length(base) < 3 THEN base := 'member' || substr(replace(NEW.id::text,'-',''),1,6); END IF;
  base := substr(base, 1, 19);
  candidate := base;
  WHILE EXISTS (SELECT 1 FROM public.members WHERE lower(username) = candidate) LOOP
    candidate := base || floor(random()*9000 + 1000)::int::text;
  END LOOP;
  BEGIN
    bd := (NEW.raw_user_meta_data->>'birth_date')::date;
  EXCEPTION WHEN others THEN bd := NULL;
  END;
  IF bd IS NOT NULL AND (bd > (current_date - interval '18 years')::date OR bd < (current_date - interval '120 years')::date) THEN
    RAISE EXCEPTION 'You must be 18 or older to join.';
  END IF;
  g := NEW.raw_user_meta_data->>'gender';
  IF g NOT IN ('man','woman','nonbinary') THEN g := NULL; END IF;
  INSERT INTO public.members(id, username, age_group, gender) VALUES (NEW.id, candidate, CASE WHEN bd IS NULL THEN NULL ELSE public.age_group_for(bd) END, g);
  INSERT INTO public.member_private(member_id, email, phone, birth_date) VALUES (NEW.id, NEW.email, NEW.phone, bd);
  RETURN NEW;
END $function$;