CREATE OR REPLACE FUNCTION public.get_word_database_inventory()
RETURNS TABLE (
  id uuid,
  name text,
  created_at timestamptz,
  entry_count integer
)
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
  ORDER BY wd.name ASC;
$$;

REVOKE ALL ON FUNCTION public.get_word_database_inventory() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_word_database_inventory() TO authenticated;