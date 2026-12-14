-- Uygunsuz beton kararından otomatik DÖF (uygunsuzluk) kaydı.
--
-- Karar kuralı yeni değildir: TS 13515 Ek B1 (Çizelge B1.3) hacim değerlendirmesi
-- zaten uygulamada hesaplanıyor ve yetkili kişi (lab.approve) onayladığında
-- conformity_evaluations tablosuna "nonconforming" olarak yazılıyor. Bu migration
-- yalnızca o onay anında, aynı işlem içinde, açık bir uygunsuzluk kaydı açar.
--  * Tek küp sonucuna göre karar verilmez; standart küme/hacim değerlendirmesi ister.
--  * Aynı hacim (group_key) için açık kayıt varsa ikincisi açılmaz.
--  * Sonradan "uygun" karar verilirse kayıt otomatik kapanmaz; kalite sorumlusu kapatır.
--  * Önem derecesi standartta tanımlı değildir; 'major' başlangıç değeridir, kalite
--    sorumlusu değiştirir.

alter table public.nonconformities add column conformity_group_key text
  check (conformity_group_key is null or char_length(conformity_group_key) between 3 and 300);
comment on column public.nonconformities.conformity_group_key is 'Set when the record was opened automatically from a nonconforming TS 13515 Ek B1 volume decision.';

create unique index nonconformities_open_conformity_key
  on public.nonconformities (company_id, conformity_group_key)
  where conformity_group_key is not null and deleted_at is null and status not in ('closed', 'cancelled');

create or replace function private.open_conformity_nc(
  p_company_id     uuid,
  p_group_key      text,
  p_eval_day       date,
  p_concrete_class text,
  p_site_name      text,
  p_customer_name  text,
  p_fck            numeric,
  p_standard_ref   text,
  p_input          jsonb,
  p_results        jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sample uuid;
  v_plant  uuid;
  v_where  text;
  v_desc   text;
  v_n      text := coalesce(p_results ->> 'n', '?');
  v_fcm    text := p_results ->> 'fcm';
  v_mean   jsonb := p_results -> 'meanCriterion';
  v_min    jsonb := p_results -> 'minCriterion';
  v_id     uuid;
begin
  if not private.has_permission(p_company_id, 'lab.approve') then
    raise exception 'Uygunluk kararı verme yetkiniz yok.' using errcode = '42501';
  end if;

  -- One open record per concrete volume.
  select n.id into v_id from public.nonconformities n
   where n.company_id = p_company_id and n.conformity_group_key = p_group_key
     and n.deleted_at is null and n.status not in ('closed', 'cancelled')
   limit 1;
  if v_id is not null then
    return v_id;
  end if;

  -- Link to the sample with the lowest valid set result of the volume.
  select s.id, s.plant_id into v_sample, v_plant
    from jsonb_array_elements(p_input) e
    join public.samples s
      on s.id::text = (e ->> 'sample_id') and s.company_id = p_company_id and s.deleted_at is null
   where e ->> 'fci' is not null
   order by (e ->> 'fci')::numeric asc
   limit 1;

  v_where := coalesce(nullif(p_site_name, ''), nullif(p_customer_name, ''), 'şantiye belirtilmemiş');
  v_desc := format(
    '%s uyarınca %s tarihli %s sınıfı beton hacmi (%s) uygunsuz bulundu. Karakteristik dayanım fck = %s MPa; değerlendirilen küme sayısı n = %s.',
    p_standard_ref, to_char(p_eval_day, 'DD.MM.YYYY'), p_concrete_class, v_where, p_fck, v_n);
  if v_fcm is not null then
    v_desc := v_desc || format(' Küme ortalaması fcm = %s MPa.', v_fcm);
  end if;
  if v_mean is not null and jsonb_typeof(v_mean) = 'object' and (v_mean ->> 'ok') = 'false' then
    v_desc := v_desc || format(' Ortalama ölçütü sağlanmadı (en az %s MPa gerekir).', v_mean ->> 'required');
  end if;
  if v_min is not null and jsonb_typeof(v_min) = 'object' and (v_min ->> 'ok') = 'false' then
    v_desc := v_desc || format(' En düşük küme sonucu %s MPa; en az %s MPa gerekir.', v_min ->> 'lowest', v_min ->> 'required');
  end if;
  v_desc := v_desc || ' Kayıt, onaylanan uygunluk kararından otomatik açıldı. Önem derecesi başlangıç değeridir; kalite sorumlusu belirler.';

  insert into public.nonconformities
    (company_id, plant_id, nc_no, title, description, source_type, sample_id, severity, status,
     detected_at, detected_by, conformity_group_key)
  values
    (p_company_id, v_plant, '',
     left(format('Uygunsuz beton: %s, %s, %s', p_concrete_class, v_where, to_char(p_eval_day, 'DD.MM.YYYY')), 300),
     left(v_desc, 5000), 'test_result', v_sample, 'major', 'open',
     now(), auth.uid(), p_group_key)
  returning id into v_id;
  return v_id;
end;
$$;
revoke execute on function private.open_conformity_nc(uuid, text, date, text, text, text, numeric, text, jsonb, jsonb) from public, anon;
grant execute on function private.open_conformity_nc(uuid, text, date, text, text, text, numeric, text, jsonb, jsonb) to authenticated;

create or replace function public.approve_conformity(
  p_company_id     uuid,
  p_group_key      text,
  p_eval_day       date,
  p_concrete_class text,
  p_site_name      text,
  p_customer_name  text,
  p_fck            numeric,
  p_standard_ref   text,
  p_method         text,
  p_method_version text,
  p_input          jsonb,
  p_results        jsonb,
  p_decision       text,
  p_note           text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not private.has_permission(p_company_id, 'lab.approve') then
    raise exception 'Uygunluk kararı verme yetkiniz yok.' using errcode = '42501';
  end if;
  update public.conformity_evaluations set status = 'superseded'
   where company_id = p_company_id and group_key = p_group_key and status = 'current';
  insert into public.conformity_evaluations
    (company_id, group_key, eval_day, concrete_class, site_name, customer_name, fck, standard_ref, method, method_version,
     input, results, decision, note, approved_by)
  values
    (p_company_id, p_group_key, p_eval_day, p_concrete_class, nullif(p_site_name, ''), nullif(p_customer_name, ''), p_fck,
     p_standard_ref, p_method, p_method_version, p_input, p_results, p_decision, nullif(p_note, ''), auth.uid())
  returning id into v_id;

  if p_decision = 'nonconforming' then
    perform private.open_conformity_nc(p_company_id, p_group_key, p_eval_day, p_concrete_class, p_site_name, p_customer_name,
                                       p_fck, p_standard_ref, p_input, p_results);
  end if;
  return v_id;
end;
$$;
revoke execute on function public.approve_conformity(uuid, text, date, text, text, text, numeric, text, text, text, jsonb, jsonb, text, text) from public, anon;
grant execute on function public.approve_conformity(uuid, text, date, text, text, text, numeric, text, text, text, jsonb, jsonb, text, text) to authenticated;
