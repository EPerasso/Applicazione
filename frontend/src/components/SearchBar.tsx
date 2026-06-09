import { View, TextInput, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius, fontSize } from '@/src/lib/theme';

type Props = {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  testID?: string;
};

export function SearchBar({ value, onChange, placeholder = 'Cerca…', testID }: Props) {
  return (
    <View style={s.wrap}>
      <Ionicons name="search" size={18} color={colors.onSurfaceTertiary} />
      <TextInput
        testID={testID}
        style={s.input}
        placeholder={placeholder}
        placeholderTextColor={colors.onSurfaceTertiary}
        value={value}
        onChangeText={onChange}
        autoCorrect={false}
        autoCapitalize="none"
      />
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg, paddingVertical: spacing.sm,
    borderWidth: 1, borderColor: colors.border,
    marginBottom: spacing.md,
  },
  input: {
    flex: 1, color: colors.onSurface, fontSize: fontSize.base,
    paddingVertical: 4,
  },
});
