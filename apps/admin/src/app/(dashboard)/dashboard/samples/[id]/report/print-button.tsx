'use client';

import { useT } from '@/components/i18n-provider';
import { Icons } from '@/components/icons';
import { Button } from '@/components/ui';

export function PrintButton() {
  const t = useT();
  return (
    <Button type="button" onClick={() => window.print()}>
      <Icons.report width={18} height={18} /> {t('samples.printPdf')}
    </Button>
  );
}
