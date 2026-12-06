import { fonts, fontSize, friendlyError, radius, semantic, spacing } from '@betoniq/shared';
import { File } from 'expo-file-system';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Muted, Notice } from '@/components/ui';
import { requireSupabase } from '@/lib/supabase';
import { useCompany } from '@/providers/company-provider';
import { useI18n } from '@/providers/i18n-provider';

type Props = {
  relatedTable: 'samples' | 'nonconformities';
  relatedId: string;
  category: 'photo' | 'nonconformity_evidence';
};

type Photo = { id: string; path: string; url: string | null };

const MAX_PHOTOS = 12;

/** Photos of one record (a sample or a nonconformity): taken with the camera or picked from the gallery. */
export function PhotoSection({ relatedTable, relatedId, category }: Props) {
  const { activeCompany, permissions } = useCompany();
  const { t, locale } = useI18n();
  const companyId = activeCompany?.company_id;
  const canWrite = permissions.has('documents.write');
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Photo | null>(null);

  const load = useCallback(async () => {
    if (!companyId) return;
    const sb = requireSupabase();
    const { data } = await sb
      .from('documents')
      .select('id, storage_path')
      .eq('company_id', companyId)
      .eq('related_table', relatedTable)
      .eq('related_id', relatedId)
      .eq('category', category)
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(MAX_PHOTOS);
    const rows = data ?? [];
    if (rows.length === 0) return setPhotos([]);
    const { data: signed } = await sb.storage.from('documents').createSignedUrls(
      rows.map((r) => r.storage_path),
      3600,
    );
    setPhotos(rows.map((r, i) => ({ id: r.id, path: r.storage_path, url: signed?.[i]?.signedUrl ?? null })));
  }, [companyId, relatedTable, relatedId, category]);

  useEffect(() => {
    void load();
  }, [load]);

  async function pick(source: 'camera' | 'gallery') {
    if (!companyId) return;
    setError(null);
    try {
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) return setError(t('mobile.photoPermission'));
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6 };
      const res = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (res.canceled || !res.assets[0]) return;
      const asset = res.assets[0];
      setBusy(true);
      const mime = asset.mimeType === 'image/png' || asset.mimeType === 'image/webp' ? asset.mimeType : 'image/jpeg';
      const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
      const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const path = `${companyId}/${relatedTable}/${relatedId}/${stamp}.${ext}`;
      const bytes = await new File(asset.uri).bytes();
      const sb = requireSupabase();
      const { error: upError } = await sb.storage.from('documents').upload(path, bytes, { contentType: mime });
      if (upError) throw upError;
      const { error: docError } = await sb.from('documents').insert({
        company_id: companyId,
        bucket: 'documents',
        storage_path: path,
        file_name: `${stamp}.${ext}`,
        mime_type: mime,
        size_bytes: bytes.length,
        category,
        related_table: relatedTable,
        related_id: relatedId,
      });
      if (docError) throw docError;
      await load();
    } catch (e) {
      setError(friendlyError((e as Error).message, locale) || t('mobile.photoError'));
    } finally {
      setBusy(false);
    }
  }

  if (!canWrite && photos.length === 0) return null;
  return (
    <Card>
      <Text style={styles.title}>{t('mobile.photoTitle')}</Text>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {photos.length === 0 ? <Muted>{t('mobile.photoEmpty')}</Muted> : null}
      <View style={styles.grid}>
        {photos.map((p) => (
          <Pressable key={p.id} accessibilityRole="imagebutton" onPress={() => setViewing(p)} style={styles.thumb}>
            {p.url ? <Image source={{ uri: p.url }} style={styles.img} contentFit="cover" /> : null}
          </Pressable>
        ))}
      </View>
      {canWrite && photos.length < MAX_PHOTOS ? (
        <View style={styles.row}>
          <View style={styles.flex}>
            <Button label={t('mobile.photoCamera')} onPress={() => pick('camera')} loading={busy} disabled={busy} />
          </View>
          <View style={styles.flex}>
            <Button label={t('mobile.photoGallery')} variant="secondary" onPress={() => pick('gallery')} disabled={busy} />
          </View>
        </View>
      ) : null}

      <Modal visible={viewing !== null} transparent animationType="fade" onRequestClose={() => setViewing(null)}>
        <Pressable style={styles.backdrop} onPress={() => setViewing(null)} accessibilityLabel={t('mobile.photoClose')}>
          {viewing?.url ? <Image source={{ uri: viewing.url }} style={styles.full} contentFit="contain" /> : null}
          <Text style={styles.close}>{t('mobile.photoClose')}</Text>
        </Pressable>
      </Modal>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.bodySemibold, fontSize: fontSize.sm, color: semantic.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  thumb: { width: '31%', aspectRatio: 1, borderRadius: radius.md, overflow: 'hidden', backgroundColor: semantic.surfaceAlt },
  img: { width: '100%', height: '100%' },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(23,33,38,0.96)', alignItems: 'center', justifyContent: 'center', padding: spacing.md },
  full: { width: '100%', height: '85%' },
  close: { fontFamily: fonts.bodySemibold, fontSize: fontSize.md, color: semantic.highlight, marginTop: spacing.md },
});
