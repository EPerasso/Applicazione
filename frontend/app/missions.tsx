import { useCallback, useState } from 'react';
import {
  View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api, UserPublic, Category, Quest } from '@/src/lib/api';
import { colors, spacing, radius, fontSize } from '@/src/lib/theme';

export default function Missions() {
  const router = useRouter();
  const [user, setUser] = useState<UserPublic | null>(null);
  const [cats, setCats] = useState<Category[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [tab, setTab] = useState<'active' | 'completed'>('active');

  const load = useCallback(async () => {
    const [u, c] = await Promise.all([api.me(), api.categories()]);
    setUser(u); setCats(c);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const complete = async (q: Quest) => {
    setBusy(q.id);
    try { await api.completeQuest(q.id); await load(); } finally { setBusy(null); }
  };
  const remove = async (q: Quest) => {
    setBusy(q.id);
    try { await api.deleteQuest(q.id); await load(); } finally { setBusy(null); }
  };

  if (!user) {
    return <View style={s.centered}><ActivityIndicator color={colors.brandPrimary} /></View>;
  }
  const active = user.quests.filter((q) => q.status === 'active');
  const completed = user.quests.filter((q) => q.status === 'completed');
  const list = tab === 'active' ? active : completed;
  const catById = new Map(cats.map((c) => [c.id, c]));

  return (
    <View style={s.root} testID="missions-screen">
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={s.header}>
          <Pressable testID="missions-back" onPress={() => router.back()} style={s.iconBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.onSurface} />
          </Pressable>
          <Text style={s.title}>Missioni</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={s.tabs}>
          <Pressable
            testID="missions-tab-active"
            onPress={() => setTab('active')}
            style={[s.tab, tab === 'active' && s.tabActive]}
          >
            <Text style={[s.tabText, tab === 'active' && s.tabTextActive]}>Attive · {active.length}</Text>
          </Pressable>
          <Pressable
            testID="missions-tab-completed"
            onPress={() => setTab('completed')}
            style={[s.tab, tab === 'completed' && s.tabActive]}
          >
            <Text style={[s.tabText, tab === 'completed' && s.tabTextActive]}>Completate · {completed.length}</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={s.body}>
          {list.length === 0 ? (
            <View style={s.empty} testID="missions-empty">
              <Ionicons
                name={tab === 'active' ? 'sparkles-outline' : 'trophy-outline'}
                size={36}
                color={colors.onSurfaceTertiary}
              />
              <Text style={s.emptyText}>
                {tab === 'active'
                  ? 'Vai in "Fatti ispirare" per ricevere nuove missioni.'
                  : 'Ancora nessuna missione completata.'}
              </Text>
            </View>
          ) : (
            list.map((q) => {
              const cat = q.category_id ? catById.get(q.category_id) : null;
              return (
                <View key={q.id} style={s.card} testID={`missions-quest-${q.id}`}>
                  <View style={s.cardHeader}>
                    <View style={{ flex: 1 }}>
                      {cat && (
                        <View style={[s.chip, { borderColor: cat.color }]}>
                          <Text style={[s.chipText, { color: cat.color }]}>{cat.label}</Text>
                        </View>
                      )}
                      <Text style={s.cardTitle}>{q.title}</Text>
                    </View>
                    <View style={s.xpTag}>
                      <Text style={s.xpText}>+{q.xp} XP</Text>
                    </View>
                  </View>
                  <Text style={s.cardDesc}>{q.description}</Text>
                  {q.status === 'active' && (
                    <View style={s.actions}>
                      <Pressable
                        testID={`missions-complete-${q.id}`}
                        onPress={() => complete(q)}
                        disabled={busy === q.id}
                        style={({ pressed }) => [s.completeBtn, pressed && { opacity: 0.85 }]}
                      >
                        {busy === q.id ? (
                          <ActivityIndicator size="small" color={colors.onBrandPrimary} />
                        ) : (
                          <>
                            <Ionicons name="checkmark-circle" size={18} color={colors.onBrandPrimary} />
                            <Text style={s.completeText}>Completata</Text>
                          </>
                        )}
                      </Pressable>
                      <Pressable
                        testID={`missions-remove-${q.id}`}
                        onPress={() => remove(q)}
                        style={({ pressed }) => [s.removeBtn, pressed && { opacity: 0.85 }]}
                      >
                        <Ionicons name="trash-outline" size={18} color={colors.onSurfaceTertiary} />
                      </Pressable>
                    </View>
                  )}
                  {q.status === 'completed' && q.completed_at && (
                    <Text style={s.completedAt}>
                      Completata · {new Date(q.completed_at).toLocaleDateString('it-IT')}
                    </Text>
                  )}
                </View>
              );
            })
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
  title: { color: colors.onSurface, fontSize: fontSize.xl, fontWeight: '700' },
  tabs: {
    flexDirection: 'row', backgroundColor: colors.surfaceSecondary,
    marginHorizontal: spacing.lg, borderRadius: radius.pill, padding: 4,
    borderWidth: 1, borderColor: colors.border,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: spacing.sm, borderRadius: radius.pill },
  tabActive: { backgroundColor: colors.brandPrimary },
  tabText: { color: colors.onSurfaceSecondary, fontWeight: '600', fontSize: fontSize.sm },
  tabTextActive: { color: colors.onBrandPrimary, fontWeight: '800' },
  body: { padding: spacing.lg, paddingBottom: spacing['2xl'] },
  empty: {
    alignItems: 'center', padding: spacing['2xl'], gap: spacing.sm,
    borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border,
    borderRadius: radius.md, backgroundColor: colors.surfaceSecondary,
  },
  emptyText: { color: colors.onSurfaceTertiary, fontSize: fontSize.base, textAlign: 'center' },
  card: {
    backgroundColor: colors.surfaceSecondary, borderRadius: radius.md,
    padding: spacing.lg, marginBottom: spacing.sm,
    borderWidth: 1, borderColor: colors.border,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: spacing.sm },
  chip: {
    alignSelf: 'flex-start', paddingHorizontal: spacing.sm, paddingVertical: 2,
    borderRadius: radius.sm, borderWidth: 1, marginBottom: 4,
  },
  chipText: { fontSize: 10, fontWeight: '700' },
  cardTitle: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: '700' },
  cardDesc: { color: colors.onSurfaceSecondary, fontSize: fontSize.sm, lineHeight: 20, marginBottom: spacing.sm },
  xpTag: {
    backgroundColor: colors.brandTertiary, borderColor: colors.brandPrimary, borderWidth: 1,
    paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.sm,
    marginLeft: spacing.sm,
  },
  xpText: { color: colors.brandPrimary, fontSize: 11, fontWeight: '800' },
  actions: { flexDirection: 'row', gap: spacing.sm },
  completeBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 4, backgroundColor: colors.brandPrimary, borderRadius: radius.md,
    paddingVertical: spacing.sm,
  },
  completeText: { color: colors.onBrandPrimary, fontWeight: '700' },
  removeBtn: {
    width: 44, height: 40, borderRadius: radius.md,
    backgroundColor: colors.surfaceTertiary,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border,
  },
  completedAt: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, fontStyle: 'italic' },
});
