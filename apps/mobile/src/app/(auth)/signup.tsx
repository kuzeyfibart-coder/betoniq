import { colors, fonts, fontSize, spacing, TERMS_VERSION, translateAuthError } from '@betoniq/shared';
import { fieldErrors, signUpSchema } from '@betoniq/validation';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { Turnstile, turnstileEnabled } from '@/components/turnstile';
import { Brand, Button, Card, Notice, PhotoHero, Screen, TextField } from '@/components/ui';
import { photos } from '@/lib/photos';
import { envResult } from '@/lib/env';
import { requireSupabase } from '@/lib/supabase';

const webUrl = envResult.ok ? envResult.env.webUrl : null;

export default function SignUpScreen() {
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
      setErrors(fieldErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    if (turnstileEnabled && !captcha) {
      setFormError('Güvenlik doğrulamasının tamamlanmasını bekleyin ve tekrar deneyin.');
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
      setFormError(translateAuthError(error.message));
      return;
    }
    // With e-mail confirmation there is no session yet; otherwise the navigator switches automatically.
    if (!data.session) {
      setDone(`${parsed.data.email} adresine bir doğrulama bağlantısı gönderdik. Bağlantıya tıkladıktan sonra buradan giriş yapın.`);
    }
  }

  if (done) {
    return (
      <Screen
        dark
        hero={
          <PhotoHero source={photos.bootsConcrete} height={260}>
            <Brand subtitle="Hesap oluşturuldu" />
          </PhotoHero>
        }
      >
        <Card>
          <Notice tone="success">{done}</Notice>
          <Link href="/login" style={styles.link}>
            Giriş ekranına dön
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
          <Brand subtitle="14 gün ücretsiz deneyin" />
        </PhotoHero>
      }
    >
      <Card>
        <Text style={styles.heading}>Hesap oluşturun</Text>
        {formError ? <Notice tone="error">{formError}</Notice> : null}
        <TextField
          label="Ad soyad"
          value={form.full_name}
          onChangeText={(full_name) => setForm({ ...form, full_name })}
          autoComplete="name"
          error={errors.full_name}
        />
        <TextField
          label="E-posta"
          value={form.email}
          onChangeText={(email) => setForm({ ...form, email })}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          error={errors.email}
        />
        <TextField
          label="Şifre (en az 10 karakter, harf ve rakam)"
          value={form.password}
          onChangeText={(password) => setForm({ ...form, password })}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          error={errors.password}
        />
        <TextField
          label="Şifre (tekrar)"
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
            accessibilityLabel="Kullanım koşullarını ve gizlilik politikasını kabul ediyorum"
            trackColor={{ true: colors.amber500, false: colors.concrete300 }}
          />
          <Text style={styles.termsText}>
            <Text style={styles.termsLink} onPress={() => open('/kullanim-kosullari')}>
              Kullanım koşullarını
            </Text>{' '}
            ve{' '}
            <Text style={styles.termsLink} onPress={() => open('/gizlilik')}>
              gizlilik politikasını
            </Text>{' '}
            okudum, kabul ediyorum.
          </Text>
        </View>
        {errors.accept_terms ? <Text style={styles.error}>{errors.accept_terms}</Text> : null}
        <Turnstile key={captchaKey} onToken={setCaptcha} />
        <Button label="Ücretsiz deneyin" onPress={onSubmit} loading={submitting} />
      </Card>
      <Pressable accessibilityRole="link">
        <Link href="/login" style={styles.back}>
          Zaten hesabınız var mı? Giriş yapın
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
