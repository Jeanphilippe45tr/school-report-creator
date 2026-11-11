ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS school_logo text;
ALTER TABLE public.classes ADD COLUMN IF NOT EXISTS section text NOT NULL DEFAULT 'francophone';
ALTER TABLE public.classes ADD CONSTRAINT classes_section_allowed CHECK (section IN ('francophone', 'anglophone'));