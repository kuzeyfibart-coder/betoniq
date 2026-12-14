import { fonts, fontSize, radius, semantic, spacing } from '@betoniq/shared';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui';

type Props = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  /** Red confirm button for destructive actions (delete). */
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** Confirmation in the app's own colours and buttons (replaces the system alert). */
export function ConfirmDialog({ visible, title, message, confirmLabel, cancelLabel, danger = false, onConfirm, onCancel }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel} accessibilityLabel={cancelLabel}>
        <Pressable style={styles.card} onPress={() => undefined} accessibilityViewIsModal>
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.actions}>
            <Button label={confirmLabel} variant={danger ? 'danger' : 'primary'} onPress={onConfirm} />
            <Button label={cancelLabel} variant="secondary" onPress={onCancel} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(23,33,38,0.82)', justifyContent: 'center', padding: spacing.xl },
  card: {
    backgroundColor: semantic.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: semantic.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: { fontFamily: fonts.display, fontSize: fontSize.lg, color: semantic.text },
  message: { fontFamily: fonts.body, fontSize: fontSize.md, color: semantic.textSoft, lineHeight: 22 },
  actions: { gap: spacing.sm, marginTop: spacing.xs },
});
