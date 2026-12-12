ALTER TABLE public.subjects ADD COLUMN subject_group TEXT;

UPDATE public.subjects AS s
SET subject_group = CASE
  WHEN c.section = 'anglophone' AND lower(trim(s.name)) IN ('maths', 'mathematics', 'english', 'french') THEN 'scientific'
  WHEN c.section = 'anglophone' AND lower(trim(s.name)) IN ('physics', 'biology', 'chemistry', 'computer science', 'literature', 'geography', 'history', 'citizenship', 'commerce', 'economics') THEN 'literary'
  WHEN c.section <> 'anglophone' AND lower(trim(s.name)) IN ('maths', 'mathématiques', 'mathematiques', 'sciences', 'svt', 'sciences de la vie et de la terre', 'pct', 'physique chimie', 'physique-chimie') THEN 'scientific'
  WHEN c.section <> 'anglophone' AND lower(trim(s.name)) IN ('ecm', 'histoire', 'géographie', 'geographie', 'histoire géographie', 'histoire-géographie', 'philosophie', 'littérature', 'litterature', 'langue', 'étude de texte', 'etude de texte', 'dictée', 'dictee', 'expression écrite', 'expression ecrite', 'expression orale') THEN 'literary'
  ELSE 'general'
END
FROM public.classes AS c
WHERE c.id = s.class_id;

ALTER TABLE public.subjects ALTER COLUMN subject_group SET DEFAULT 'general';
ALTER TABLE public.subjects ALTER COLUMN subject_group SET NOT NULL;
ALTER TABLE public.subjects ADD CONSTRAINT subjects_subject_group_check CHECK (subject_group IN ('scientific', 'literary', 'general'));