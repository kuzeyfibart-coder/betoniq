import { colors, fonts, fontSize, spacing } from '@betoniq/shared';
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
  label: { fontSize: fontSize.sm, fontFamily: fonts.bodySemibold, color: colors.graphite900 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: 40, justifyContent: 'center', borderWidth: 1, borderColor: colors.concrete300, borderRadius: 999, paddingHorizontal: spacing.md, backgroundColor: colors.white },
  chipOn: { backgroundColor: colors.graphite900, borderColor: colors.graphite900 },
  text: { fontFamily: fonts.bodySemibold, fontSize: fontSize.sm, color: colors.graphite700 },
  textOn: { color: colors.white },
});
