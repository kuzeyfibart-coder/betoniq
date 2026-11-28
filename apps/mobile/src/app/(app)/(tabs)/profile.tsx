import { colors, COMPANY_TYPE_LABELS, fontSize, ROLE_LABELS, spacing, translateAuthError } from '@betoniq/shared';
import { fieldErrors, profileUpdateSchema } from '@betoniq/validation';
import Constants from 'expo-constants';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, LoadingView, Muted, Notice, Screen, TextField, Title } from '@/components/ui';
import { requireSupabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth-provider';
import { useCompany } from '@/providers/company-provider';

type ProfileForm = { full_name: string; phone: string; job_title: string };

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
        if (error) setMessage({ tone: 'error', text: translateAuthError(error.message) });
        setForm({ full_name: data?.full_name ?? '', phone: data?.phone ?? '', job_title: data?.job_title ?? '' });
      });
  }, [userId]);

  async function save() {
    if (!form || !userId) return;
    setMessage(null);
    const parsed = profileUpdateSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error.issues));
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
    setMessage(error ? { tone: 'error', text: translateAuthError(error.message) } : { tone: 'success', text: 'Profiliniz güncellendi.' });
  }

  if (!form) return <LoadingView />;

  return (
    <Screen>
      <Title>Profil</Title>
      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}

      <Card>
        <InfoRow label="E-posta" value={session?.user.email ?? '-'} />
        {activeCompany ? (
          <>
            <InfoRow label="Aktif şirket" value={activeCompany.display_name ?? activeCompany.company_name} />
            <InfoRow label="Şirket türü" value={COMPANY_TYPE_LABELS[activeCompany.company_type]} />
            <InfoRow label="Rolünüz" value={ROLE_LABELS[activeCompany.role]} />
          </>
        ) : null}
        {companies.length > 1 ? <Button label="Şirket değiştir" variant="secondary" onPress={clearCompany} /> : null}
      </Card>

      <Card>
        <Text style={styles.section}>Kişisel bilgiler</Text>
        <TextField
          label="Ad soyad"
          value={form.full_name}
          onChangeText={(full_name) => setForm({ ...form, full_name })}
          autoComplete="name"
          error={errors.full_name}
        />
        <TextField
          label="Telefon"
          value={form.phone}
          onChangeText={(phone) => setForm({ ...form, phone })}
          keyboardType="phone-pad"
          autoComplete="tel"
          error={errors.phone}
        />
        <TextField
          label="Unvan"
          value={form.job_title}
          onChangeText={(job_title) => setForm({ ...form, job_title })}
          error={errors.job_title}
        />
        <Button label="Kaydet" onPress={save} loading={saving} />
      </Card>

      <Button label="Çıkış yap" variant="danger" onPress={() => requireSupabase().auth.signOut()} />
      <Muted>BetonIQ sürüm {Constants.expoConfig?.version ?? '-'}</Muted>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: fontSize.md, fontWeight: '700', color: colors.graphite900 },
  infoRow: { gap: 2, paddingBottom: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.concrete100 },
  infoLabel: { fontSize: fontSize.xs, color: colors.concrete500, textTransform: 'uppercase', letterSpacing: 0.5 },
  infoValue: { fontSize: fontSize.md, color: colors.graphite900, fontWeight: '600' },
});
