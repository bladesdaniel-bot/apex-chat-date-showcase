ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS notes text, ADD COLUMN IF NOT EXISTS desired_outcome text;
ALTER TABLE public.reports ADD CONSTRAINT reports_notes_len CHECK (notes IS NULL OR char_length(notes) <= 1000);
ALTER TABLE public.reports ADD CONSTRAINT reports_outcome_len CHECK (desired_outcome IS NULL OR char_length(desired_outcome) <= 100);
GRANT INSERT (notes, desired_outcome) ON public.reports TO authenticated;