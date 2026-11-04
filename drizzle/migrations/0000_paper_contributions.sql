CREATE TABLE public.paper_requirements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL,
 class_id uuid NOT NULL UNIQUE REFERENCES public.classes(id) ON DELETE CASCADE,
 required_reams integer NOT NULL CHECK (required_reams > 0),
 unit_price numeric NOT NULL CHECK (unit_price > 0),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.paper_requirements TO authenticated;
GRANT ALL ON public.paper_requirements TO service_role;
ALTER TABLE public.paper_requirements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner manages paper requirements" ON public.paper_requirements FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid() AND EXISTS (SELECT 1 FROM public.classes c WHERE c.id = class_id AND c.owner_id = auth.uid()));
CREATE TABLE public.paper_contributions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL,
 class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
 student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK (kind IN ('reams', 'cash')),
 reams integer NOT NULL DEFAULT 0 CHECK (reams >= 0),
 amount numeric NOT NULL DEFAULT 0 CHECK (amount >= 0),
 unit_price numeric NOT NULL CHECK (unit_price > 0),
 received_on date NOT NULL DEFAULT CURRENT_DATE,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK ((kind = 'reams' AND reams > 0 AND amount = 0) OR (kind = 'cash' AND amount > 0 AND reams = 0))
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.paper_contributions TO authenticated;
GRANT ALL ON public.paper_contributions TO service_role;
ALTER TABLE public.paper_contributions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner manages paper contributions" ON public.paper_contributions FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid() AND EXISTS (SELECT 1 FROM public.classes c WHERE c.id = class_id AND c.owner_id = auth.uid()) AND EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.class_id = paper_contributions.class_id AND s.owner_id = auth.uid()));
CREATE INDEX paper_contributions_class_student_idx ON public.paper_contributions(class_id, student_id);
COMMENT ON COLUMN public.paper_contributions.unit_price IS 'Cash-to-ream equivalence price at receipt; later price changes do not revalue existing contributions.';