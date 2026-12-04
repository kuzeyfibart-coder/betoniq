'use client';

import { seedDemoData, type DemoSeedClient } from '@betoniq/calculations';
import { useState } from 'react';

import { closeDemoAction, openDemoAction } from '@/app/actions/demo';
import { useT } from '@/components/i18n-provider';
import { Alert, Button, Card } from '@/components/ui';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';

/**
 * "Explore with sample data first": opens the sample company and fills it with about a month of
 * records (about 20 s). The filling runs in the browser with the user's own session, one request at
 * a time, so the progress can be shown and no server time limit applies.
 */
export function DemoOffer() {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function open() {
    setError(null);
    setBusy(true);
    try {
      const sb = createSupabaseBrowserClient();
      const { data: companyId, error: rpcError } = await sb.rpc('create_demo_company');
      if (rpcError || !companyId) throw new Error(rpcError?.message ?? 'demo');
      await seedDemoData(sb as unknown as DemoSeedClient, companyId, (done, total) => setProgress([done, total]));
      await openDemoAction(companyId); // selects the company and redirects to the panel
    } catch (e) {
      // A redirect from the server action is not an error.
      if ((e as { digest?: string }).digest?.startsWith('NEXT_REDIRECT')) throw e;
      setError(t('mobile.demoError'));
      setBusy(false);
      setProgress(null);
    }
  }

  return (
    <Card>
      <h2 className="text-lg font-bold text-ink">{t('mobile.demoOfferTitle')}</h2>
      <p className="mt-1 text-sm text-ink-soft">{t('mobile.demoOfferText')}</p>
      <div className="mt-4 space-y-3">
        {error ? <Alert tone="error">{error}</Alert> : null}
        {busy ? <Alert tone="info">{`${t('mobile.demoLoading')}${progress ? ` ${progress[0]}/${progress[1]}` : ''}`}</Alert> : null}
        <Button type="button" variant="secondary" onClick={open} disabled={busy}>
          {t('mobile.demoOfferButton')}
        </Button>
      </div>
    </Card>
  );
}

/** Banner on the panel while the sample company is active. */
export function DemoBanner({ hasRealCompany }: { hasRealCompany: boolean }) {
  const t = useT();
  const [busy, setBusy] = useState(false);

  return (
    <Card className="mb-6 border-accent-500">
      <h2 className="text-lg font-bold text-ink">{t('mobile.demoBannerTitle')}</h2>
      <p className="mt-1 text-sm text-ink-soft">{t('mobile.demoBannerText')}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        {hasRealCompany ? (
          <a href="/select-company" className="press inline-flex h-10 items-center rounded-lg bg-accent-500 px-4 text-sm font-semibold text-page hover:bg-accent-400">
            {t('mobile.demoBack')}
          </a>
        ) : null}
        <form
          action={async () => {
            setBusy(true);
            await closeDemoAction();
          }}
        >
          <Button type="submit" variant="secondary" disabled={busy}>
            {t('mobile.demoClose')}
          </Button>
        </form>
      </div>
    </Card>
  );
}
