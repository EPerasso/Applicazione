import { useCallback, useEffect, useState } from 'react';
import {
  View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api, Category } from '@/src/lib/api';
import { colors, spacing, radius, fontSize } from '@/src/lib/theme';

type Sub = { id: string; label: string; is_default: boolean; answered: number };
type HistQ = { id: string; text: string; subcategory_id: string; subcategory_label: string };

export default function CategoryDetail() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [cat, setCat] = useState<Category | null>(null);
  const [subs, setSubs] = useState<Sub[]>([]);
  const [history, setHistory] = useState<HistQ[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'subs' | 'history'>('subs');

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [cats, detail] = await Promise.all([
        api.categories(),
        api.categoryTouched(id as string),
      ]);
      setCat(cats.find((c) => c.id === id) || null);
      setSubs(detail.subcategories);
      setHistory(detail.questions || []);
    } finally { setLoading(false); }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (loading || !cat) {
    return <View style={s.centered}><ActivityIndicator color={colors.brandPrimary} /></View>;
  }

  const total = subs.reduce((acc, sb) => acc + sb.answered, 0);

  return (
    <View style={s.root} testID="category-detail-screen">
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={s.header}>
          <Pressable testID="cat-detail-back" onPress={() => router.back()} style={s.iconBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.onSurface} />
          </Pressable>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <View style={[s.headerChip, { borderColor: cat.color }]}>
              <Ionicons name={cat.icon as any} size={14} color={cat.color} />
              <Text style={[s.headerLabel, { color: cat.color }]}>{cat.label}</Text>
            </View>
          </View>
          <View style={{ width: 40 }} />
        </View>

        <View style={s.summaryRow}>
          <View style={s.summaryCard}>
            <Text style={s.summaryValue}>{total}</Text>
            <Text style={s.summaryLabel}>Domande risposte</Text>
          </View>
          <View style={s.summaryCard}>
            <Text style={[s.summaryValue, { color: cat.color }]}>{subs.length}</Text>
            <Text style={s.summaryLabel}>Sottocategorie esplorate</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={s.body}>
          <View style={s.tabs}>
            <Pressable
              testID="cat-detail-tab-subs"
              onPress={() => setTab('subs')}
              style={[s.tab, tab === 'subs' && s.tabActive]}
            >
              <Text style={[s.tabText, tab === 'subs' && s.tabTextActive]}>Sottocategorie</Text>
            </Pressable>
            <Pressable
              testID="cat-detail-tab-history"
              onPress={() => setTab('history')}
              style={[s.tab, tab === 'history' && s.tabActive]}
            >
              <Text style={[s.tabText, tab === 'history' && s.tabTextActive]}>Cronologia · {history.length}</Text>
            </Pressable>
          </View>

          {tab === 'subs' ? (
            subs.length === 0 ? (
              <View style={s.empty}>
                <Ionicons name="leaf-outline" size={32} color={colors.onSurfaceTertiary} />
                <Text style={s.emptyText}>
                  Ancora nessuna domanda risposta in questa categoria.
                </Text>
                <Pressable
                  testID="cat-detail-start"
                  onPress={() => router.push('/quiz')}
                  style={s.startBtn}
                >
                  <Text style={s.startText}>Inizia ora</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <Text style={s.sectionTitle}>Le tue sottocategorie</Text>
                {subs.map((sb) => (
                  <View
                    key={sb.id}
                    style={s.subRow}
                    testID={`cat-detail-sub-${sb.id}`}
                  >
                    <View style={[s.subDot, { backgroundColor: cat.color }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={s.subName}>{sb.label}</Text>
                      <Text style={s.subMeta}>{sb.answered} domande risposte</Text>
                    </View>
                    <Text style={[s.subCount, { color: cat.color }]}>{sb.answered}</Text>
                  </View>
                ))}
              </>
            )
          ) : (
            history.length === 0 ? (
              <View style={s.empty}>
                <Ionicons name="time-outline" size={32} color={colors.onSurfaceTertiary} />
                <Text style={s.emptyText}>Nessuna domanda in cronologia.</Text>
              </View>
            ) : (
              <>
                <Text style={s.sectionTitle}>Domande risposte</Text>
                {history.map((q) => (
                  <View
                    key={q.id}
                    style={s.histRow}
                    testID={`cat-detail-hist-${q.id}`}
                  >
                    <View style={[s.histPill, { borderColor: cat.color }]}>
                      <Text style={[s.histPillText, { color: cat.color }]}>{q.subcategory_label}</Text>
                    </View>
                    <Text style={s.histText}>{q.text}</Text>
                  </View>
                ))}
              </>
            )
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
  },
  iconBtn: {
    width: 40, height: 40, borderRadius: radius.pill,
    backgroundColor: colors.surfaceSecondary, alignItems: 'center', justifyContent: 'center',
  },
  headerChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.pill,
    borderWidth: 1.5, backgroundColor: colors.surfaceSecondary,
  },
  headerLabel: { fontWeight: '800', fontSize: fontSize.base },
  summaryRow: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.lg, marginBottom: spacing.md },
  summaryCard: {
    flex: 1, backgroundColor: colors.surfaceSecondary, borderRadius: radius.md,
    padding: spacing.lg, alignItems: 'center', borderWidth: 1, borderColor: colors.border,
  },
  summaryValue: { color: colors.brandPrimary, fontSize: fontSize['2xl'], fontWeight: '800' },
  summaryLabel: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, marginTop: 2, textAlign: 'center' },
  body: { padding: spacing.lg, paddingBottom: spacing['2xl'] },
  sectionTitle: {
    color: colors.onSurfaceSecondary, fontSize: fontSize.sm,
    fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase',
    marginBottom: spacing.sm,
  },
  subRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: colors.surfaceSecondary, borderRadius: radius.md,
    padding: spacing.md, marginBottom: spacing.sm,
    borderWidth: 1, borderColor: colors.border, gap: spacing.md,
  },
  subDot: { width: 10, height: 10, borderRadius: 5 },
  subName: { color: colors.onSurface, fontSize: fontSize.base, fontWeight: '600' },
  subMeta: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, marginTop: 2 },
  subCount: { fontSize: fontSize.xl, fontWeight: '800' },
  empty: {
    alignItems: 'center', padding: spacing['2xl'], gap: spacing.md,
    backgroundColor: colors.surfaceSecondary, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed',
  },
  emptyText: { color: colors.onSurfaceTertiary, fontSize: fontSize.base, textAlign: 'center' },
  startBtn: {
    backgroundColor: colors.brandPrimary, paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md, borderRadius: radius.md,
  },
  startText: { color: colors.onBrandPrimary, fontWeight: '700' },
  tabs: {
    flexDirection: 'row', backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.pill, padding: 4, marginBottom: spacing.md,
    borderWidth: 1, borderColor: colors.border,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: spacing.sm, borderRadius: radius.pill },
  tabActive: { backgroundColor: colors.brandPrimary },
  tabText: { color: colors.onSurfaceSecondary, fontWeight: '600', fontSize: fontSize.sm },
  tabTextActive: { color: colors.onBrandPrimary, fontWeight: '800' },
  histRow: {
    backgroundColor: colors.surfaceSecondary, borderRadius: radius.md,
    padding: spacing.md, marginBottom: spacing.sm,
    borderWidth: 1, borderColor: colors.border,
  },
  histPill: {
    alignSelf: 'flex-start', paddingHorizontal: spacing.sm, paddingVertical: 2,
    borderRadius: radius.sm, borderWidth: 1, marginBottom: spacing.xs,
  },
  histPillText: { fontSize: 10, fontWeight: '700' },
  histText: { color: colors.onSurface, fontSize: fontSize.base, lineHeight: 20 },
});
