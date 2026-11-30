import { colors, fonts, fontSize, translateAuthError, translateFieldErrors } from '@betoniq/shared';
import { fieldErrors, loginSchema } from '@betoniq/validation';
import { Link } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Turnstile, turnstileEnabled } from '@/components/turnstile';
import { Brand, Button, Card, Notice, PhotoHero, Screen, TextField } from '@/components/ui';
import { photos } from '@/lib/photos';
import { requireSupabase } from '@/lib/supabase';
import { useI18n } from '@/providers/i18n-provider';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);
  const { t, locale } = useI18n();

  async function onSubmit() {
    setFormError(null);
    const parsed = loginSchema.safeParse({ email, password });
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
    const { error } = await requireSupabase().auth.signInWithPassword({
      ...parsed.data,
      options: captcha ? { captchaToken: captcha } : {},
    });
    setSubmitting(false);
    // Tokens are single-use: get a fresh one for the next attempt.
    setCaptcha(null);
    setCaptchaKey((k) => k + 1);
    if (error) setFormError(translateAuthError(error.message, locale));
    // On success the root navigator switches to the (app) group automatically.
  }

  return (
    <Screen
      dark
      hero={
        <PhotoHero source={photos.pumpSunset} height={300}>
          <Brand subtitle={t('common.appTagline')} />
        </PhotoHero>
      }
    >
      <Card>
        <Text style={styles.heading}>{t('mobile.loginTitle')}</Text>
        {formError ? <Notice tone="error">{formError}</Notice> : null}
        <TextField
          label={t('auth.email')}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="username"
          placeholder={t('auth.emailPlaceholder')}
          error={errors.email}
          returnKeyType="next"
        />
        <TextField
          label={t('auth.password')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="password"
          textContentType="password"
          error={errors.password}
          returnKeyType="go"
          onSubmitEditing={onSubmit}
        />
        <Turnstile key={captchaKey} onToken={setCaptcha} />
        <Button label={t('mobile.loginButton')} onPress={onSubmit} loading={submitting} />
        <Link href="/forgot-password" style={styles.link}>
          {t('auth.forgotLink')}
        </Link>
      </Card>
      <Link href="/signup" style={styles.signup}>
        {t('mobile.noAccountTry')}
      </Link>
      <Text style={styles.footnote}>{t('mobile.needsInternet')}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: fontSize.lg, fontFamily: fonts.display, color: colors.graphite900 },
  link: { color: colors.amber600, fontWeight: '600', textAlign: 'center', paddingVertical: 8 },
  signup: { color: colors.amber400, fontWeight: '700', textAlign: 'center', paddingVertical: 8, fontSize: fontSize.md },
  footnote: { color: colors.concrete400, fontSize: fontSize.xs, textAlign: 'center', lineHeight: 18 },
});
