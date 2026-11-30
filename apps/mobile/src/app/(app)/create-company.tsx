import { colors, COMPANY_TYPE_LABELS, COMPANY_TYPES, fonts, fontSize, radius, spacing } from '@betoniq/shared';
import { fieldErrors, onboardingSchema } from '@betoniq/validation';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand, Button, Card, Muted, Notice, PhotoHero, Screen, TextField } from '@/components/ui';
import { photos } from '@/lib/photos';
import { useCompany } from '@/providers/company-provider';

/** Self-service company set-up (the trial starts when the company is created). */
export default function CreateCompanyScreen() {
  const { createCompany, companies, invitations } = useCompany();
  const [form, setForm] = useState({ name: '', company_type: 'ready_mix_plant', plant_name: 'Merkez Tesis', plant_code: 'MERKEZ' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit() {
    setFormError(null);
    const parsed = onboardingSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await createCompany({
        name: parsed.data.name,
        company_type: parsed.data.company_type,
        plant_name: parsed.data.plant_name,
        plant_code: parsed.data.plant_code,
      });
      // The navigator switches to the tabs as soon as the company is selected.
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen
      dark
      hero={
        <PhotoHero source={photos.mixerChute} height={240}>
          <Brand subtitle="Şirket kurulumu" />
        </PhotoHero>
      }
    >
      <Card>
        <Text style={styles.heading}>Şirketinizi oluşturun</Text>
        <Muted>Şirketinizi oluşturduğunuzda 14 günlük ücretsiz deneme süreniz başlar.</Muted>
        {formError ? <Notice tone="error">{formError}</Notice> : null}

        <TextField label="Şirket adı" value={form.name} onChangeText={(name) => setForm({ ...form, name })} error={errors.name} />

        <Text style={styles.label}>Şirket türü</Text>
        <View style={styles.types}>
          {COMPANY_TYPES.map((t) => {
            const selected = form.company_type === t;
            return (
              <Pressable
                key={t}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setForm({ ...form, company_type: t })}
                style={[styles.type, selected && styles.typeSelected]}
              >
                <Text style={[styles.typeText, selected && styles.typeTextSelected]}>{COMPANY_TYPE_LABELS[t]}</Text>
              </Pressable>
            );
          })}
        </View>

        <TextField
          label="İlk tesisin adı"
          value={form.plant_name}
          onChangeText={(plant_name) => setForm({ ...form, plant_name })}
          error={errors.plant_name}
        />
        <TextField
          label="Tesis kodu (sonradan değiştirilemez)"
          value={form.plant_code}
          onChangeText={(plant_code) => setForm({ ...form, plant_code: plant_code.toUpperCase() })}
          autoCapitalize="characters"
          maxLength={20}
          error={errors.plant_code}
        />
        <Button label="Şirketi oluştur" onPress={onSubmit} loading={saving} />
      </Card>
      {companies.length > 0 || invitations.length > 0 ? <Button label="Geri" variant="ghost" onPress={() => router.back()} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: fontSize.lg, fontFamily: fonts.display, color: colors.graphite900 },
  label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.graphite700 },
  types: { flexDirection: 'row', gap: spacing.sm },
  type: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.concrete300,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
  },
  typeSelected: { borderColor: colors.amber500, backgroundColor: colors.amber100 },
  typeText: { fontSize: fontSize.sm, color: colors.graphite700, fontWeight: '600', textAlign: 'center' },
  typeTextSelected: { color: colors.graphite900 },
});
