import { colors, COMPANY_TYPES, fonts, fontSize, friendlyError, radius, spacing, translateFieldErrors, semantic } from '@betoniq/shared';
import { fieldErrors, onboardingSchema } from '@betoniq/validation';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand, Button, Card, Muted, Notice, PhotoHero, Screen, TextField } from '@/components/ui';
import { DemoOffer } from '@/components/demo-offer';
import { photos } from '@/lib/photos';
import { useI18n } from '@/providers/i18n-provider';
import { useCompany } from '@/providers/company-provider';

/** Self-service company set-up (the trial starts when the company is created). */
export default function CreateCompanyScreen() {
  const { createCompany, companies, invitations } = useCompany();
  const { t, locale } = useI18n();
  const [form, setForm] = useState({ name: '', company_type: 'ready_mix_plant', plant_name: 'Merkez Tesis', plant_code: 'MERKEZ' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit() {
    setFormError(null);
    const parsed = onboardingSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(translateFieldErrors(t, fieldErrors(parsed.error.issues)));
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
      setFormError(friendlyError((e as Error).message, locale));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen
      dark
      hero={
        <PhotoHero source={photos.mixerChute} height={240}>
          <Brand subtitle={t('mobile.createSubtitle')} />
        </PhotoHero>
      }
    >
      <Card>
        <Text style={styles.heading}>{t('mobile.createTitle')}</Text>
        <Muted>{t('mobile.createIntro')}</Muted>
        {formError ? <Notice tone="error">{formError}</Notice> : null}

        <TextField label={t('onboarding.companyName')} value={form.name} onChangeText={(name) => setForm({ ...form, name })} error={errors.name} />

        <Text style={styles.label}>{t('onboarding.companyType')}</Text>
        <View style={styles.types}>
          {COMPANY_TYPES.map((type) => {
            const selected = form.company_type === type;
            return (
              <Pressable
                key={type}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setForm({ ...form, company_type: type })}
                style={[styles.type, selected && styles.typeSelected]}
              >
                <Text style={[styles.typeText, selected && styles.typeTextSelected]}>{t(`companyTypes.${type}`)}</Text>
              </Pressable>
            );
          })}
        </View>

        <TextField
          label={t('mobile.firstPlantName')}
          value={form.plant_name}
          onChangeText={(plant_name) => setForm({ ...form, plant_name })}
          error={errors.plant_name}
        />
        <TextField
          label={t('mobile.plantCodeImmutable')}
          value={form.plant_code}
          onChangeText={(plant_code) => setForm({ ...form, plant_code: plant_code.toUpperCase() })}
          autoCapitalize="characters"
          maxLength={20}
          error={errors.plant_code}
        />
        <Button label={t('mobile.createButton')} onPress={onSubmit} loading={saving} />
      </Card>
      {companies.length === 0 ? <DemoOffer /> : null}
      {companies.length > 0 || invitations.length > 0 ? <Button label={t('common.back')} variant="ghost" onPress={() => router.back()} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: fontSize.lg, fontFamily: fonts.display, color: semantic.text },
  label: { fontSize: fontSize.sm, fontWeight: '600', color: semantic.textSoft },
  types: { flexDirection: 'row', gap: spacing.sm },
  type: {
    flex: 1,
    borderWidth: 1,
    borderColor: semantic.border,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
  },
  typeSelected: { borderColor: colors.amber500, backgroundColor: semantic.accentSoft },
  typeText: { fontSize: fontSize.sm, color: semantic.textSoft, fontWeight: '600', textAlign: 'center' },
  typeTextSelected: { color: semantic.text },
});
