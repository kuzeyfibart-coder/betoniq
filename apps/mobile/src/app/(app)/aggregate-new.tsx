import { friendlyError, translateFieldErrors } from '@betoniq/shared';
import { AGGREGATE_TYPES, aggregateSchema, fieldErrors } from '@betoniq/validation';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ChoiceChips } from '@/components/choice';
import { Button, Card, Muted, Notice, Screen, TextField } from '@/components/ui';
import { requireSupabase } from '@/lib/supabase';
import { useCompany } from '@/providers/company-provider';
import { useI18n } from '@/providers/i18n-provider';

type Plant = { id: string; name: string };

/** "Agrega ekle": creates an aggregate card on the phone (same rules as the web form). */
export default function AggregateNew() {
  const { activeCompany, permissions } = useCompany();
  const { t, locale } = useI18n();
  const [plants, setPlants] = useState<Plant[]>([]);
  const [form, setForm] = useState({
    name: '',
    material_type: 'crushed_sand',
    size_lower: '',
    size_upper: '',
    supplier_name: '',
    quarry_location: '',
    plant_id: '',
    test_interval_days: '',
    notes: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!activeCompany) return;
    let alive = true;
    requireSupabase()
      .from('plants')
      .select('id, name')
      .eq('company_id', activeCompany.company_id)
      .eq('is_active', true)
      .order('name')
      .then(({ data }) => {
        if (!alive) return;
        const list = (data ?? []) as Plant[];
        setPlants(list);
        // A single plant is chosen automatically so the cards are always tied to it.
        if (list.length === 1) setForm((f) => ({ ...f, plant_id: list[0]!.id }));
      });
    return () => {
      alive = false;
    };
  }, [activeCompany]);

  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  if (!permissions.has('aggregate.write')) {
    return (
      <Screen underHeader>
        <Notice tone="info">{t('aggregate.writerRequired')}</Notice>
      </Screen>
    );
  }

  async function save() {
    if (!activeCompany) return;
    setFormError(null);
    const parsed = aggregateSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(translateFieldErrors(t, fieldErrors(parsed.error.issues)));
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const { error } = await requireSupabase()
        .from('aggregate_sources')
        .insert({ ...parsed.data, company_id: activeCompany.company_id });
      if (error) {
        setFormError(friendlyError(error.message, locale));
        return;
      }
      router.back();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen underHeader>
      <Card>
        <Muted>{t('aggregate.newIntro')}</Muted>
        {formError ? <Notice tone="error">{formError}</Notice> : null}
        <TextField label={t('aggregate.f.name')} value={form.name} onChangeText={set('name')} placeholder="0-4 kırma kum" error={errors.name} />
        <Muted>{t('aggregate.nameHint')}</Muted>

        <ChoiceChips
          label={t('aggregate.f.type')}
          value={form.material_type}
          options={AGGREGATE_TYPES.map((k) => ({ value: k, label: t(`aggregate.types.${k}` as never) }))}
          onChange={set('material_type')}
        />

        <View style={styles.pair}>
          <View style={styles.half}>
            <TextField label={t('aggregate.f.sizeLower')} value={form.size_lower} onChangeText={set('size_lower')} keyboardType="decimal-pad" placeholder="0" error={errors.size_lower} />
          </View>
          <View style={styles.half}>
            <TextField label={t('aggregate.f.sizeUpper')} value={form.size_upper} onChangeText={set('size_upper')} keyboardType="decimal-pad" placeholder="4" error={errors.size_upper} />
          </View>
        </View>
        <Text style={styles.hint}>{t('aggregate.fractionHint')}</Text>

        <TextField label={t('aggregate.f.supplier')} value={form.supplier_name} onChangeText={set('supplier_name')} error={errors.supplier_name} />
        <TextField label={t('aggregate.f.quarry')} value={form.quarry_location} onChangeText={set('quarry_location')} error={errors.quarry_location} />

        {plants.length > 1 ? (
          <ChoiceChips
            label={t('aggregate.f.plant')}
            value={form.plant_id}
            options={[{ value: '', label: t('aggregate.allPlants') }, ...plants.map((p) => ({ value: p.id, label: p.name }))]}
            onChange={set('plant_id')}
          />
        ) : null}

        <TextField label={t('aggregate.f.interval')} value={form.test_interval_days} onChangeText={set('test_interval_days')} keyboardType="number-pad" error={errors.test_interval_days} />
        <Text style={styles.hint}>{t('aggregate.intervalHint')}</Text>
        <TextField label={t('aggregate.f.notes')} value={form.notes} onChangeText={set('notes')} multiline numberOfLines={3} style={{ minHeight: 80, textAlignVertical: 'top', paddingTop: 12 }} error={errors.notes} />
      </Card>
      <Button label={t('aggregate.add')} onPress={save} loading={saving} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
  hint: { fontSize: 12, opacity: 0.7 },
});
