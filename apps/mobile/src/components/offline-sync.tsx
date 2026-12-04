import { fonts, fontSize, friendlyError, semantic, spacing } from '@betoniq/shared';
import { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Muted } from '@/components/ui';
import { flushQueue, removeJob, retryJob, useOfflineQueue } from '@/lib/offline-queue';
import { useI18n } from '@/providers/i18n-provider';

/** Sends waiting records on start, when the app comes to the front and every 20 seconds. */
export function OfflineSync() {
  useEffect(() => {
    void flushQueue();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void flushQueue();
    });
    const timer = setInterval(() => void flushQueue(), 20_000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);
  return null;
}

/** Panel card: records saved without signal, with the ones the server refused. */
export function PendingSync() {
  const jobs = useOfflineQueue();
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState(false);
  if (jobs.length === 0) return null;
  const waiting = jobs.filter((j) => !j.error).length;

  async function sendNow() {
    setBusy(true);
    try {
      await flushQueue();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <Text style={styles.title}>{waiting > 0 ? t('mobile.offlineTitle', { n: waiting }) : t('mobile.offlineFailedTitle', { n: jobs.length })}</Text>
      <Muted>{waiting > 0 ? t('mobile.offlineText') : t('mobile.offlineFailedText')}</Muted>
      {jobs.map((j) => (
        <View key={j.id} style={styles.job}>
          <Text style={styles.jobLabel}>{j.label}</Text>
          {j.error ? (
            <>
              <Text style={styles.jobError}>{friendlyError(j.error, locale)}</Text>
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Button label={t('mobile.offlineRetry')} variant="secondary" onPress={() => void retryJob(j.id)} />
                </View>
                <View style={styles.flex}>
                  <Button label={t('mobile.offlineDelete')} variant="ghost" onPress={() => void removeJob(j.id)} />
                </View>
              </View>
            </>
          ) : null}
        </View>
      ))}
      {waiting > 0 ? <Button label={t('mobile.offlineSendNow')} onPress={sendNow} loading={busy} disabled={busy} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.display, fontSize: fontSize.lg, color: semantic.text, marginBottom: spacing.xs },
  job: { gap: spacing.xs, paddingVertical: spacing.xs },
  jobLabel: { fontFamily: fonts.bodySemibold, fontSize: fontSize.sm, color: semantic.text },
  jobError: { fontFamily: fonts.body, fontSize: fontSize.sm, color: semantic.danger },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
