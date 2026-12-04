import { colors, companyTypeLabel, fonts, fontSize, friendlyError, radius, spacing, semantic } from '@betoniq/shared';
import type { MyCompany, MyInvitation } from '@betoniq/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand, Button, Card, Muted, Notice, PhotoHero, Screen } from '@/components/ui';
import { MixerArt } from '@/components/icons';
import { useI18n } from '@/providers/i18n-provider';
import { photos } from '@/lib/photos';
import { requireSupabase } from '@/lib/supabase';
import { useCompany } from '@/providers/company-provider';

function CompanyRow({ company, onPress, busy }: { company: MyCompany; onPress: () => void; busy: boolean }) {
  const { t, locale } = useI18n();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('mobile.selectA11y', { name: company.display_name ?? company.company_name })}
      onPress={onPress}
      disabled={busy}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.rowAccent} />
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle}>{company.display_name ?? company.company_name}</Text>
        <Text style={styles.rowMeta}>
          {t(`roles.${company.role}`)}
          {'\n'}
          {companyTypeLabel(company.company_type, locale)}
        </Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

function InvitationCard({ invitation }: { invitation: MyInvitation }) {
  const { acceptInvitation, declineInvitation } = useCompany();
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState<'accept' | 'decline' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(kind: 'accept' | 'decline') {
    setBusy(kind);
    setError(null);
    try {
      if (kind === 'accept') await acceptInvitation(invitation.membership_id);
      else await declineInvitation(invitation.membership_id);
    } catch (e) {
      setError(friendlyError((e as Error).message, locale));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      <Text style={styles.heading}>{invitation.company_name}</Text>
      <Muted>
        {invitation.invited_by
          ? t('selectCompany.invitedAsBy', { role: t(`roles.${invitation.role}`), by: invitation.invited_by })
          : t('selectCompany.invitedAs', { role: t(`roles.${invitation.role}`) })}
      </Muted>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button label={t('selectCompany.accept')} onPress={() => run('accept')} loading={busy === 'accept'} disabled={busy !== null} />
      <Button label={t('selectCompany.decline')} variant="ghost" onPress={() => run('decline')} loading={busy === 'decline'} disabled={busy !== null} />
    </Card>
  );
}

export default function SelectCompanyScreen() {
  const { companies, invitations, selectCompany, error, loading, refresh } = useCompany();
  const { t, locale } = useI18n();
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
          <Brand subtitle={t('mobile.selectSubtitle')} />
        </PhotoHero>
      }
    >
      {error ? <Notice tone="error">{friendlyError(error, locale)}</Notice> : null}
      {invitations.map((inv) => (
        <InvitationCard key={inv.membership_id} invitation={inv} />
      ))}

      {companies.length > 0 ? (
        <Card>
          <Text style={styles.heading}>{t('mobile.selectTitle')}</Text>
          <Muted>{t('mobile.selectIntro')}</Muted>
          <View style={styles.list}>
            {companies.map((c) => (
              <CompanyRow key={c.company_id} company={c} busy={busyId !== null} onPress={() => choose(c.company_id)} />
            ))}
          </View>
        </Card>
      ) : (
        <Card>
          <MixerArt width={150} />
          <Text style={styles.heading}>{invitations.length > 0 ? t('selectCompany.noCompanyTitle') : t('mobile.welcome')}</Text>
          <Muted>
            {invitations.length > 0
              ? t('mobile.noCompanyWithInvite')
              : t('mobile.noCompanyText')}
          </Muted>
          <Button label={t('mobile.createMine')} onPress={() => router.push('/create-company')} />
          <Button label={t('common.refresh')} variant="secondary" onPress={refresh} loading={loading} />
        </Card>
      )}

      <Button label={t('common.signOutLong')} variant="ghost" onPress={() => requireSupabase().auth.signOut()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: fontSize.lg, fontFamily: fonts.display, color: semantic.text },
  list: { gap: spacing.sm, marginTop: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: semantic.border,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: semantic.surface,
    minHeight: 64,
  },
  rowPressed: { backgroundColor: semantic.surfaceAlt },
  rowAccent: { width: 4, alignSelf: 'stretch', backgroundColor: colors.amber500 },
  rowBody: { flex: 1, paddingVertical: spacing.md, paddingHorizontal: spacing.md, gap: 2 },
  rowTitle: { fontSize: fontSize.md, fontFamily: fonts.display, color: semantic.text },
  rowMeta: { fontSize: fontSize.xs, color: semantic.textMuted },
  chevron: { fontSize: 28, color: semantic.textMuted, paddingHorizontal: spacing.md },
});
