import {
  colors,
  companyTypeLabel,
  fonts,
  fontSize,
  friendlyError,
  LOCALE_NAMES,
  LOCALES,
  radius,
  spacing,
  translateAuthError,
  translateFieldErrors,
} from '@betoniq/shared';
import { fieldErrors, profileUpdateSchema } from '@betoniq/validation';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, LoadingView, Muted, Notice, PhotoBand, Screen, TextField } from '@/components/ui';
import { photos } from '@/lib/photos';
import { requireSupabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth-provider';
import { useCompany } from '@/providers/company-provider';
import { useI18n } from '@/providers/i18n-provider';

type ProfileForm = { full_name: string; phone: string; job_title: string };

function DeleteAccountCard() {
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { t, locale } = useI18n();

  async function remove() {
    setError(null);
    const word = confirm.trim();
    if (word.toLocaleUpperCase('tr-TR') !== 'SİL' && word.toUpperCase() !== 'DELETE') {
      setError(t('validation.confirmDelete'));
      return;
    }
    setDeleting(true);
    const supabase = requireSupabase();
    const { error: fnError } = await supabase.functions.invoke('delete-account', { body: {} });
    if (fnError) {
      let message = t('mobile.deleteFailed');
      const context = (fnError as { context?: unknown }).context;
      if (context instanceof Response) {
        try {
          const payload = (await context.json()) as { error?: string };
          if (payload.error) message = friendlyError(payload.error, locale);
        } catch {
          // keep the generic message
        }
      }
      setDeleting(false);
      setError(message);
      return;
    }
    await supabase.auth.signOut();
  }

  return (
    <Card>
      <Text style={styles.section}>{t('profile.deleteTitle')}</Text>
      <Muted>
        {t('mobile.deleteText')}
      </Muted>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <TextField label={t('profile.confirmLabel')} value={confirm} onChangeText={setConfirm} autoCapitalize="characters" />
      <Button label={t('profile.deleteButton')} variant="danger" onPress={remove} loading={deleting} />
    </Card>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

export default function ProfileScreen() {
  const { session } = useAuth();
  const { activeCompany, companies, clearCompany } = useCompany();
  const { t, locale, setLocale } = useI18n();
  const userId = session?.user.id;

  const [form, setForm] = useState<ProfileForm | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!userId) return;
    requireSupabase()
      .from('profiles')
      .select('full_name, phone, job_title')
      .eq('id', userId)
      .single()
      .then(({ data, error }) => {
        if (error) setMessage({ tone: 'error', text: translateAuthError(error.message, locale) });
        setForm({ full_name: data?.full_name ?? '', phone: data?.phone ?? '', job_title: data?.job_title ?? '' });
      });
  }, [userId, locale]);

  async function save() {
    if (!form || !userId) return;
    setMessage(null);
    const parsed = profileUpdateSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(translateFieldErrors(t, fieldErrors(parsed.error.issues)));
      return;
    }
    setErrors({});
    setSaving(true);
    const { error } = await requireSupabase()
      .from('profiles')
      .update({
        full_name: parsed.data.full_name ?? null,
        phone: parsed.data.phone ?? null,
        job_title: parsed.data.job_title ?? null,
      })
      .eq('id', userId);
    setSaving(false);
    setMessage(error ? { tone: 'error', text: translateAuthError(error.message, locale) } : { tone: 'success', text: t('profile.updated') });
  }

  if (!form) return <LoadingView />;

  return (
    <Screen>
      <PhotoBand
        source={photos.bootsSlab}
        title={form.full_name || 'Profil'}
        subtitle={session?.user.email ?? undefined}
        badges={activeCompany ? [t(`roles.${activeCompany.role}`), activeCompany.display_name ?? activeCompany.company_name] : undefined}
      />
      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}

      <Card>
        <InfoRow label={t('profile.email')} value={session?.user.email ?? '-'} />
        {activeCompany ? (
          <>
            <InfoRow label={t('mobile.activeCompany')} value={activeCompany.display_name ?? activeCompany.company_name} />
            <InfoRow label={t('mobile.companyType')} value={companyTypeLabel(activeCompany.company_type, locale)} />
            <InfoRow label={t('mobile.yourRole')} value={t(`roles.${activeCompany.role}`)} />
          </>
        ) : null}
        {companies.length > 1 ? <Button label={t('nav.switchCompany')} variant="secondary" onPress={clearCompany} /> : null}
        <Button label={t('nav.subscription')} variant="secondary" onPress={() => router.push('/subscription')} />
      </Card>

      <Card>
        <Text style={styles.section}>{t('profile.personalTitle')}</Text>
        <TextField
          label={t('fields.fullName')}
          value={form.full_name}
          onChangeText={(full_name) => setForm({ ...form, full_name })}
          autoComplete="name"
          error={errors.full_name}
        />
        <TextField
          label={t('fields.phone')}
          value={form.phone}
          onChangeText={(phone) => setForm({ ...form, phone })}
          keyboardType="phone-pad"
          autoComplete="tel"
          error={errors.phone}
        />
        <TextField
          label={t('fields.jobTitle')}
          value={form.job_title}
          onChangeText={(job_title) => setForm({ ...form, job_title })}
          error={errors.job_title}
        />
        <Button label={t('common.save')} onPress={save} loading={saving} />
      </Card>

      <Card>
        <Text style={styles.section}>{t('common.language')}</Text>
        <View style={styles.langRow}>
          {LOCALES.map((l) => (
            <Pressable
              key={l}
              accessibilityRole="radio"
              accessibilityState={{ selected: l === locale }}
              onPress={() => void setLocale(l)}
              style={[styles.langOption, l === locale && styles.langOptionActive]}
            >
              <Text style={[styles.langText, l === locale && styles.langTextActive]}>{LOCALE_NAMES[l]}</Text>
            </Pressable>
          ))}
        </View>
      </Card>

      <Button label={t('common.signOutLong')} variant="danger" onPress={() => requireSupabase().auth.signOut()} />

      <DeleteAccountCard />
      <Muted>{t('mobile.version', { version: Constants.expoConfig?.version ?? '-' })}</Muted>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: fontSize.md, fontFamily: fonts.display, color: colors.graphite900 },
  infoRow: { gap: 2, paddingBottom: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.concrete100 },
  infoLabel: { fontSize: fontSize.xs, color: colors.concrete400, fontFamily: fonts.body },
  langRow: { flexDirection: 'row', gap: spacing.sm },
  langOption: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.concrete300,
    alignItems: 'center',
  },
  langOptionActive: { backgroundColor: colors.amber100, borderColor: colors.amber500 },
  langText: { fontSize: fontSize.md, fontFamily: fonts.bodyMedium, color: colors.graphite800 },
  langTextActive: { fontFamily: fonts.bodySemibold, color: colors.graphite900 },
  infoValue: { fontSize: fontSize.md, color: colors.graphite900, fontFamily: fonts.bodySemibold },
});
