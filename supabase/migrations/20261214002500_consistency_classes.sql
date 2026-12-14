-- Consistency classes beyond S1-S5 (TS EN 206+A2:2021 Çizelge 3-6):
-- S1-S5 slump, F1-F6 flow, SF1-SF3 slump-flow, C0-C3 degree of compactability.
-- Existing S1-S5 values stay valid. Applies to samples, recipes and deliveries.
-- Rollback: drop the *_consistency_class_chk constraints and re-add the old
-- check  consistency_class ~ '^S[1-5]$'  (only possible while no other class is stored).

do $$
declare
  t text;
  c record;
begin
  foreach t in array array['samples', 'recipes', 'deliveries'] loop
    -- drop every existing check on consistency_class (their names were generated)
    for c in
      select con.conname
        from pg_constraint con
        join pg_class cl on cl.oid = con.conrelid
        join pg_namespace ns on ns.oid = cl.relnamespace
       where ns.nspname = 'public' and cl.relname = t and con.contype = 'c'
         and pg_get_constraintdef(con.oid) ilike '%consistency_class%'
    loop
      execute format('alter table public.%I drop constraint %I', t, c.conname);
    end loop;
    execute format(
      'alter table public.%I add constraint %I check (consistency_class is null or consistency_class ~ %L)',
      t, t || '_consistency_class_chk', '^(S[1-5]|F[1-6]|SF[1-3]|C[0-3])$');
  end loop;
end $$;

comment on column public.samples.consistency_class is 'Specified consistency class: S1-S5, F1-F6, SF1-SF3 or C0-C3 (TS EN 206 Çizelge 3-6).';
