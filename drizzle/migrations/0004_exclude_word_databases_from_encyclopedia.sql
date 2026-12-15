ALTER TABLE public.word_databases
  ADD COLUMN IF NOT EXISTS encyclopedia_excluded boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS encyclopedia_exclusion_reason text;

COMMENT ON COLUMN public.word_databases.encyclopedia_excluded IS 'true: Liste bleibt im Konto, wird aber nicht in Resonanz-Datenbanken, Exporten oder Entwicklerpaketen gefuehrt';

UPDATE public.word_databases
SET encyclopedia_excluded = true,
    encyclopedia_exclusion_reason = 'Personen-/klientenbezogene Liste (DSGVO Art. 9) – keine Weitergabe'
WHERE id IN (
  '0f9b2295-30e8-4a23-a411-0e35c5f56081','099ba68e-cfca-4bf7-9c1b-3be4c085b9cb','fa355bc3-d9ca-4720-805e-eb8d4c4eb15c',
  '18f3058b-9dd4-4a29-95a6-a31e6e9a49de','1e8efc82-1c6a-414d-8a64-daf492633e36','b3ae7ed9-8545-4064-922e-8f013cec1b6a',
  'bc29b279-d813-4687-abdc-935d119e83ec','ccd29e08-f1eb-44c1-9f0d-dd037b275f8b','f4dfca6a-9020-4c3b-a768-eb5e1559beca',
  'd4e20a09-bc21-4283-bf2f-77d1e0d8e8a7','d3113414-b1d0-4461-b282-26c10d393042','09ba56a8-e24f-4812-89c5-b4259fa30a67',
  'e30c0f4b-79c0-4e02-bfdb-5bb1a715c5c7','476cb06b-0b68-42e1-8e81-d3419c19dbc9','9dd4e15d-9e18-4bdc-8cd7-dec1fc6804e2',
  '629f0370-03ff-45f1-88ed-1bda120782e4','27f3ae3b-801c-4508-aebc-802d4b1d5213'
);

UPDATE public.word_databases
SET encyclopedia_excluded = true,
    encyclopedia_exclusion_reason = 'Marken-/Heilmittelwerberecht bzw. ungeklaerte Herkunft – keine Weitergabe'
WHERE id IN ('cc3b57af-8852-48cf-9c3e-67040d854ef9','efa4901a-4238-4906-beea-7dc347c1064d');

CREATE OR REPLACE FUNCTION public.get_word_database_inventory()
RETURNS TABLE (id uuid, name text, created_at timestamptz, entry_count integer)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    wd.id,
    wd.name,
    wd.created_at,
    COALESCE(cardinality(wd.entries), 0)::integer AS entry_count
  FROM public.word_databases AS wd
  WHERE wd.user_id = (SELECT auth.uid())
    AND NOT wd.encyclopedia_excluded
  ORDER BY wd.name ASC;
$$;

REVOKE ALL ON FUNCTION public.get_word_database_inventory() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_word_database_inventory() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_word_database_inventory() TO authenticated;