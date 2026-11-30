import { colors, companyTypeLabel, fonts, fontSize, radius, ROLE_LABELS, spacing } from '@betoniq/shared';
import type { MyCompany, MyInvitation } from '@betoniq/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand, Button, Card, Muted, Notice, PhotoHero, Screen } from '@/components/ui';
import { MixerArt } from '@/components/icons';
import { photos } from '@/lib/photos';
import { requireSupabase } from '@/lib/supabase';
import { useCompany } from '@/providers/company-provider';

function CompanyRow({ company, onPress, busy }: { company: MyCompany; onPress: () => void; busy: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${company.display_name ?? company.company_name} şirketini seç`}
      onPress={onPress}
      disabled={busy}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.rowAccent} />
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle}>{company.display_name ?? company.company_name}</Text>
        <Text style={styles.rowMeta}>
          {companyTypeLabel(company.company_type)} · {ROLE_LABELS[company.role]}
        </Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

function InvitationCard({ invitation }: { invitation: MyInvitation }) {
  const { acceptInvitation, declineInvitation } = useCompany();
  const [busy, setBusy] = useState<'accept' | 'decline' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(kind: 'accept' | 'decline') {
    setBusy(kind);
    setError(null);
    try {
      if (kind === 'accept') await acceptInvitation(invitation.membership_id);
      else await declineInvitation(invitation.membership_id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      <Text style={styles.heading}>{invitation.company_name}</Text>
      <Muted>
        {ROLE_LABELS[invitation.role]} olarak davet edildiniz{invitation.invited_by ? ` · ${invitation.invited_by}` : ''}
      </Muted>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button label="Daveti kabul et" onPress={() => run('accept')} loading={busy === 'accept'} disabled={busy !== null} />
      <Button label="Reddet" variant="ghost" onPress={() => run('decline')} loading={busy === 'decline'} disabled={busy !== null} />
    </Card>
  );
}

export default function SelectCompanyScreen() {
  const { companies, invitations, selectCompany, error, loading, refresh } = useCompany();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function choose(companyId: string) {
    setBusyId(companyId);
    await selectCompany(companyId);
    setBusyId(null);
  }

  return (
    <Screen
      dark
      hero={
        <PhotoHero source={photos.cubes} height={240}>
          <Brand subtitle="Şirket seçimi" />
        </PhotoHero>
      }
    >
      {error ? <Notice tone="error">{error}</Notice> : null}
      {invitations.map((inv) => (
        <InvitationCard key={inv.membership_id} invitation={inv} />
      ))}

      {companies.length > 0 ? (
        <Card>
          <Text style={styles.heading}>Çalışmak istediğiniz şirketi seçin</Text>
          <Muted>Birden fazla şirkette yetkiniz varsa istediğiniz zaman Profil ekranından değiştirebilirsiniz.</Muted>
          <View style={styles.list}>
            {companies.map((c) => (
              <CompanyRow key={c.company_id} company={c} busy={busyId !== null} onPress={() => choose(c.company_id)} />
            ))}
          </View>
        </Card>
      ) : (
        <Card>
          <MixerArt width={150} />
          <Text style={styles.heading}>{invitations.length > 0 ? 'Henüz aktif bir şirketiniz yok' : 'Hoş geldiniz'}</Text>
          <Muted>
            {invitations.length > 0
              ? 'Yukarıdaki daveti kabul edebilir veya kendi şirketinizi oluşturabilirsiniz.'
              : 'Kendi şirketinizi oluşturup 14 gün ücretsiz deneyebilirsiniz. Bir şirkete davet edildiyseniz, davet e-postasındaki bağlantıyı kullanın.'}
          </Muted>
          <Button label="Şirketimi oluştur" onPress={() => router.push('/create-company')} />
          <Button label="Yenile" variant="secondary" onPress={refresh} loading={loading} />
        </Card>
      )}

      <Button label="Çıkış yap" variant="ghost" onPress={() => requireSupabase().auth.signOut()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: fontSize.lg, fontFamily: fonts.display, color: colors.graphite900 },
  list: { gap: spacing.sm, marginTop: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.concrete200,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.white,
    minHeight: 64,
  },
  rowPressed: { backgroundColor: colors.concrete100 },
  rowAccent: { width: 4, alignSelf: 'stretch', backgroundColor: colors.amber500 },
  rowBody: { flex: 1, paddingVertical: spacing.md, paddingHorizontal: spacing.md, gap: 2 },
  rowTitle: { fontSize: fontSize.md, fontFamily: fonts.display, color: colors.graphite900 },
  rowMeta: { fontSize: fontSize.xs, color: colors.concrete500 },
  chevron: { fontSize: 28, color: colors.concrete400, paddingHorizontal: spacing.md },
});
