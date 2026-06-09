import { useCallback, useEffect, useState } from 'react';
import {
  View, Text, Pressable, StyleSheet, ScrollView, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api, Category } from '@/src/lib/api';
import { colors, spacing, radius, fontSize } from '@/src/lib/theme';
import { SearchBar } from '@/src/components/SearchBar';

type RawQuest = { title: string; description: string; xp: number };
type ItemState = 'pending' | 'accepted' | 'rejected';

export default function InspireScreen() {
  const router = useRouter();
  const [cats, setCats] = useState<Category[]>([]);
  const [cat, setCat] = useState<Category | null>(null);
  const [loading, setLoading] = useState(true);
  const [quests, setQuests] = useState<RawQuest[]>([]);
  const [states, setStates] = useState<ItemState[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [acceptingIdx, setAcceptingIdx] = useState<number | null>(null);
  const [search, setSearch] = useState('');

  const loadCategories = useCallback(async () => {
    try { setCats(await api.categories()); } finally { setLoading(false); }
  }, []);
  useEffect(() => { loadCategories(); }, [loadCategories]);

  const load = async (c: Category) => {
    setCat(c);
    setLoading(true);
    setError(null);
    setQuests([]);
    try {
      const res = await api.inspire(c.id);
      setQuests(res.quests);
      setStates(res.quests.map(() => 'pending'));
    } catch (e: any) {
      setError(e.message);
    } finally { setLoading(false); }
  };

  const accept = async (idx: number) => {
    if (!cat) return;
    setAcceptingIdx(idx);
    try {
      await api.acceptQuest({ ...quests[idx], category_id: cat.id });
      setStates((prev) => prev.map((v, i) => (i === idx ? 'accepted' : v)));
    } catch {} finally { setAcceptingIdx(null); }
  };

  const reject = (idx: number) => {
    setStates((prev) => prev.map((v, i) => (i === idx ? 'rejected' : v)));
  };

  if (!cat) {
    return (
      <View style={s.root} testID="inspire-screen">
        <SafeAreaView style={{ flex: 1 }} edges={['top']}>
          <View style={s.header}>
            <Pressable testID="inspire-back" onPress={() => router.back()} style={s.iconBtn}>
              <Ionicons name="chevron-back" size={24} color={colors.onSurface} />
            </Pressable>
            <Text style={s.title}>Fatti ispirare</Text>
            <View style={{ width: 40 }} />
          </View>
          <ScrollView contentContainerStyle={s.body}>
            <Text style={s.subtitle}>L&apos;IA proporrà missioni per te. Accettale per inserirle nella dashboard.</Text>
            {cats.length > 4 && (
              <SearchBar
                testID="inspire-category-search"
                value={search}
                onChange={setSearch}
                placeholder="Cerca categoria…"
              />
            )}
            {loading ? (
              <ActivityIndicator color={colors.brandPrimary} />
            ) : (
              cats
                .filter((c) => c.label.toLowerCase().includes(search.trim().toLowerCase()))
                .map((c) => (
                <Pressable
                  key={c.id}
                  testID={`inspire-category-${c.slug || c.id}`}
                  onPress={() => load(c)}
                  style={({ pressed }) => [s.row, pressed && { opacity: 0.85 }]}
                >
                  <View style={[s.rowIcon, { backgroundColor: `${c.color}22` }]}>
                    <Ionicons name={c.icon as any} size={22} color={c.color} />
                  </View>
                  <Text style={s.rowName}>{c.label}</Text>
                  <Ionicons name="sparkles" size={20} color={colors.brandPrimary} />
                </Pressable>
              ))
            )}
          </ScrollView>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={s.root} testID="inspire-list-screen">
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={s.header}>
          <Pressable testID="inspire-list-back" onPress={() => { setCat(null); setQuests([]); }} style={s.iconBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.onSurface} />
          </Pressable>
          <Text style={s.title}>Missioni · {cat.label}</Text>
          <Pressable testID="inspire-refresh" onPress={() => load(cat)} style={s.iconBtn}>
            <Ionicons name="refresh" size={20} color={colors.onSurface} />
          </Pressable>
        </View>

        {loading ? (
          <View style={s.centerBox}>
            <ActivityIndicator color={colors.brandPrimary} size="large" />
            <Text style={s.loadingText}>L&apos;IA sta generando le tue missioni…</Text>
          </View>
        ) : error ? (
          <View style={s.centerBox}>
            <Text style={s.errorText}>{error}</Text>
            <Pressable testID="inspire-retry" onPress={() => load(cat)} style={s.retryBtn}>
              <Text style={s.retryText}>Riprova</Text>
            </Pressable>
          </View>
        ) : (
          <ScrollView contentContainerStyle={s.list}>
            <Text style={s.helper}>
              Accetta le missioni che vuoi tenere — appariranno nella dashboard.
            </Text>
            {quests.map((q, idx) => {
              const state = states[idx];
              return (
                <View
                  key={idx}
                  style={[
                    s.questCard,
                    { borderLeftColor: cat.color },
                    state === 'accepted' && { opacity: 0.6, borderColor: colors.success },
                    state === 'rejected' && { opacity: 0.4 },
                  ]}
                  testID={`inspire-quest-${idx}`}
                >
                  <View style={s.questHeader}>
                    <Text style={s.questTitle}>{q.title}</Text>
                    <View style={[s.xpTag, { borderColor: cat.color }]}>
                      <Text style={[s.xpTagText, { color: cat.color }]}>+{q.xp} XP</Text>
                    </View>
                  </View>
                  <Text style={s.questDesc}>{q.description}</Text>
                  {state === 'pending' && (
                    <View style={s.questActions}>
                      <Pressable
                        testID={`inspire-reject-${idx}`}
                        onPress={() => reject(idx)}
                        style={({ pressed }) => [s.rejectBtn, pressed && { opacity: 0.85 }]}
                      >
                        <Ionicons name="close" size={18} color={colors.onSurfaceSecondary} />
                        <Text style={s.rejectText}>Rifiuta</Text>
                      </Pressable>
                      <Pressable
                        testID={`inspire-accept-${idx}`}
                        onPress={() => accept(idx)}
                        disabled={acceptingIdx === idx}
                        style={({ pressed }) => [s.acceptBtn, pressed && { opacity: 0.85 }]}
                      >
                        {acceptingIdx === idx ? (
                          <ActivityIndicator size="small" color={colors.onBrandPrimary} />
                        ) : (
                          <>
                            <Ionicons name="checkmark" size={20} color={colors.onBrandPrimary} />
                            <Text style={s.acceptText}>Accetta</Text>
                          </>
                        )}
                      </Pressable>
                    </View>
                  )}
                  {state === 'accepted' && (
                    <View style={s.statusBox}>
                      <Ionicons name="checkmark-circle" size={18} color={colors.success} />
                      <Text style={[s.statusText, { color: colors.success }]}>Accettata — la trovi nella dashboard</Text>
                    </View>
                  )}
                  {state === 'rejected' && (
                    <View style={s.statusBox}>
                      <Ionicons name="close-circle" size={18} color={colors.onSurfaceTertiary} />
                      <Text style={s.statusText}>Rifiutata</Text>
                    </View>
                  )}
                </View>
              );
            })}
            <View style={{ height: spacing.xl }} />
          </ScrollView>
        )}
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
  title: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: '700' },
  body: { padding: spacing.lg },
  subtitle: { color: colors.onSurfaceTertiary, fontSize: fontSize.base, marginBottom: spacing.lg },
  row: {
    backgroundColor: colors.surfaceSecondary, borderRadius: radius.md,
    padding: spacing.lg, flexDirection: 'row', alignItems: 'center',
    marginBottom: spacing.md, minHeight: 72,
    borderWidth: 1, borderColor: colors.border,
  },
  rowIcon: {
    width: 44, height: 44, borderRadius: radius.md,
    alignItems: 'center', justifyContent: 'center', marginRight: spacing.lg,
  },
  rowName: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: '600', flex: 1 },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
  loadingText: { color: colors.onSurfaceTertiary, marginTop: spacing.lg, fontSize: fontSize.base, textAlign: 'center' },
  errorText: { color: colors.error, fontSize: fontSize.base, textAlign: 'center', marginBottom: spacing.lg },
  retryBtn: {
    backgroundColor: colors.brandPrimary, paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md, borderRadius: radius.md,
  },
  retryText: { color: colors.onBrandPrimary, fontWeight: '700' },
  list: { padding: spacing.lg, paddingBottom: spacing['2xl'] },
  helper: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, marginBottom: spacing.md },
  questCard: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md, padding: spacing.lg,
    marginBottom: spacing.md,
    borderLeftWidth: 4,
    borderTopWidth: 1, borderRightWidth: 1, borderBottomWidth: 1,
    borderTopColor: colors.border, borderRightColor: colors.border, borderBottomColor: colors.border,
  },
  questHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: spacing.sm },
  questTitle: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: '700', flex: 1, marginRight: spacing.md },
  questDesc: { color: colors.onSurfaceSecondary, fontSize: fontSize.base, lineHeight: 20, marginBottom: spacing.md },
  xpTag: { paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.sm, borderWidth: 1 },
  xpTagText: { fontWeight: '700', fontSize: fontSize.sm },
  questActions: { flexDirection: 'row', gap: spacing.sm },
  rejectBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: spacing.xs, paddingVertical: spacing.sm,
    backgroundColor: colors.surfaceTertiary, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border,
  },
  rejectText: { color: colors.onSurfaceSecondary, fontWeight: '700' },
  acceptBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: spacing.xs, paddingVertical: spacing.sm,
    backgroundColor: colors.brandPrimary, borderRadius: radius.md,
  },
  acceptText: { color: colors.onBrandPrimary, fontWeight: '700' },
  statusBox: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  statusText: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, fontWeight: '600' },
});
