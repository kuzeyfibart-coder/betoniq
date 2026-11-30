import { colors, fonts, fontSize, spacing, TERMS_VERSION, translateAuthError, translateFieldErrors } from '@betoniq/shared';
import { fieldErrors, signUpSchema } from '@betoniq/validation';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { Turnstile, turnstileEnabled } from '@/components/turnstile';
import { Brand, Button, Card, Notice, PhotoHero, Screen, TextField } from '@/components/ui';
import { photos } from '@/lib/photos';
import { envResult } from '@/lib/env';
import { requireSupabase } from '@/lib/supabase';
import { useI18n } from '@/providers/i18n-provider';

const webUrl = envResult.ok ? envResult.env.webUrl : null;

export default function SignUpScreen() {
  const { t, locale } = useI18n();
  const [form, setForm] = useState({ full_name: '', email: '', password: '', confirmPassword: '' });
  const [accepted, setAccepted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);

  async function onSubmit() {
    setFormError(null);
    const parsed = signUpSchema.safeParse({ ...form, accept_terms: accepted });
    if (!parsed.success) {
      setErrors(translateFieldErrors(t, fieldErrors(parsed.error.issues)));
      return;
    }
    setErrors({});
    if (turnstileEnabled && !captcha) {
      setFormError(t('auth.captchaWaiting'));
      return;
    }
    setSubmitting(true);
    const { data, error } = await requireSupabase().auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: { full_name: parsed.data.full_name, terms_version: TERMS_VERSION },
        ...(captcha ? { captchaToken: captcha } : {}),
        ...(webUrl ? { emailRedirectTo: `${webUrl}/auth/callback?next=/select-company` } : {}),
      },
    });
    setSubmitting(false);
    setCaptcha(null);
    setCaptchaKey((k) => k + 1);
    if (error) {
      setFormError(translateAuthError(error.message, locale));
      return;
    }
    // With e-mail confirmation there is no session yet; otherwise the navigator switches automatically.
    if (!data.session) {
      setDone(t('mobile.signupSent', { email: parsed.data.email }));
    }
  }

  if (done) {
    return (
      <Screen
        dark
        hero={
          <PhotoHero source={photos.bootsConcrete} height={260}>
            <Brand subtitle={t('mobile.signupDoneSubtitle')} />
          </PhotoHero>
        }
      >
        <Card>
          <Notice tone="success">{done}</Notice>
          <Link href="/login" style={styles.link}>
            {t('mobile.backToLoginScreen')}
          </Link>
        </Card>
      </Screen>
    );
  }

  const open = (path: string) => webUrl && Linking.openURL(`${webUrl}${path}`);

  return (
    <Screen
      dark
      hero={
        <PhotoHero source={photos.pourChute} height={220}>
          <Brand subtitle={t('mobile.signupSubtitle')} />
        </PhotoHero>
      }
    >
      <Card>
        <Text style={styles.heading}>{t('auth.signupTitle')}</Text>
        {formError ? <Notice tone="error">{formError}</Notice> : null}
        <TextField
          label={t('auth.fullName')}
          value={form.full_name}
          onChangeText={(full_name) => setForm({ ...form, full_name })}
          autoComplete="name"
          error={errors.full_name}
        />
        <TextField
          label={t('auth.email')}
          value={form.email}
          onChangeText={(email) => setForm({ ...form, email })}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          error={errors.email}
        />
        <TextField
          label={t('mobile.passwordWithHint')}
          value={form.password}
          onChangeText={(password) => setForm({ ...form, password })}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          error={errors.password}
        />
        <TextField
          label={t('auth.passwordRepeat')}
          value={form.confirmPassword}
          onChangeText={(confirmPassword) => setForm({ ...form, confirmPassword })}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          error={errors.confirmPassword}
        />
        <View style={styles.terms}>
          <Switch
            value={accepted}
            onValueChange={setAccepted}
            accessibilityLabel={t('mobile.acceptTermsA11y')}
            trackColor={{ true: colors.amber500, false: colors.concrete300 }}
          />
          <Text style={styles.termsText}>
            {t('auth.termsPrefix') ? `${t('auth.termsPrefix')} ` : null}
            <Text style={styles.termsLink} onPress={() => open('/kullanim-kosullari')}>
              {t('auth.termsLink')}
            </Text>{' '}
            {t('auth.termsAnd')}{' '}
            <Text style={styles.termsLink} onPress={() => open('/gizlilik')}>
              {t('auth.privacyLink')}
            </Text>
            {t('auth.termsSuffix')}
          </Text>
        </View>
        {errors.accept_terms ? <Text style={styles.error}>{errors.accept_terms}</Text> : null}
        <Turnstile key={captchaKey} onToken={setCaptcha} />
        <Button label={t('auth.tryFree')} onPress={onSubmit} loading={submitting} />
      </Card>
      <Pressable accessibilityRole="link">
        <Link href="/login" style={styles.back}>
          {t('mobile.haveAccountSignIn')}
        </Link>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: fontSize.lg, fontFamily: fonts.display, color: colors.graphite900 },
  terms: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  termsText: { flex: 1, color: colors.graphite700, fontSize: fontSize.sm, lineHeight: 20 },
  termsLink: { color: colors.amber600, fontWeight: '600' },
  error: { color: colors.danger600, fontSize: fontSize.xs, fontWeight: '600' },
  link: { color: colors.amber600, fontWeight: '600', textAlign: 'center', paddingVertical: 8 },
  back: { color: colors.amber400, fontWeight: '700', textAlign: 'center', paddingVertical: 8 },
});
