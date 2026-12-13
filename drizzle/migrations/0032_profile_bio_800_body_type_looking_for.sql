ALTER TABLE public.members DROP CONSTRAINT IF EXISTS members_bio_200;
ALTER TABLE public.members DROP CONSTRAINT IF EXISTS members_bio_check;
ALTER TABLE public.members ADD CONSTRAINT members_bio_800 CHECK (bio IS NULL OR char_length(bio) <= 800);
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS body_type text CHECK (body_type IS NULL OR body_type IN ('slim','athletic','average','curvy','a_few_extra','large'));
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS looking_for text CHECK (looking_for IS NULL OR char_length(looking_for) <= 300);
GRANT UPDATE (body_type, looking_for) ON public.members TO authenticated;
GRANT INSERT (body_type, looking_for) ON public.members TO authenticated;