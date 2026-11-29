import { colors, fonts, fontSize, translateAuthError } from '@betoniq/shared';
import { fieldErrors, forgotPasswordSchema } from '@betoniq/validation';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Turnstile, turnstileEnabled } from '@/components/turnstile';
import { Brand, Button, Card, Muted, Notice, PhotoHero, Screen, TextField } from '@/components/ui';
import { photos } from '@/lib/photos';
import { envResult } from '@/lib/env';
import { requireSupabase } from '@/lib/supabase';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);

  async function onSubmit() {
    setFormError(null);
    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setError(fieldErrors(parsed.error.issues).email);
      return;
    }
    setError(undefined);
    if (turnstileEnabled && !captcha) {
      setFormError('Güvenlik doğrulamasının tamamlanmasını bekleyin ve tekrar deneyin.');
      return;
    }
    setSubmitting(true);
    // The link opens the web panel's /auth/callback (tokens in the URL fragment work in any browser).
    const redirectTo = envResult.ok && envResult.env.webUrl ? `${envResult.env.webUrl}/auth/callback?next=/update-password` : undefined;
    const { error: resetError } = await requireSupabase().auth.resetPasswordForEmail(parsed.data.email, {
      ...(redirectTo ? { redirectTo } : {}),
      ...(captcha ? { captchaToken: captcha } : {}),
    });
    setSubmitting(false);
    setCaptcha(null);
    setCaptchaKey((k) => k + 1);
    // Do not reveal whether the address exists; only surface transport/rate errors.
    if (resetError && /rate|network|fetch|captcha/i.test(resetError.message)) {
      setFormError(translateAuthError(resetError.message));
      return;
    }
    setSent(true);
  }

  return (
    <Screen
      dark
      hero={
        <PhotoHero source={photos.bootsSlab} height={220}>
          <Brand subtitle="Şifre sıfırlama" />
        </PhotoHero>
      }
    >
      <Card>
        <Text style={styles.heading}>Şifremi Unuttum</Text>
        {sent ? (
          <>
            <Notice tone="success">
              Bu e-posta adresi kayıtlıysa, şifre sıfırlama bağlantısı gönderildi. Gelen kutunuzu (ve istenmeyen klasörünü) kontrol edin.
            </Notice>
            <Button label="Girişe dön" variant="secondary" onPress={() => router.back()} />
          </>
        ) : (
          <>
            <Muted>Hesabınıza ait e-posta adresini girin. Şifrenizi yenilemeniz için bir bağlantı göndereceğiz.</Muted>
            {formError ? <Notice tone="error">{formError}</Notice> : null}
            <TextField
              label="E-posta"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              placeholder="ornek@firma.com.tr"
              error={error}
              onSubmitEditing={onSubmit}
            />
            <Turnstile key={captchaKey} onToken={setCaptcha} />
            <Button label="Bağlantı Gönder" onPress={onSubmit} loading={submitting} />
            <Button label="Girişe dön" variant="ghost" onPress={() => router.back()} />
          </>
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: fontSize.lg, fontFamily: fonts.display, color: colors.graphite900 },
});
