import { colors, fonts, fontSize, spacing, semantic } from '@betoniq/shared';
import { Pressable, StyleSheet, Text, View } from 'react-native';

/** A short list of choices (up to ~7) shown as wrapping chips; one is always selected. */
export function ChoiceChips<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label?: string;
  value: T | '';
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.wrap}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.row}>
        {options.map((o) => {
          const on = value === o.value;
          return (
            <Pressable key={o.value} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => onChange(o.value)} style={[styles.chip, on && styles.chipOn]}>
              <Text style={[styles.text, on && styles.textOn]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  label: { fontSize: fontSize.sm, fontFamily: fonts.bodySemibold, color: semantic.text },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: 40, justifyContent: 'center', borderWidth: 1, borderColor: semantic.border, borderRadius: 999, paddingHorizontal: spacing.md, backgroundColor: semantic.surface },
  chipOn: { backgroundColor: colors.amber500, borderColor: colors.amber500 },
  text: { fontFamily: fonts.bodySemibold, fontSize: fontSize.sm, color: semantic.textSoft },
  textOn: { color: colors.graphite950 },
});
