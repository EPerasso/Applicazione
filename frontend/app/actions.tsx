import { View, Text, Pressable, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, spacing, radius, fontSize } from '@/src/lib/theme';

type FileTab = {
  id: 'quiz' | 'suggest' | 'inspire';
  title: string;
  subtitle: string;
  body: string;
  icon: string;
  accent: string;
  glyph: string;
  route: '/quiz' | '/suggest' | '/inspire';
};

const TABS: FileTab[] = [
  {
    id: 'quiz',
    title: 'Registro delle esperienze',
    subtitle: 'Annota ciò che hai vissuto',
    body: 'Apri il fascicolo, leggi una voce e marca se l\'hai già percorsa nella tua vita.',
    icon: 'book',
    accent: colors.brandPrimary,
    glyph: 'I.',
    route: '/quiz',
  },
  {
    id: 'suggest',
    title: 'Codice del Cronista',
    subtitle: 'Aggiungi pagine al manuale',
    body: 'Proponi nuove voci, sezioni e capitoli. La comunità approverà e farà crescere la biblioteca.',
    icon: 'create',
    accent: colors.accent,
    glyph: 'II.',
    route: '/suggest',
  },
  {
    id: 'inspire',
    title: 'Pergamene del Mentore',
    subtitle: 'Estrai una missione',
    body: 'Un mentore silenzioso ti propone imprese da intraprendere. Accettale per inserirle nelle tue missioni.',
    icon: 'sparkles',
    accent: colors.accentWarm,
    glyph: 'III.',
    route: '/inspire',
  },
];

export default function Schedario() {
  const router = useRouter();
  return (
    <View style={s.root} testID="actions-screen">
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={s.header}>
          <Pressable
            testID="actions-back-button"
            onPress={() => router.back()}
            style={s.iconBtn}
          >
            <Ionicons name="chevron-back" size={24} color={colors.onSurface} />
          </Pressable>
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
            <Ionicons name="library" size={20} color={colors.brandPrimary} />
            <Text style={s.title}>Schedario</Text>
          </View>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={s.scroll}>
          <View style={s.intro}>
            <Text style={s.kicker}>· ARCHIVIO PERSONALE ·</Text>
            <Text style={s.heading}>Scegli il fascicolo da consultare</Text>
            <Text style={s.subhead}>
              Ogni schedario raccoglie pagine della tua storia. Apri quello che senti tuo.
            </Text>
          </View>

          {TABS.map((t) => (
            <Pressable
              key={t.id}
              testID={`action-${t.id}-button`}
              onPress={() => router.push(t.route)}
              style={({ pressed }) => [s.folder, pressed && { opacity: 0.92 }]}
            >
              <LinearGradient
                colors={[t.accent + '33', 'transparent']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <View style={[s.tabStrip, { backgroundColor: t.accent }]}>
                <Text style={s.tabGlyph}>{t.glyph}</Text>
              </View>
              <View style={s.folderInner}>
                <View style={s.folderHead}>
                  <View style={[s.iconWrap, { borderColor: t.accent }]}>
                    <Ionicons name={t.icon as any} size={22} color={t.accent} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.folderTitle}>{t.title}</Text>
                    <Text style={s.folderSub}>{t.subtitle}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={22} color={colors.onSurfaceTertiary} />
                </View>
                <View style={s.divider} />
                <Text style={s.folderBody}>&ldquo;{t.body}&rdquo;</Text>
              </View>
            </Pressable>
          ))}

          <View style={s.footer}>
            <Ionicons name="bookmark-outline" size={14} color={colors.onSurfaceTertiary} />
            <Text style={s.footerText}>
              Tutto ciò che farai qui resterà nel tuo Codice Personale.
            </Text>
          </View>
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
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { color: colors.onSurface, fontSize: fontSize.xl, fontWeight: '800', letterSpacing: 1 },
  scroll: { padding: spacing.lg, paddingBottom: spacing['2xl'] },
  intro: { marginBottom: spacing.xl, alignItems: 'flex-start' },
  kicker: {
    color: colors.brandPrimary, fontSize: 10, letterSpacing: 3,
    fontWeight: '800', marginBottom: spacing.sm,
  },
  heading: {
    color: colors.onSurface, fontSize: fontSize['2xl'], fontWeight: '800', lineHeight: 28,
  },
  subhead: {
    color: colors.onSurfaceTertiary, fontSize: fontSize.base,
    marginTop: spacing.sm, fontStyle: 'italic',
  },
  folder: {
    marginBottom: spacing.lg, borderRadius: radius.md, overflow: 'hidden',
    flexDirection: 'row', minHeight: 140,
    backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border,
  },
  tabStrip: {
    width: 36, alignItems: 'center', justifyContent: 'center',
  },
  tabGlyph: {
    color: '#FFFFFF', fontSize: fontSize.xl, fontWeight: '900',
    letterSpacing: 1, transform: [{ rotate: '-90deg' }],
  },
  folderInner: { flex: 1, padding: spacing.lg, gap: spacing.sm },
  folderHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconWrap: {
    width: 44, height: 44, borderRadius: radius.md, borderWidth: 1.5,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  folderTitle: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: '800' },
  folderSub: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, marginTop: 2 },
  divider: {
    height: 1, backgroundColor: colors.border,
    marginVertical: 4,
  },
  folderBody: {
    color: colors.onSurfaceSecondary, fontSize: fontSize.base,
    fontStyle: 'italic', lineHeight: 20,
  },
  footer: {
    flexDirection: 'row', gap: spacing.xs,
    alignItems: 'center', justifyContent: 'center',
    marginTop: spacing.lg,
  },
  footerText: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, fontStyle: 'italic' },
});
