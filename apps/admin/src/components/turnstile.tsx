'use client';

import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';

import { useLocale } from './i18n-provider';

type TurnstileApi = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/**
 * Cloudflare Turnstile widget (explicit rendering). Renders only when
 * NEXT_PUBLIC_TURNSTILE_SITE_KEY is set. The token is written to the hidden
 * `cf-turnstile-response` field and verified by Supabase Auth once CAPTCHA
 * is enabled there. Tokens are single-use: pass a new `resetKey` after each
 * submission (e.g. the action state) to get a fresh one.
 */
export function Turnstile({ resetKey }: { resetKey?: unknown }) {
  const container = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const widgetId = useRef<string | null>(null);
  const locale = useLocale();
  const [ready, setReady] = useState(() => typeof window !== 'undefined' && Boolean(window.turnstile));

  useEffect(() => {
    if (!SITE_KEY || !ready || !container.current || !window.turnstile || widgetId.current) return;
    const setToken = (t: string) => {
      if (input.current) input.current.value = t;
    };
    widgetId.current = window.turnstile.render(container.current, {
      sitekey: SITE_KEY,
      language: locale,
      theme: 'light',
      callback: setToken,
      'expired-callback': () => setToken(''),
      'error-callback': () => setToken(''),
    });
    return () => {
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current);
      widgetId.current = null;
    };
  }, [ready, locale]);

  useEffect(() => {
    if (resetKey === undefined || !widgetId.current || !window.turnstile) return;
    // The previous token was consumed by the submission: drop it and solve again.
    if (input.current) input.current.value = '';
    window.turnstile.reset(widgetId.current);
  }, [resetKey]);

  if (!SITE_KEY) return null;
  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={() => setReady(true)}
      />
      <div ref={container} className="min-h-[65px]" />
      <input ref={input} type="hidden" name="cf-turnstile-response" defaultValue="" />
    </>
  );
}
