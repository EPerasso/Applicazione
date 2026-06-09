import { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, Modal, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius, fontSize } from '@/src/lib/theme';

type Props = {
  visible: boolean;
  title: string;
  placeholder: string;
  onClose: () => void;
  onSubmit: (label: string) => Promise<void>;
};

export function AddItemModal({ visible, title, placeholder, onClose, onSubmit }: Props) {
  const [value, setValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!value.trim()) {
      setError('Inserisci un nome');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await onSubmit(value.trim());
      setValue('');
      onClose();
    } catch (e: any) {
      setError(e.message || 'Errore');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet} testID="add-item-modal">
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable testID="add-item-close" onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color={colors.onSurface} />
            </Pressable>
          </View>
          <TextInput
            testID="add-item-input"
            style={styles.input}
            placeholder={placeholder}
            placeholderTextColor={colors.onSurfaceTertiary}
            value={value}
            onChangeText={(t) => { setValue(t); setError(null); }}
            autoFocus
            maxLength={40}
          />
          {error && <Text style={styles.error}>{error}</Text>}
          <Pressable
            testID="add-item-submit"
            onPress={submit}
            disabled={loading}
            style={({ pressed }) => [styles.cta, pressed && { opacity: 0.85 }, loading && { opacity: 0.6 }]}
          >
            {loading ? <ActivityIndicator color={colors.onBrandPrimary} /> : <Text style={styles.ctaText}>Aggiungi</Text>}
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center', padding: spacing.lg,
  },
  sheet: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg, padding: spacing.lg,
    borderWidth: 1, borderColor: colors.border,
  },
  header: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: spacing.lg,
  },
  title: { color: colors.onSurface, fontSize: fontSize.xl, fontWeight: '700' },
  closeBtn: {
    width: 32, height: 32, borderRadius: radius.pill,
    backgroundColor: colors.surfaceTertiary,
    alignItems: 'center', justifyContent: 'center',
  },
  input: {
    backgroundColor: colors.surfaceTertiary, color: colors.onSurface,
    borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    fontSize: fontSize.lg, borderWidth: 1, borderColor: colors.border,
  },
  error: { color: colors.error, marginTop: spacing.sm, fontSize: fontSize.sm },
  cta: {
    backgroundColor: colors.brandPrimary, paddingVertical: spacing.md,
    borderRadius: radius.md, alignItems: 'center', marginTop: spacing.lg,
  },
  ctaText: { color: colors.onBrandPrimary, fontWeight: '700', fontSize: fontSize.lg },
});
