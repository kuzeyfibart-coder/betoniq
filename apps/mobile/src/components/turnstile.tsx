import { colors, fontSize } from '@betoniq/shared';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useT } from '@/providers/i18n-provider';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

const SITE_KEY = process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY?.trim() || null;
/** Must be one of the widget's hostnames in Cloudflare (the page is loaded "as" this origin). */
const BASE_URL = 'https://betoniq.kuzeyfibart.com';

/** True when bot protection is configured for this build. */
export const turnstileEnabled = SITE_KEY !== null;

function page(siteKey: string): string {
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;padding:0;background:transparent;display:flex;justify-content:center}</style>
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onTurnstileLoad&render=explicit" async defer></script>
<script>
function send(m){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify(m));}
function onTurnstileLoad(){
  turnstile.render('#w',{sitekey:${JSON.stringify(siteKey)},language:'tr',theme:'light',
    callback:function(t){send({type:'token',token:t});},
    'expired-callback':function(){send({type:'expired'});},
    'error-callback':function(){send({type:'error'});}});
}
</script></head><body><div id="w"></div></body></html>`;
}

/**
 * Cloudflare Turnstile for React Native (rendered in a WebView). Calls
 * `onToken` with a single-use token, or null when it expires/fails. To get a
 * new token after a submission, change the component's `key`.
 */
export function Turnstile({ onToken }: { onToken: (token: string | null) => void }) {
  const t = useT();
  const html = useMemo(() => (SITE_KEY ? page(SITE_KEY) : ''), []);
  if (!SITE_KEY) return null;

  function onMessage(event: WebViewMessageEvent) {
    try {
      const msg = JSON.parse(event.nativeEvent.data) as { type: string; token?: string };
      onToken(msg.type === 'token' && msg.token ? msg.token : null);
    } catch {
      onToken(null);
    }
  }

  return (
    <View style={styles.wrap} accessibilityLabel={t('mobile.captchaA11y')}>
      <WebView
        source={{ html, baseUrl: BASE_URL }}
        originWhitelist={['*']}
        onMessage={onMessage}
        javaScriptEnabled
        scrollEnabled={false}
        style={styles.webview}
        setSupportMultipleWindows={false}
      />
      <Text style={styles.hint}>{t('auth.captchaAuto')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  webview: { height: 70, backgroundColor: 'transparent' },
  hint: { fontSize: fontSize.xs, color: colors.concrete500, textAlign: 'center' },
});
