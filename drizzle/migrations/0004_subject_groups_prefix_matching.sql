CREATE OR REPLACE FUNCTION public.subject_name_matches(normalized_name text, keywords text[])
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM unnest(keywords) AS k
    WHERE normalized_name = k OR normalized_name LIKE k || ' %'
  );
$$;

CREATE OR REPLACE FUNCTION public.assign_subject_group()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  subject_section text;
  n text;
BEGIN
  SELECT c.section INTO subject_section FROM public.classes AS c WHERE c.id = NEW.class_id;

  n := translate(lower(coalesce(NEW.name, '')), 'àáâäãéèêëíìîïóòôöõúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn');
  n := trim(regexp_replace(n, '[^a-z0-9]+', ' ', 'g'));

  IF subject_section = 'anglophone' THEN
    IF public.subject_name_matches(n, ARRAY['maths', 'math', 'mathematics', 'english', 'french']) THEN
      NEW.subject_group := 'scientific';
    ELSIF public.subject_name_matches(n, ARRAY['sport', 'sports', 'conduct', 'manual labour', 'manual labor', 'manual work', 'physical education']) THEN
      NEW.subject_group := 'general';
    ELSE
      NEW.subject_group := 'literary';
    END IF;
  ELSE
    IF public.subject_name_matches(n, ARRAY['mathematiques', 'mathematique', 'maths', 'math', 'svt', 'sciences', 'science', 'pct']) THEN
      NEW.subject_group := 'scientific';
    ELSIF public.subject_name_matches(n, ARRAY['eps', 'conduite', 'tm', 'informatique', 'sport', 'travail manuel', 'education physique']) THEN
      NEW.subject_group := 'general';
    ELSE
      NEW.subject_group := 'literary';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

UPDATE public.subjects SET name = name;