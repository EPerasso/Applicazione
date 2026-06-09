import { View, Text, Pressable, StyleSheet, ScrollView, BackHandler, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, PALETTES } from '@/src/lib/themeProvider';
import { colors, spacing, radius, fontSize } from '@/src/lib/theme';
import { api } from '@/src/lib/api';

export default function Settings() {
  const router = useRouter();
  const { palette, setPaletteId } = useTheme();

  const exitApp = () => {
    if (Platform.OS === 'android') {
      BackHandler.exitApp();
    } else {
      // iOS doesn't allow programmatic exit — log out and bounce to auth as a soft close
      api.logout().finally(() => router.replace('/auth'));
    }
  };

  return (
    <View style={s.root} testID="settings-screen">
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={s.header}>
          <Pressable testID="settings-back" onPress={() => router.back()} style={s.iconBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.onSurface} />
          </Pressable>
          <Text style={s.title}>Impostazioni</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={s.body}>
          {/* Theme picker */}
          <Text style={s.sectionTitle}>Tema</Text>
          <Text style={s.help}>L&apos;applicazione si ricaricherà per applicare il tema completamente.</Text>
          <View style={s.paletteGrid}>
            {PALETTES.map((p) => (
              <Pressable
                key={p.id}
                testID={`settings-palette-${p.id}`}
                onPress={() => setPaletteId(p.id)}
                style={[s.paletteCard, palette.id === p.id && s.paletteSelected]}
              >
                <View style={s.paletteSwatchRow}>
                  <View style={[s.dot, { backgroundColor: p.gradientHero[0] }]} />
                  <View style={[s.dot, { backgroundColor: p.gradientHero[1] }]} />
                  <View style={[s.dot, { backgroundColor: p.accent }]} />
                </View>
                <Text style={s.paletteName}>{p.label}</Text>
                {palette.id === p.id && (
                  <Ionicons
                    name="checkmark-circle"
                    size={20}
                    color={colors.brandPrimary}
                    style={s.paletteCheck}
                  />
                )}
              </Pressable>
            ))}
          </View>

          {/* Actions */}
          <Text style={[s.sectionTitle, { marginTop: spacing.xl }]}>Altro</Text>

          <Pressable
            testID="settings-edit-profile"
            onPress={() => router.push('/onboarding')}
            style={({ pressed }) => [s.actionRow, pressed && { opacity: 0.85 }]}
          >
            <View style={[s.actionIcon, { backgroundColor: `${colors.brandPrimary}22` }]}>
              <Ionicons name="person-circle-outline" size={22} color={colors.brandPrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.actionTitle}>Modifica scheda personaggio</Text>
              <Text style={s.actionSub}>Aggiorna età, hobby e altro</Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color={colors.onSurfaceTertiary} />
          </Pressable>

          <Pressable
            testID="settings-credits"
            onPress={() => router.push('/credits')}
            style={({ pressed }) => [s.actionRow, pressed && { opacity: 0.85 }]}
          >
            <View style={[s.actionIcon, { backgroundColor: `${colors.accent}22` }]}>
              <Ionicons name="information-circle-outline" size={22} color={colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.actionTitle}>Crediti</Text>
              <Text style={s.actionSub}>Informazioni sull&apos;app</Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color={colors.onSurfaceTertiary} />
          </Pressable>

          <Pressable
            testID="settings-exit"
            onPress={exitApp}
            style={({ pressed }) => [s.actionRow, pressed && { opacity: 0.85 }]}
          >
            <View style={[s.actionIcon, { backgroundColor: `${colors.error}22` }]}>
              <Ionicons name="exit-outline" size={22} color={colors.error} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.actionTitle, { color: colors.error }]}>Esci dall&apos;app</Text>
              <Text style={s.actionSub}>Chiude l&apos;applicazione</Text>
            </View>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
  },
  iconBtn: {
    width: 40, height: 40, borderRadius: radius.pill,
    backgroundColor: colors.surfaceSecondary, alignItems: 'center', justifyContent: 'center',
  },
  title: { color: colors.onSurface, fontSize: fontSize.xl, fontWeight: '700' },
  body: { padding: spacing.lg },
  sectionTitle: {
    color: colors.onSurfaceSecondary, fontSize: fontSize.sm,
    fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase',
    marginBottom: spacing.sm,
  },
  help: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, marginBottom: spacing.md },
  paletteGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  paletteCard: {
    flexBasis: '47%', flexGrow: 1,
    backgroundColor: colors.surfaceSecondary, borderRadius: radius.md,
    padding: spacing.md, borderWidth: 1.5, borderColor: colors.border,
    minHeight: 96, position: 'relative',
  },
  paletteSelected: { borderColor: colors.brandPrimary, backgroundColor: colors.brandTertiary },
  paletteSwatchRow: { flexDirection: 'row', gap: 6, marginBottom: spacing.sm },
  dot: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: '#FFFFFF22' },
  paletteName: { color: colors.onSurface, fontSize: fontSize.base, fontWeight: '700' },
  paletteCheck: { position: 'absolute', top: 8, right: 8 },
  actionRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: colors.surfaceSecondary, borderRadius: radius.md,
    padding: spacing.lg, marginBottom: spacing.sm,
    borderWidth: 1, borderColor: colors.border, gap: spacing.md,
  },
  actionIcon: {
    width: 40, height: 40, borderRadius: radius.md,
    alignItems: 'center', justifyContent: 'center',
  },
  actionTitle: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: '700' },
  actionSub: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, marginTop: 2 },
});
