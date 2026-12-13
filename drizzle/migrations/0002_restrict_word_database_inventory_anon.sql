REVOKE EXECUTE ON FUNCTION public.get_word_database_inventory() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_word_database_inventory() TO authenticated;