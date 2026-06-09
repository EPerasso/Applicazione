import { useCallback, useState } from 'react';
import {
  View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { api, UserPublic, Category, Quest, BadgeMeta } from '@/src/lib/api';
import { colors, spacing, radius, fontSize } from '@/src/lib/theme';
import { Avatar } from '@/src/components/Avatar';

function xpProgress(totalXp: number, level: number) {
  let consumed = 0;
  for (let l = 1; l < level; l++) consumed += l * 100;
  const inLevel = Math.max(0, totalXp - consumed);
  const needed = level * 100;
  return { inLevel, needed, ratio: Math.min(1, inLevel / needed) };
}

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState<UserPublic | null>(null);
  const [cats, setCats] = useState<Category[]>([]);
  const [badgesMeta, setBadgesMeta] = useState<BadgeMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [completing, setCompleting] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [u, c, b] = await Promise.all([api.me(), api.categories(), api.badgesCatalog()]);
      setUser(u);
      setCats(c);
      setBadgesMeta(b);
    } catch {
      router.replace('/auth');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [router]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const logout = async () => {
    await api.logout();
    router.replace('/auth');
  };

  const completeQuest = async (q: Quest) => {
    setCompleting(q.id);
    try {
      await api.completeQuest(q.id);
      await load();
    } catch {} finally { setCompleting(null); }
  };

  const removeQuest = async (q: Quest) => {
    setCompleting(q.id);
    try {
      await api.deleteQuest(q.id);
      await load();
    } catch {} finally { setCompleting(null); }
  };

  if (loading || !user) {
    return <View style={styles.centered}><ActivityIndicator color={colors.brandPrimary} /></View>;
  }

  const progress = xpProgress(user.total_xp, user.level);
  const activeQuests = user.quests.filter((q) => q.status === 'active');
  const completedCount = user.quests.filter((q) => q.status === 'completed').length;

  const catById = new Map(cats.map((c) => [c.id, c]));
  const totalExperiences = Object.values(user.stats).reduce((acc, s) => acc + (s.experiences || 0), 0);

  return (
    <View style={styles.root} testID="dashboard-screen">
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => { setRefreshing(true); load(); }}
              tintColor={colors.brandPrimary}
            />
          }
        >
          {/* Header */}
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.hello}>Ciao avventuriero,</Text>
              <Text style={styles.name} testID="dashboard-user-name">{user.name}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Pressable
                testID="dashboard-share-button"
                onPress={() => router.push('/share')}
                style={styles.iconBtn}
              >
                <Ionicons name="share-social-outline" size={22} color={colors.onSurfaceTertiary} />
              </Pressable>
              <Pressable testID="dashboard-logout-button" onPress={logout} style={styles.iconBtn}>
                <Ionicons name="log-out-outline" size={22} color={colors.onSurfaceTertiary} />
              </Pressable>
            </View>
          </View>

          {/* Hero Card with gradient */}
          <Pressable
            testID="dashboard-hero-card"
            onPress={() => router.push('/avatar')}
            style={({ pressed }) => [styles.heroCard, pressed && { opacity: 0.95 }]}
          >
            <LinearGradient
              colors={colors.gradientHero}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.heroRow}>
              <View style={styles.avatarBox}>
                <Avatar config={user.avatar} size={96} />
                <View style={styles.editBadge}>
                  <Ionicons name="pencil" size={12} color={colors.onBrandPrimary} />
                </View>
              </View>
              <View style={styles.heroInfo}>
                <Text style={styles.heroLabel}>LIVELLO</Text>
                <Text style={styles.heroLevel} testID="dashboard-level">{user.level}</Text>
                <Text style={styles.heroXp} testID="dashboard-total-xp">{user.total_xp} XP totali</Text>
              </View>
              {user.streak.current > 0 && (
                <View style={styles.streakPill} testID="dashboard-streak">
                  <Ionicons name="flame" size={14} color="#FFFFFF" />
                  <Text style={styles.streakText}>{user.streak.current}</Text>
                </View>
              )}
            </View>
            <View style={styles.heroFooter}>
              <View style={styles.xpBarTrack}>
                <View style={[styles.xpBarFill, { width: `${progress.ratio * 100}%` }]} />
              </View>
              <Text style={styles.heroXpHint}>
                {progress.inLevel}/{progress.needed} verso Liv. {user.level + 1}
              </Text>
            </View>
          </Pressable>

          {/* Quick stats */}
          <View style={styles.quickRow}>
            <View style={styles.quickCard}>
              <Text style={styles.quickValue}>{totalExperiences}</Text>
              <Text style={styles.quickLabel}>Esperienze fatte</Text>
            </View>
            <View style={styles.quickCard}>
              <Text style={[styles.quickValue, { color: colors.accent }]}>{activeQuests.length}</Text>
              <Text style={styles.quickLabel}>Missioni attive</Text>
            </View>
            <View style={styles.quickCard}>
              <Text style={[styles.quickValue, { color: colors.success }]}>{completedCount}</Text>
              <Text style={styles.quickLabel}>Completate</Text>
            </View>
          </View>

          {/* Badges row */}
          {badgesMeta.length > 0 && (
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Badge</Text>
              <Text style={styles.sectionMeta}>{user.badges.length}/{badgesMeta.length}</Text>
            </View>
          )}
          {badgesMeta.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.badgesScroll}
              style={{ marginBottom: spacing.lg, maxHeight: 110 }}
              testID="dashboard-badges-row"
            >
              {badgesMeta.map((b) => {
                const earned = user.badges.includes(b.id);
                return (
                  <View
                    key={b.id}
                    style={[styles.badgeCard, earned ? styles.badgeEarned : styles.badgeLocked]}
                    testID={`dashboard-badge-${b.id}`}
                  >
                    <Ionicons
                      name={b.icon as any}
                      size={22}
                      color={earned ? colors.brandPrimary : colors.onSurfaceTertiary}
                    />
                    <Text
                      style={[styles.badgeName, earned && { color: colors.brandPrimary }]}
                      numberOfLines={2}
                    >
                      {b.label}
                    </Text>
                  </View>
                );
              })}
            </ScrollView>
          )}

          {/* Missions section */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Missioni attive</Text>
          </View>
          {activeQuests.length === 0 ? (
            <View style={styles.emptyMissions} testID="dashboard-no-missions">
              <Ionicons name="sparkles-outline" size={28} color={colors.onSurfaceTertiary} />
              <Text style={styles.emptyText}>
                Vai in &quot;Fatti ispirare&quot; per ricevere missioni dall&apos;IA.
              </Text>
            </View>
          ) : (
            activeQuests.map((q) => {
              const cat = q.category_id ? catById.get(q.category_id) : null;
              return (
                <View key={q.id} style={styles.questCard} testID={`dashboard-quest-${q.id}`}>
                  <View style={styles.questHeader}>
                    <View style={{ flex: 1 }}>
                      {cat && (
                        <View style={[styles.catChip, { borderColor: cat.color }]}>
                          <Text style={[styles.catChipText, { color: cat.color }]}>{cat.label}</Text>
                        </View>
                      )}
                      <Text style={styles.questTitle}>{q.title}</Text>
                    </View>
                    <View style={styles.xpTag}>
                      <Text style={styles.xpTagText}>+{q.xp} XP</Text>
                    </View>
                  </View>
                  <Text style={styles.questDesc}>{q.description}</Text>
                  <View style={styles.questActions}>
                    <Pressable
                      testID={`dashboard-quest-complete-${q.id}`}
                      onPress={() => completeQuest(q)}
                      disabled={completing === q.id}
                      style={({ pressed }) => [styles.completeBtn, pressed && { opacity: 0.85 }]}
                    >
                      {completing === q.id ? (
                        <ActivityIndicator color={colors.onBrandPrimary} size="small" />
                      ) : (
                        <>
                          <Ionicons name="checkmark-circle" size={18} color={colors.onBrandPrimary} />
                          <Text style={styles.completeText}>Completata</Text>
                        </>
                      )}
                    </Pressable>
                    <Pressable
                      testID={`dashboard-quest-remove-${q.id}`}
                      onPress={() => removeQuest(q)}
                      style={({ pressed }) => [styles.removeBtn, pressed && { opacity: 0.85 }]}
                    >
                      <Ionicons name="trash-outline" size={18} color={colors.onSurfaceTertiary} />
                    </Pressable>
                  </View>
                </View>
              );
            })
          )}

          {/* Stats per category */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Esperienze per categoria</Text>
          </View>
          {cats.map((cat) => {
            const stat = user.stats[cat.id] || { experiences: 0, answered: 0, xp: 0 };
            const catLevel = Math.max(1, Math.floor((stat.xp || 0) / 100) + 1);
            const within = (stat.xp || 0) - (catLevel - 1) * 100;
            const ratio = Math.min(1, within / 100);
            return (
              <View key={cat.id} style={styles.statCard} testID={`stat-card-${cat.slug || cat.id}`}>
                <View style={[styles.statIcon, { backgroundColor: `${cat.color}22` }]}>
                  <Ionicons name={cat.icon as any} size={22} color={cat.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.statHeader}>
                    <Text style={styles.statName}>{cat.label}</Text>
                    <Text style={[styles.statLevel, { color: cat.color }]}>Lv. {catLevel}</Text>
                  </View>
                  <Text style={styles.statMetaText}>
                    {stat.experiences || 0} esperienze • {stat.xp || 0} XP
                  </Text>
                  <View style={styles.statXpTrack}>
                    <View style={[styles.statXpFill, { width: `${ratio * 100}%`, backgroundColor: cat.color }]} />
                  </View>
                </View>
              </View>
            );
          })}

          <View style={{ height: 110 }} />
        </ScrollView>
      </SafeAreaView>

      {/* Sticky CTA */}
      <SafeAreaView edges={['bottom']} style={styles.ctaWrap}>
        <Pressable
          testID="dashboard-actions-button"
          onPress={() => router.push('/actions')}
          style={({ pressed }) => [styles.ctaShadow, pressed && { opacity: 0.9 }]}
        >
          <LinearGradient
            colors={colors.gradientCta}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={styles.cta}
          >
            <Ionicons name="flash" size={20} color={colors.onBrandPrimary} />
            <Text style={styles.ctaText}>Azioni</Text>
          </LinearGradient>
        </Pressable>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  scroll: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.lg },
  hello: { color: colors.onSurfaceTertiary, fontSize: fontSize.base },
  name: { color: colors.onSurface, fontSize: fontSize['2xl'], fontWeight: '700' },
  iconBtn: {
    width: 40, height: 40, borderRadius: radius.pill,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center', justifyContent: 'center',
  },
  heroCard: {
    borderRadius: radius.lg, overflow: 'hidden',
    padding: spacing.lg, marginBottom: spacing.lg,
    minHeight: 170,
  },
  heroRow: { flexDirection: 'row', alignItems: 'center' },
  avatarBox: { position: 'relative', marginRight: spacing.lg },
  editBadge: {
    position: 'absolute', bottom: -2, right: -2,
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: colors.brandPrimary,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#0E0C1A',
  },
  streakPill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(0,0,0,0.35)',
    paddingHorizontal: spacing.sm, paddingVertical: 4,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  streakText: { color: '#FFFFFF', fontSize: fontSize.sm, fontWeight: '800' },
  heroInfo: { flex: 1 },
  heroLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 11, letterSpacing: 1.5, fontWeight: '700' },
  heroLevel: { color: '#FFFFFF', fontSize: 44, fontWeight: '800', lineHeight: 48 },
  heroXp: { color: 'rgba(255,255,255,0.9)', fontSize: fontSize.base, marginTop: 2, fontWeight: '600' },
  heroFooter: { marginTop: spacing.md },
  xpBarTrack: {
    height: 8, backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: radius.pill, overflow: 'hidden',
  },
  xpBarFill: { height: '100%', backgroundColor: '#FFFFFF', borderRadius: radius.pill },
  heroXpHint: { color: 'rgba(255,255,255,0.85)', fontSize: 11, marginTop: 4, fontWeight: '600' },
  quickRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg },
  quickCard: {
    flex: 1, backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md, padding: spacing.md,
    alignItems: 'center', borderWidth: 1, borderColor: colors.border,
  },
  quickValue: { color: colors.brandPrimary, fontSize: fontSize['2xl'], fontWeight: '800' },
  quickLabel: { color: colors.onSurfaceTertiary, fontSize: 11, marginTop: 2, textAlign: 'center' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md, marginTop: spacing.sm },
  sectionTitle: {
    color: colors.onSurfaceSecondary, fontSize: fontSize.sm,
    fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase',
  },
  sectionMeta: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, fontWeight: '700' },
  badgesScroll: { gap: spacing.sm, paddingHorizontal: 0 },
  badgeCard: {
    width: 92, height: 92, borderRadius: radius.md,
    padding: spacing.sm, alignItems: 'center', justifyContent: 'center',
    gap: 4, borderWidth: 1.5, marginRight: spacing.sm,
  },
  badgeEarned: {
    backgroundColor: colors.brandTertiary,
    borderColor: colors.brandPrimary,
  },
  badgeLocked: {
    backgroundColor: colors.surfaceSecondary,
    borderColor: colors.border,
    opacity: 0.6,
  },
  badgeName: {
    color: colors.onSurfaceTertiary, fontSize: 11,
    fontWeight: '700', textAlign: 'center',
  },
  emptyMissions: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md, padding: spacing.lg,
    alignItems: 'center', borderWidth: 1, borderColor: colors.border,
    borderStyle: 'dashed', marginBottom: spacing.lg, gap: spacing.sm,
  },
  emptyText: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, textAlign: 'center' },
  questCard: {
    backgroundColor: colors.surfaceSecondary, borderRadius: radius.md,
    padding: spacing.md, marginBottom: spacing.sm,
    borderWidth: 1, borderColor: colors.border,
  },
  questHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: spacing.sm },
  catChip: {
    alignSelf: 'flex-start', paddingHorizontal: spacing.sm, paddingVertical: 2,
    borderRadius: radius.sm, borderWidth: 1, marginBottom: 4,
  },
  catChipText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  questTitle: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: '700' },
  questDesc: { color: colors.onSurfaceSecondary, fontSize: fontSize.sm, lineHeight: 20, marginBottom: spacing.sm },
  xpTag: {
    backgroundColor: colors.brandTertiary, borderColor: colors.brandPrimary,
    borderWidth: 1, paddingHorizontal: spacing.sm, paddingVertical: 4,
    borderRadius: radius.sm, marginLeft: spacing.sm,
  },
  xpTagText: { color: colors.brandPrimary, fontSize: 11, fontWeight: '800' },
  questActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  completeBtn: {
    flex: 1, backgroundColor: colors.brandPrimary,
    borderRadius: radius.md, paddingVertical: spacing.sm,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs,
  },
  completeText: { color: colors.onBrandPrimary, fontWeight: '700', fontSize: fontSize.base },
  removeBtn: {
    width: 44, height: 40, borderRadius: radius.md,
    backgroundColor: colors.surfaceTertiary,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border,
  },
  statCard: {
    backgroundColor: colors.surfaceSecondary, borderRadius: radius.md,
    padding: spacing.md, flexDirection: 'row', alignItems: 'center',
    marginBottom: spacing.sm, borderWidth: 1, borderColor: colors.border,
  },
  statIcon: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
  statHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statName: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: '600' },
  statLevel: { fontSize: fontSize.sm, fontWeight: '700' },
  statMetaText: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, marginTop: 2 },
  statXpTrack: { height: 4, backgroundColor: colors.surface, borderRadius: radius.pill, marginTop: 8, overflow: 'hidden' },
  statXpFill: { height: '100%', borderRadius: radius.pill },
  ctaWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.lg },
  ctaShadow: { marginBottom: spacing.md, borderRadius: radius.md, overflow: 'hidden' },
  cta: {
    paddingVertical: spacing.lg,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
  },
  ctaText: { color: colors.onBrandPrimary, fontSize: fontSize.lg, fontWeight: '700' },
});
