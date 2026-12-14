-- =====================================================================
-- BetonIQ - Migration 2400: şirketin standart profili.
-- Uygunluk kuralları hangi standart setine göre çalışır:
--   ts13515 = Türkiye (TS 13515 Ek B1, şantiye nitelik denetimi) - varsayılan
--   en206   = Uluslararası çekirdek (TS EN 206 madde 8)
-- Mevcut şirketler otomatik olarak 'ts13515' olur; davranış değişmez.
-- =====================================================================
alter table public.company_settings
  add column standard_profile text not null default 'ts13515'
    check (standard_profile in ('ts13515', 'en206'));

comment on column public.company_settings.standard_profile is
  'Uygunluk kural seti: ts13515 (Türkiye) veya en206 (uluslararası). Yeni ülke eklenince check genişletilir.';
