GRANT SELECT, INSERT, DELETE ON public.morphic_field_calculations TO authenticated;
GRANT ALL ON public.morphic_field_calculations TO service_role;

CREATE INDEX IF NOT EXISTS idx_morphic_field_calculations_patient_created
ON public.morphic_field_calculations (patient_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_morphic_field_calculations_user_created
ON public.morphic_field_calculations (user_id, created_at DESC);