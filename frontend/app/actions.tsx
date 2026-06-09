import { View, Text, Pressable, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius, fontSize } from '@/src/lib/theme';

type ActionItem = {
  id: 'quiz' | 'suggest' | 'inspire';
  title: string;
  subtitle: string;
  icon: string;
  highlighted?: boolean;
  route: '/quiz' | '/suggest' | '/inspire';
};

const ACTIONS: ActionItem[] = [
  {
    id: 'quiz',
    title: 'Rispondi alle domande',
    subtitle: 'Aggiungi le tue esperienze al database',
    icon: 'help-circle',
    highlighted: true,
    route: '/quiz',
  },
  {
    id: 'suggest',
    title: 'Suggerisci domande',
    subtitle: 'Aggiungi domande, categorie e sottocategorie',
    icon: 'create',
    route: '/suggest',
  },
  {
    id: 'inspire',
    title: 'Fatti ispirare',
    subtitle: 'Missioni proposte da accettare o rifiutare',
    icon: 'sparkles',
    route: '/inspire',
  },
];

export default function Actions() {
  const router = useRouter();
  return (
    <View style={styles.root} testID="actions-screen">
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={styles.header}>
          <Pressable
            testID="actions-back-button"
            onPress={() => router.back()}
            style={styles.backBtn}
          >
            <Ionicons name="chevron-back" size={24} color={colors.onSurface} />
          </Pressable>
          <Text style={styles.title}>Azioni</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={styles.subtitle}>Cosa vuoi fare ora?</Text>

          {ACTIONS.map((a) => (
            <Pressable
              key={a.id}
              testID={`action-${a.id}-button`}
              onPress={() => router.push(a.route)}
              style={({ pressed }) => [
                styles.card,
                a.highlighted && styles.cardHighlighted,
                pressed && { opacity: 0.85 },
              ]}
            >
              <View
                style={[
                  styles.iconBox,
                  a.highlighted && { backgroundColor: colors.brandPrimary },
                ]}
              >
                <Ionicons
                  name={a.icon as any}
                  size={24}
                  color={a.highlighted ? colors.onBrandPrimary : colors.brandPrimary}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{a.title}</Text>
                <Text style={styles.cardSubtitle}>{a.subtitle}</Text>
              </View>
              <Ionicons name="chevron-forward" size={22} color={colors.onSurfaceTertiary} />
            </Pressable>
          ))}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: radius.pill,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { color: colors.onSurface, fontSize: fontSize.xl, fontWeight: '700' },
  scroll: { padding: spacing.lg, paddingBottom: spacing['2xl'] },
  subtitle: { color: colors.onSurfaceTertiary, fontSize: fontSize.base, marginBottom: spacing.lg },
  card: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
    minHeight: 88,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHighlighted: {
    backgroundColor: colors.brandTertiary,
    borderColor: colors.brandPrimary,
  },
  iconBox: {
    width: 48, height: 48, borderRadius: radius.md,
    backgroundColor: colors.surfaceTertiary,
    alignItems: 'center', justifyContent: 'center',
    marginRight: spacing.lg,
  },
  cardTitle: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: '700' },
  cardSubtitle: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, marginTop: 2 },
});
