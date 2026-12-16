-- Slate: switch off the direct route to save_doc (security review S2, Web 3.253.8, Dec 15, 2026)
--
-- What it does: save_doc is the database function that checks the owner's passcode and saves his settings.
-- Until 3.253.8 the phone called it directly with the public key, so anyone could call it and guess at the
-- passcode with no limit. Since 3.253.8 only Slate's server calls it (after its own limit of 20 wrong tries),
-- so the public key no longer needs the right. This takes that right away. No data is changed or deleted.
--
-- Run it once: Supabase > SQL Editor > paste > Run. It should say "Success. No rows returned".
-- Run it only after Web 3.253.8 or later is on your phone (Settings > Help and about shows the version).

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = 'save_doc' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;
notify pgrst, 'reload schema';

-- To undo (puts the direct route back):
-- do $$ declare f record; begin
--   for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--            where n.nspname = 'public' and p.proname = 'save_doc' loop
--     execute format('grant execute on function %s to anon, authenticated', f.sig);
--   end loop; end $$;
-- notify pgrst, 'reload schema';
