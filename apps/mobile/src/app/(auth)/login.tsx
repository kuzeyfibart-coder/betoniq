import { colors, fontSize, translateAuthError } from '@betoniq/shared';
import { fieldErrors, loginSchema } from '@betoniq/validation';
import { Link } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Brand, Button, Card, Notice, Screen, TextField } from '@/components/ui';
import { requireSupabase } from '@/lib/supabase';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit() {
    setFormError(null);
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    setSubmitting(true);
    const { error } = await requireSupabase().auth.signInWithPassword(parsed.data);
    setSubmitting(false);
    if (error) setFormError(translateAuthError(error.message));
    // On success the root navigator switches to the (app) group automatically.
  }

  return (
    <Screen dark center>
      <Brand subtitle="Beton Kalite Yönetimi" />
      <Card>
        <Text style={styles.heading}>Giriş Yap</Text>
        {formError ? <Notice tone="error">{formError}</Notice> : null}
        <TextField
          label="E-posta"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="username"
          placeholder="ornek@firma.com.tr"
          error={errors.email}
          returnKeyType="next"
        />
        <TextField
          label="Şifre"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="password"
          textContentType="password"
          error={errors.password}
          returnKeyType="go"
          onSubmitEditing={onSubmit}
        />
        <Button label="Giriş Yap" onPress={onSubmit} loading={submitting} />
        <Link href="/forgot-password" style={styles.link}>
          Şifremi unuttum
        </Link>
      </Card>
      <Link href="/signup" style={styles.signup}>
        Hesabınız yok mu? Ücretsiz deneyin
      </Link>
      <Text style={styles.footnote}>BetonIQ internet bağlantısı gerektirir.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: fontSize.lg, fontWeight: '700', color: colors.graphite900 },
  link: { color: colors.amber600, fontWeight: '600', textAlign: 'center', paddingVertical: 8 },
  signup: { color: colors.amber400, fontWeight: '700', textAlign: 'center', paddingVertical: 8, fontSize: fontSize.md },
  footnote: { color: colors.concrete400, fontSize: fontSize.xs, textAlign: 'center', lineHeight: 18 },
});
