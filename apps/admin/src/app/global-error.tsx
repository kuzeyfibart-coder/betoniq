'use client';

import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';

/** Last resort: the whole layout failed, so this page brings its own <html> and plain styles. */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="tr">
      <body style={{ margin: 0, minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#212f36', color: '#f7ebd4', fontFamily: 'system-ui, sans-serif', textAlign: 'center', padding: 24 }}>
        <div>
          <h1 style={{ fontSize: 24 }}>Bir şeyler ters gitti</h1>
          <p style={{ color: '#b1abd4', maxWidth: 420 }}>Beklenmeyen bir hata oluştu. Ekibimize haber verildi. Sayfayı yenileyip tekrar deneyin.</p>
        </div>
      </body>
    </html>
  );
}