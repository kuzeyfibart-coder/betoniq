-- =====================================================================
-- BetonIQ - Migration: a sample saved by mistake can be removed.
-- Soft delete only (deleted_at / deleted_by), so the number stays on
-- record and nothing is lost for audits. Refused once any crushing
-- session exists for the sample: tested results are never hidden.
-- security invoker: RLS (samples.write) decides who may do it.
-- =====================================================================

create or replace function public.delete_sample(p_sample_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_rows integer;
begin
  if exists (select 1 from public.test_sessions ts where ts.sample_id = p_sample_id) then
    raise exception 'Kırım sonucu girilmiş numune silinemez.' using errcode = '23514';
  end if;

  update public.samples
     set deleted_at = now(), deleted_by = auth.uid()
   where id = p_sample_id and deleted_at is null;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    raise exception 'Numune bulunamadı veya silme yetkiniz yok.' using errcode = '42501';
  end if;

  update public.sample_specimens
     set deleted_at = now(), deleted_by = auth.uid()
   where sample_id = p_sample_id and deleted_at is null;
end;
$$;

revoke execute on function public.delete_sample(uuid) from public, anon;
grant execute on function public.delete_sample(uuid) to authenticated;
