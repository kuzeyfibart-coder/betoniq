import { fonts, fontSize, friendlyError, semantic, spacing } from '@betoniq/shared';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Button, Card, Muted, Notice } from '@/components/ui';
import { useCompany } from '@/providers/company-provider';
import { useI18n } from '@/providers/i18n-provider';

/** "Explore with sample data first": opens the demo company and fills it (about 20 s). */
export function DemoOffer() {
  const { createDemo } = useCompany();
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function open() {
    setError(null);
    setBusy(true);
    try {
      await createDemo((done, total) => setProgress([done, total]));
    } catch (e) {
      setError(friendlyError((e as Error).message, locale) || t('mobile.demoError'));
      setBusy(false);
      setProgress(null);
    }
  }

  return (
    <Card>
      <Text style={styles.title}>{t('mobile.demoOfferTitle')}</Text>
      <Muted>{t('mobile.demoOfferText')}</Muted>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {busy ? <Notice tone="info">{`${t('mobile.demoLoading')}${progress ? ` ${progress[0]}/${progress[1]}` : ''}`}</Notice> : null}
      <Button label={t('mobile.demoOfferButton')} variant="secondary" onPress={open} loading={busy} disabled={busy} />
    </Card>
  );
}

/** Shown on the Panel while the sample company is active. */
export function DemoBanner() {
  const { companies, activeCompany, selectCompany, closeDemo } = useCompany();
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const real = companies.find((c) => !c.is_demo);

  async function close() {
    setError(null);
    setBusy(true);
    try {
      await closeDemo(t('mobile.demoCloseReason'));
    } catch (e) {
      setError(friendlyError((e as Error).message, locale));
      setBusy(false);
    }
  }

  if (!activeCompany?.is_demo) return null;
  return (
    <Card>
      <Text style={styles.title}>{t('mobile.demoBannerTitle')}</Text>
      <Muted>{t('mobile.demoBannerText')}</Muted>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {real ? <Button label={t('mobile.demoBack')} onPress={() => selectCompany(real.company_id)} disabled={busy} /> : null}
      <Button label={t('mobile.demoClose')} variant="secondary" onPress={close} loading={busy} disabled={busy} />
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.display, fontSize: fontSize.lg, color: semantic.text, marginBottom: spacing.xs },
});
