CREATE OR REPLACE FUNCTION public.assign_subject_group()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  subject_section text;
  normalized_name text;
BEGIN
  SELECT c.section INTO subject_section
  FROM public.classes AS c
  WHERE c.id = NEW.class_id;

  normalized_name := lower(regexp_replace(trim(coalesce(NEW.name, '')), '\s+', ' ', 'g'));

  IF subject_section = 'anglophone' THEN
    IF normalized_name IN ('maths', 'mathematics', 'mathématics', 'english', 'french') THEN
      NEW.subject_group := 'scientific';
    ELSIF normalized_name IN ('sport', 'conduct', 'manual labour', 'manual labor', 'physical education') THEN
      NEW.subject_group := 'general';
    ELSE
      NEW.subject_group := 'literary';
    END IF;
  ELSE
    IF normalized_name IN ('mathématiques', 'mathematiques', 'maths', 'svt', 'sciences', 'pct', 'sciences physiques', 'physique chimie', 'physique-chimie') THEN
      NEW.subject_group := 'scientific';
    ELSIF normalized_name IN ('eps', 'conduite', 'tm', 'informatique', 'sport', 'travail manuel', 'education physique et sportive', 'éducation physique et sportive') THEN
      NEW.subject_group := 'general';
    ELSE
      NEW.subject_group := 'literary';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER subjects_assign_group
BEFORE INSERT OR UPDATE OF name, class_id ON public.subjects
FOR EACH ROW
EXECUTE FUNCTION public.assign_subject_group();

CREATE OR REPLACE FUNCTION public.reclassify_class_subjects()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  UPDATE public.subjects
  SET name = name
  WHERE class_id = NEW.id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER classes_reclassify_subjects
AFTER UPDATE OF section ON public.classes
FOR EACH ROW
WHEN (OLD.section IS DISTINCT FROM NEW.section)
EXECUTE FUNCTION public.reclassify_class_subjects();

UPDATE public.subjects SET name = name;