CREATE TABLE public.sheet_scores (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 title text NOT NULL,
 score jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sheet_scores TO authenticated;
GRANT ALL ON public.sheet_scores TO service_role;
ALTER TABLE public.sheet_scores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read their imported scores" ON public.sheet_scores FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users import their scores" ON public.sheet_scores FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update their scores" ON public.sheet_scores FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete their scores" ON public.sheet_scores FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE INDEX sheet_scores_user_id_idx ON public.sheet_scores(user_id);