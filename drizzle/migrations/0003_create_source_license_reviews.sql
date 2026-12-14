CREATE TABLE public.source_license_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  source_id text NOT NULL,
  source_name text NOT NULL,
  source_url text NOT NULL,
  ai_verdict text NOT NULL CHECK (ai_verdict IN ('free','conditions','blocked')),
  ai_summary text NOT NULL,
  requirements jsonb NOT NULL DEFAULT '[]'::jsonb,
  risks jsonb NOT NULL DEFAULT '[]'::jsonb,
  gdpr_relevant boolean NOT NULL DEFAULT false,
  model text NOT NULL,
  manual_status text NOT NULL DEFAULT 'pending' CHECK (manual_status IN ('pending','approved','rejected')),
  manual_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX source_license_reviews_user_created_idx ON public.source_license_reviews (user_id, created_at DESC);
ALTER TABLE public.source_license_reviews ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.source_license_reviews TO authenticated;
GRANT ALL ON public.source_license_reviews TO service_role;
CREATE POLICY "read own or admin" ON public.source_license_reviews FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "insert own" ON public.source_license_reviews FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "update own" ON public.source_license_reviews FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "delete own" ON public.source_license_reviews FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE TRIGGER source_license_reviews_updated_at BEFORE UPDATE ON public.source_license_reviews FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();