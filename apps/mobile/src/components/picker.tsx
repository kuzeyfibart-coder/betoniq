import { colors, fonts, fontSize, radius, semantic, spacing } from '@betoniq/shared';
import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useT } from '@/providers/i18n-provider';

const norm = (s: string) => s.trim().toLocaleLowerCase('tr').replace(/\s+/g, ' ');

type Row =
  | { kind: 'header'; key: string; text: string }
  | { kind: 'option'; key: string; name: string }
  | { kind: 'add'; key: string; name: string }
  | { kind: 'clear'; key: string };

/**
 * A field that opens a full-screen list with search: made for long lists (dozens of customers)
 * where horizontal chips stop working. Typing a name that is not in the list adds it as new.
 */
export function PickerField({
  label,
  value,
  onChange,
  options,
  recent = [],
  title,
  disabled = false,
  disabledHint,
  allowNew = true,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  /** Names shown first (most recently used). */
  recent?: string[];
  title?: string;
  disabled?: boolean;
  disabledHint?: string;
  allowNew?: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');

  const rows = useMemo<Row[]>(() => {
    const nq = norm(q);
    const out: Row[] = [];
    if (value && !nq) out.push({ kind: 'clear', key: 'clear' });
    const exact = options.some((o) => norm(o) === nq);
    if (allowNew && nq && !exact) out.push({ kind: 'add', key: 'add', name: q.trim() });
    if (nq) {
      for (const o of options) if (norm(o).includes(nq)) out.push({ kind: 'option', key: `o:${o}`, name: o });
      return out;
    }
    const recents = recent.filter((r) => options.includes(r)).slice(0, 8);
    if (recents.length) {
      out.push({ kind: 'header', key: 'h-recent', text: t('mobile.pickerRecent') });
      for (const o of recents) out.push({ kind: 'option', key: `r:${o}`, name: o });
      out.push({ kind: 'header', key: 'h-all', text: t('mobile.pickerAll') });
    }
    for (const o of options) out.push({ kind: 'option', key: `o:${o}`, name: o });
    return out;
  }, [q, value, options, recent, allowNew, t]);

  const close = () => {
    setOpen(false);
    setQ('');
  };
  const pick = (v: string) => {
    onChange(v);
    close();
  };

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[styles.input, disabled && styles.inputDisabled]}
      >
        <Text style={[styles.value, !value && styles.placeholder]} numberOfLines={1}>
          {value || (disabled && disabledHint ? disabledHint : t('mobile.pickerPick'))}
        </Text>
        <Text style={styles.chevron}>▾</Text>
      </Pressable>

      <Modal visible={open} animationType="slide" onRequestClose={close}>
        <SafeAreaView style={styles.sheet} edges={['top', 'bottom']}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle} numberOfLines={1}>
              {title ?? label}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t('mobile.pickerClose')} onPress={close} hitSlop={12} style={styles.closeBtn}>
              <Text style={styles.closeText}>{t('mobile.pickerClose')}</Text>
            </Pressable>
          </View>
          <TextInput
            autoFocus
            value={q}
            onChangeText={setQ}
            placeholder={t('mobile.pickerSearch')}
            placeholderTextColor={colors.concrete400}
            autoCapitalize="words"
            autoCorrect={false}
            returnKeyType="done"
            style={styles.search}
          />
          <FlatList
            data={rows}
            keyExtractor={(r) => r.key}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.list}
            ListEmptyComponent={<Text style={styles.empty}>{t('mobile.pickerEmpty')}</Text>}
            renderItem={({ item }) => {
              if (item.kind === 'header') return <Text style={styles.header}>{item.text}</Text>;
              if (item.kind === 'clear')
                return (
                  <Pressable accessibilityRole="button" onPress={() => pick('')} style={styles.row}>
                    <Text style={styles.clearText}>{t('mobile.pickerClear')}</Text>
                  </Pressable>
                );
              if (item.kind === 'add')
                return (
                  <Pressable accessibilityRole="button" onPress={() => pick(item.name)} style={[styles.row, styles.rowAdd]}>
                    <Text style={styles.addText}>{t('mobile.pickerAdd', { name: item.name })}</Text>
                  </Pressable>
                );
              const on = norm(item.name) === norm(value);
              return (
                <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => pick(item.name)} style={[styles.row, on && styles.rowOn]}>
                  <Text style={[styles.rowText, on && styles.rowTextOn]} numberOfLines={2}>
                    {item.name}
                  </Text>
                  {on ? <Text style={styles.tick}>✓</Text> : null}
                </Pressable>
              );
            }}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  label: { fontSize: fontSize.sm, fontFamily: fonts.bodySemibold, color: semantic.text },
  input: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.concrete300,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    backgroundColor: semantic.surface,
  },
  inputDisabled: { backgroundColor: colors.concrete100 },
  value: { flex: 1, fontSize: fontSize.md, fontFamily: fonts.body, color: semantic.text },
  placeholder: { color: colors.concrete400 },
  chevron: { fontSize: fontSize.md, color: colors.concrete500 },
  sheet: { flex: 1, backgroundColor: semantic.background },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm },
  sheetTitle: { flex: 1, fontSize: fontSize.lg, fontFamily: fonts.display, color: semantic.text },
  closeBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm },
  closeText: { fontSize: fontSize.md, fontFamily: fonts.bodySemibold, color: colors.amber600 },
  search: {
    marginHorizontal: spacing.lg,
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.concrete300,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: fontSize.md,
    fontFamily: fonts.body,
    color: semantic.text,
    backgroundColor: semantic.surface,
  },
  list: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxl },
  header: { fontSize: fontSize.xs, fontFamily: fonts.bodySemibold, color: colors.concrete500, textTransform: 'uppercase', marginTop: spacing.md, marginBottom: spacing.xs },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.concrete200,
  },
  rowOn: { backgroundColor: colors.amber100, borderRadius: radius.md },
  rowAdd: { backgroundColor: colors.concrete100, borderRadius: radius.md, marginBottom: spacing.xs },
  rowText: { flex: 1, fontSize: fontSize.md, fontFamily: fonts.bodyMedium, color: semantic.text },
  rowTextOn: { fontFamily: fonts.bodySemibold },
  addText: { fontSize: fontSize.md, fontFamily: fonts.bodySemibold, color: colors.amber600 },
  clearText: { fontSize: fontSize.md, fontFamily: fonts.body, color: colors.danger600 },
  tick: { fontSize: fontSize.md, color: colors.amber600 },
  empty: { paddingVertical: spacing.xl, textAlign: 'center', fontFamily: fonts.body, color: colors.concrete500 },
});
