-- Mould time (TS EN 12390-2): when the specimens were taken out of their moulds.
-- One time per sample set; the 16 h ... 3 day check is a warning in the app, not a constraint here.
-- No change to create_sample: the time is entered afterwards from the sample page / phone.
-- Rollback: alter table public.samples drop constraint samples_demoulded_after_sampling_chk, drop column demoulded_at;

alter table public.samples
  add column demoulded_at timestamptz;

alter table public.samples
  add constraint samples_demoulded_after_sampling_chk
  check (demoulded_at is null or demoulded_at >= sampled_at);

comment on column public.samples.demoulded_at is 'When the specimens left their moulds (TS EN 12390-2: 16 h to 3 days after casting).';
