import { friendlyError } from '@betoniq/shared';
import { router } from 'expo-router';
import { useState } from 'react';

import { ChoiceChips } from '@/components/choice';
import { Button, Card, Notice, Screen, TextField } from '@/components/ui';
import { requireSupabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth-provider';
import { useCompany } from '@/providers/company-provider';
import { useI18n } from '@/providers/i18n-provider';

const SOURCES = ['test_result', 'field_inspection', 'aggregate_test', 'customer_complaint', 'internal_audit', 'supplier', 'other'] as const;
const SEVERITIES = ['minor', 'major', 'critical'] as const;

/** "DÖF aç": record a nonconformity; the number is given automatically. */
export default function QualityNew() {
  const { session } = useAuth();
  const { activeCompany, permissions } = useCompany();
  const { t, locale } = useI18n();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [source, setSource] = useState<(typeof SOURCES)[number]>('other');
  const [severity, setSeverity] = useState<(typeof SEVERITIES)[number]>('minor');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!permissions.has('quality.write')) {
    return (
      <Screen underHeader>
        <Notice tone="info">{t('quality.writerRequired')}</Notice>
      </Screen>
    );
  }

  async function save() {
    setError(null);
    if (title.trim().length < 3) return setError(t('quality.f.title'));
    setBusy(true);
    const { data, error: err } = await requireSupabase()
      .from('nonconformities')
      .insert({
        company_id: activeCompany!.company_id,
        nc_no: '',
        title: title.trim(),
        description: description.trim() || null,
        source_type: source,
        severity,
        status: 'open',
        detected_by: session?.user.id ?? null,
      })
      .select('id')
      .single();
    setBusy(false);
    if (err || !data) return setError(friendlyError(err?.message ?? '', locale));
    router.replace({ pathname: '/quality-detail', params: { id: data.id, created: '1' } });
  }

  return (
    <Screen underHeader>
      <Card>
        {error ? <Notice tone="error">{error}</Notice> : null}
        <TextField label={t('quality.f.title')} value={title} onChangeText={setTitle} autoComplete="off" />
        <TextField label={t('quality.f.description')} value={description} onChangeText={setDescription} multiline numberOfLines={4} style={{ minHeight: 100, textAlignVertical: 'top', paddingTop: 12 }} />
        <ChoiceChips label={t('quality.f.source')} value={source} onChange={setSource} options={SOURCES.map((s) => ({ value: s, label: t(`quality.source.${s}`) }))} />
        <ChoiceChips label={t('quality.f.severity')} value={severity} onChange={setSeverity} options={SEVERITIES.map((s) => ({ value: s, label: t(`quality.severity.${s}`) }))} />
      </Card>
      <Button label={t('quality.open')} onPress={save} loading={busy} />
    </Screen>
  );
}
