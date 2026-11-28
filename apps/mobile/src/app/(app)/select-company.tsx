import { colors, COMPANY_TYPE_LABELS, fontSize, radius, ROLE_LABELS, spacing } from '@betoniq/shared';
import type { MyCompany } from '@betoniq/shared';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand, Button, Card, Muted, Notice, Screen } from '@/components/ui';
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
          {COMPANY_TYPE_LABELS[company.company_type]} · {ROLE_LABELS[company.role]}
        </Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

export default function SelectCompanyScreen() {
  const { companies, selectCompany, error, loading, refresh } = useCompany();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function choose(companyId: string) {
    setBusyId(companyId);
    await selectCompany(companyId);
    setBusyId(null);
  }

  return (
    <Screen dark>
      <Brand subtitle="Şirket seçimi" />
      {error ? <Notice tone="error">{error}</Notice> : null}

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
          <Text style={styles.heading}>Erişebileceğiniz bir şirket yok</Text>
          <Muted>
            Hesabınız henüz bir şirkete eklenmemiş ya da üyeliğiniz devre dışı bırakılmış olabilir. Lütfen şirket yöneticinizle
            iletişime geçin.
          </Muted>
          <Button label="Yeniden dene" variant="secondary" onPress={refresh} loading={loading} />
        </Card>
      )}

      <Button label="Çıkış yap" variant="ghost" onPress={() => requireSupabase().auth.signOut()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: fontSize.lg, fontWeight: '700', color: colors.graphite900 },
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
  rowTitle: { fontSize: fontSize.md, fontWeight: '700', color: colors.graphite900 },
  rowMeta: { fontSize: fontSize.xs, color: colors.concrete500 },
  chevron: { fontSize: 28, color: colors.concrete400, paddingHorizontal: spacing.md },
});
