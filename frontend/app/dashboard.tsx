import { useCallback, useState } from 'react';
import {
  View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { api, UserPublic, Category, BadgeMeta } from '@/src/lib/api';
import { colors, spacing, radius, fontSize } from '@/src/lib/theme';
import { AvatarThree } from '@/src/components/AvatarThree';
import { PieChart } from '@/src/components/PieChart';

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

  const load = useCallback(async () => {
    try {
      const [u, c, b] = await Promise.all([api.me(), api.categories(), api.badgesCatalog()]);
      if (!u.onboarding_done) {
        router.replace('/onboarding');
        return;
      }
      setUser(u); setCats(c); setBadgesMeta(b);
    } catch {
      router.replace('/auth');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [router]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (loading || !user) {
    return <View style={s.centered}><ActivityIndicator color={colors.brandPrimary} /></View>;
  }

  const progress = xpProgress(user.total_xp, user.level);
  const activeQuestsCount = user.quests.filter((q) => q.status === 'active').length;
  const totalExperiences = Object.values(user.stats).reduce((acc, st) => acc + (st.experiences || 0), 0);

  // Pie data: per-category XP (or experiences if all XP=0)
  const pieData = cats.map((c) => ({
    id: c.id,
    label: c.label,
    color: c.color,
    value: user.stats[c.id]?.xp || 0,
  })).filter((d) => d.value > 0);
  // Fallback to experiences count if no XP
  if (pieData.length === 0) {
    cats.forEach((c) => {
      const exp = user.stats[c.id]?.experiences || 0;
      if (exp > 0) {
        pieData.push({ id: c.id, label: c.label, color: c.color, value: exp });
      }
    });
  }

  // Profile mini-stats (age, height)
  const profile = user.profile || {};

  return (
    <View style={s.root} testID="dashboard-screen">
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <ScrollView
          contentContainerStyle={s.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => { setRefreshing(true); load(); }}
              tintColor={colors.brandPrimary}
            />
          }
        >
          {/* Header with name + settings */}
          <View style={s.headerRow}>
            <View>
              <Text style={s.hello}>Ciao,</Text>
              <Text style={s.name} testID="dashboard-user-name">{user.name}</Text>
            </View>
            <Pressable
              testID="dashboard-settings-button"
              onPress={() => router.push('/settings')}
              style={s.iconBtn}
            >
              <Ionicons name="settings-outline" size={22} color={colors.onSurface} />
            </Pressable>
          </View>

          {/* Hero with Full-body avatar */}
          <Pressable
            testID="dashboard-hero-card"
            onPress={() => router.push('/avatar')}
            style={({ pressed }) => [s.heroCard, pressed && { opacity: 0.95 }]}
          >
            <LinearGradient
              colors={colors.gradientHero}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <View style={s.heroLeft}>
              <AvatarThree config={user.avatar} size={150} />
              <View style={s.editFab}>
                <Ionicons name="pencil" size={12} color={colors.onBrandPrimary} />
              </View>
            </View>
            <View style={s.heroRight}>
              <View style={s.heroTopRow}>
                <View>
                  <Text style={s.heroLabel}>LIVELLO</Text>
                  <Text style={s.heroLevel} testID="dashboard-level">{user.level}</Text>
                </View>
                {user.streak.current > 0 && (
                  <View style={s.streakPill} testID="dashboard-streak">
                    <Ionicons name="flame" size={14} color="#FFFFFF" />
                    <Text style={s.streakText}>{user.streak.current}</Text>
                  </View>
                )}
              </View>
              <Text style={s.heroXp} testID="dashboard-total-xp">{user.total_xp} XP totali</Text>
              <View style={s.xpBarTrack}>
                <View style={[s.xpBarFill, { width: `${progress.ratio * 100}%` }]} />
              </View>
              <Text style={s.heroXpHint}>
                {progress.inLevel}/{progress.needed} per Liv. {user.level + 1}
              </Text>
              {/* Profile mini-stats */}
              {(profile.age || profile.height_cm) && (
                <View style={s.miniStats}>
                  {profile.age && <Text style={s.miniStat}>{profile.age} anni</Text>}
                  {profile.age && profile.height_cm && <Text style={s.miniDot}>·</Text>}
                  {profile.height_cm && <Text style={s.miniStat}>{profile.height_cm} cm</Text>}
                </View>
              )}
            </View>
          </Pressable>

          {/* Quick action buttons row */}
          <View style={s.actionRow}>
            <Pressable
              testID="dashboard-missions-button"
              onPress={() => router.push('/missions')}
              style={({ pressed }) => [s.actionBtn, pressed && { opacity: 0.85 }]}
            >
              <Ionicons name="trophy-outline" size={22} color={colors.brandPrimary} />
              <Text style={s.actionBtnText}>Missioni</Text>
              {activeQuestsCount > 0 && (
                <View style={s.countBadge} testID="dashboard-missions-count">
                  <Text style={s.countBadgeText}>{activeQuestsCount}</Text>
                </View>
              )}
            </Pressable>
            <Pressable
              testID="dashboard-badges-button"
              onPress={() => {
                // scroll to badges? For now, route to /share which highlights badges.
                router.push('/share');
              }}
              style={({ pressed }) => [s.actionBtn, pressed && { opacity: 0.85 }]}
            >
              <Ionicons name="ribbon-outline" size={22} color={colors.accentWarm} />
              <Text style={s.actionBtnText}>Badge</Text>
              <View style={s.countBadge}>
                <Text style={s.countBadgeText}>{user.badges.length}</Text>
              </View>
            </Pressable>
            <Pressable
              testID="dashboard-share-button"
              onPress={() => router.push('/share')}
              style={({ pressed }) => [s.actionBtn, pressed && { opacity: 0.85 }]}
            >
              <Ionicons name="share-social-outline" size={22} color={colors.accent} />
              <Text style={s.actionBtnText}>Carta</Text>
            </Pressable>
          </View>

          {/* Categories — compact pill chips */}
          <View style={s.sectionHeaderRow}>
            <Text style={s.sectionTitle}>Categorie</Text>
            <Text style={s.sectionMeta}>{totalExperiences} esperienze</Text>
          </View>
          <View style={s.catPills} testID="dashboard-categories">
            {cats.map((cat) => {
              const stat = user.stats[cat.id] || { experiences: 0, xp: 0 };
              return (
                <Pressable
                  key={cat.id}
                  testID={`dashboard-category-${cat.slug || cat.id}`}
                  onPress={() => router.push({ pathname: '/category-detail', params: { id: cat.id } })}
                  style={({ pressed }) => [
                    s.catPill,
                    { borderColor: cat.color },
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <View style={[s.catDot, { backgroundColor: cat.color }]} />
                  <Text style={s.catPillLabel}>{cat.label}</Text>
                  <View style={s.catCountBox}>
                    <Text style={[s.catCountText, { color: cat.color }]}>{stat.experiences || 0}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          {/* Pie chart */}
          <View style={s.sectionHeaderRow}>
            <Text style={s.sectionTitle}>Bilanciamento</Text>
          </View>
          <View style={s.pieWrap}>
            <PieChart
              size={220}
              data={pieData}
              center={{ title: `${totalExperiences}`, subtitle: 'esperienze' }}
            />
            <View style={s.pieLegend}>
              {cats.map((c) => {
                const exp = user.stats[c.id]?.experiences || 0;
                return (
                  <View key={c.id} style={s.pieLegendItem}>
                    <View style={[s.legendDot, { backgroundColor: c.color }]} />
                    <Text style={s.legendLabel} numberOfLines={1}>{c.label}</Text>
                    <Text style={s.legendVal}>{exp}</Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Badges — compact strip at bottom */}
          {badgesMeta.length > 0 && (
            <>
              <View style={s.sectionHeaderRow}>
                <Text style={s.sectionTitleSmall}>Badge</Text>
                <Text style={s.sectionMeta}>{user.badges.length}/{badgesMeta.length}</Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={s.badgesScroll}
                style={{ maxHeight: 70 }}
                testID="dashboard-badges-row"
              >
                {badgesMeta.map((b) => {
                  const earned = user.badges.includes(b.id);
                  return (
                    <View
                      key={b.id}
                      style={[s.badgeMini, earned ? s.badgeMiniEarned : s.badgeMiniLocked]}
                      testID={`dashboard-badge-${b.id}`}
                    >
                      <Ionicons
                        name={b.icon as any}
                        size={18}
                        color={earned ? colors.brandPrimary : colors.onSurfaceTertiary}
                      />
                      <Text
                        style={[s.badgeMiniText, earned && { color: colors.brandPrimary }]}
                        numberOfLines={1}
                      >
                        {b.label}
                      </Text>
                    </View>
                  );
                })}
              </ScrollView>
            </>
          )}

          <View style={{ height: 100 }} />
        </ScrollView>
      </SafeAreaView>

      {/* Sticky CTA */}
      <SafeAreaView edges={['bottom']} style={s.ctaWrap}>
        <Pressable
          testID="dashboard-actions-button"
          onPress={() => router.push('/actions')}
          style={({ pressed }) => [s.ctaShadow, pressed && { opacity: 0.9 }]}
        >
          <LinearGradient
            colors={colors.gradientCta}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={s.cta}
          >
            <Ionicons name="library" size={20} color={colors.onBrandPrimary} />
            <Text style={s.ctaText}>Schedario</Text>
          </LinearGradient>
        </Pressable>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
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
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 220,
  },
  heroLeft: { position: 'relative' },
  editFab: {
    position: 'absolute', bottom: 4, right: -4,
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: colors.brandPrimary,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#0E0C1A',
  },
  heroRight: { flex: 1 },
  heroTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  heroLabel: { color: 'rgba(255,255,255,0.78)', fontSize: 10, letterSpacing: 1.5, fontWeight: '800' },
  heroLevel: { color: '#FFFFFF', fontSize: 40, fontWeight: '800', lineHeight: 42 },
  heroXp: { color: 'rgba(255,255,255,0.95)', fontSize: fontSize.base, fontWeight: '700', marginTop: 2 },
  streakPill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(0,0,0,0.35)',
    paddingHorizontal: spacing.sm, paddingVertical: 4,
    borderRadius: radius.pill,
  },
  streakText: { color: '#FFFFFF', fontSize: fontSize.sm, fontWeight: '800' },
  xpBarTrack: { height: 6, backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: radius.pill, marginTop: spacing.sm, overflow: 'hidden' },
  xpBarFill: { height: '100%', backgroundColor: '#FFFFFF', borderRadius: radius.pill },
  heroXpHint: { color: 'rgba(255,255,255,0.85)', fontSize: 11, marginTop: 4, fontWeight: '600' },
  miniStats: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm },
  miniStat: { color: 'rgba(255,255,255,0.9)', fontSize: fontSize.sm, fontWeight: '700' },
  miniDot: { color: 'rgba(255,255,255,0.6)', fontSize: fontSize.sm },
  actionRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg },
  actionBtn: {
    flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4,
    backgroundColor: colors.surfaceSecondary, borderRadius: radius.md,
    paddingVertical: spacing.md, borderWidth: 1, borderColor: colors.border,
    position: 'relative',
  },
  actionBtnText: { color: colors.onSurface, fontWeight: '700', fontSize: fontSize.sm },
  countBadge: {
    position: 'absolute', top: 6, right: 10,
    minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9,
    backgroundColor: colors.brandPrimary, alignItems: 'center', justifyContent: 'center',
  },
  countBadgeText: { color: colors.onBrandPrimary, fontSize: 10, fontWeight: '800' },
  sectionHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm, marginTop: spacing.md },
  sectionTitle: {
    color: colors.onSurfaceSecondary, fontSize: fontSize.sm,
    fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase',
  },
  sectionTitleSmall: {
    color: colors.onSurfaceTertiary, fontSize: 11,
    fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase',
  },
  sectionMeta: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, fontWeight: '600' },
  catPills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  catPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: spacing.md, paddingVertical: 8,
    borderRadius: radius.pill, borderWidth: 1.5,
    backgroundColor: colors.surfaceSecondary,
  },
  catDot: { width: 8, height: 8, borderRadius: 4 },
  catPillLabel: { color: colors.onSurface, fontWeight: '600', fontSize: fontSize.sm },
  catCountBox: {
    minWidth: 22, paddingHorizontal: 6, paddingVertical: 1,
    borderRadius: radius.pill, backgroundColor: colors.surface,
    alignItems: 'center',
  },
  catCountText: { fontSize: 11, fontWeight: '800' },
  pieWrap: {
    backgroundColor: colors.surfaceSecondary, borderRadius: radius.md,
    padding: spacing.md, marginBottom: spacing.lg,
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    borderWidth: 1, borderColor: colors.border,
  },
  pieLegend: { flex: 1, gap: 4 },
  pieLegendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: { color: colors.onSurfaceSecondary, fontSize: fontSize.sm, flex: 1 },
  legendVal: { color: colors.onSurface, fontSize: fontSize.sm, fontWeight: '700' },
  badgesScroll: { gap: spacing.sm, paddingHorizontal: 0, paddingVertical: 4 },
  badgeMini: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: spacing.md, paddingVertical: 8,
    borderRadius: radius.pill, borderWidth: 1.5,
    marginRight: spacing.sm,
  },
  badgeMiniEarned: { backgroundColor: colors.brandTertiary, borderColor: colors.brandPrimary },
  badgeMiniLocked: { backgroundColor: colors.surfaceSecondary, borderColor: colors.border, opacity: 0.55 },
  badgeMiniText: { color: colors.onSurfaceTertiary, fontSize: 11, fontWeight: '700' },
  ctaWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.lg },
  ctaShadow: { marginBottom: spacing.md, borderRadius: radius.md, overflow: 'hidden' },
  cta: {
    paddingVertical: spacing.lg, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
  },
  ctaText: { color: colors.onBrandPrimary, fontSize: fontSize.lg, fontWeight: '700' },
});
