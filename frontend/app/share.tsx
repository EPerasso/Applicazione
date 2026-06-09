import { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, Pressable, StyleSheet, ScrollView, ActivityIndicator, Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { api, UserPublic, BadgeMeta, Category } from '@/src/lib/api';
import { colors, spacing, radius, fontSize } from '@/src/lib/theme';
import { Avatar } from '@/src/components/Avatar';

export default function ShareScreen() {
  const router = useRouter();
  const [user, setUser] = useState<UserPublic | null>(null);
  const [badges, setBadges] = useState<BadgeMeta[]>([]);
  const [cats, setCats] = useState<Category[]>([]);

  const load = useCallback(async () => {
    const [u, b, c] = await Promise.all([api.me(), api.badgesCatalog(), api.categories()]);
    setUser(u); setBadges(b); setCats(c);
  }, []);
  useEffect(() => { load(); }, [load]);

  const shared = useRef(false);

  const onShare = async () => {
    if (!user) return;
    const earned = badges.filter((b) => user.badges.includes(b.id));
    const topCats = cats
      .map((c) => ({ c, xp: user.stats[c.id]?.xp || 0, exp: user.stats[c.id]?.experiences || 0 }))
      .sort((a, b) => b.xp - a.xp)
      .slice(0, 3);
    const totalExp = Object.values(user.stats).reduce((acc, s) => acc + (s.experiences || 0), 0);
    const message =
      `🎮 ${user.name} — Carta del Personaggio (GDR Personale)\n\n` +
      `⭐ Livello ${user.level} · ${user.total_xp} XP\n` +
      `🔥 Streak: ${user.streak.current} giorni (best ${user.streak.best})\n` +
      `🧭 Esperienze fatte: ${totalExp}\n\n` +
      (topCats.length ? `Top categorie:\n${topCats.map((t) => `• ${t.c.label}: ${t.exp} esperienze · ${t.xp} XP`).join('\n')}\n\n` : '') +
      (earned.length ? `Badge:\n${earned.map((b) => `🏅 ${b.label}`).join('\n')}\n\n` : '') +
      `Costruisci la tua carta personaggio su GDR Personale!`;
    try {
      shared.current = true;
      await Share.share({ message });
    } catch {}
  };

  if (!user) {
    return <View style={st.centered}><ActivityIndicator color={colors.brandPrimary} /></View>;
  }

  const earned = badges.filter((b) => user.badges.includes(b.id));
  const totalExp = Object.values(user.stats).reduce((acc, s) => acc + (s.experiences || 0), 0);
  const topCats = cats
    .map((c) => ({ c, xp: user.stats[c.id]?.xp || 0, exp: user.stats[c.id]?.experiences || 0 }))
    .sort((a, b) => b.xp - a.xp)
    .slice(0, 3);

  return (
    <View style={st.root} testID="share-screen">
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={st.header}>
          <Pressable testID="share-back" onPress={() => router.back()} style={st.iconBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.onSurface} />
          </Pressable>
          <Text style={st.title}>Carta del Personaggio</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={st.body}>
          {/* Card */}
          <View style={st.card} testID="character-card">
            <LinearGradient
              colors={colors.gradientHero}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <View style={st.cardInner}>
              <View style={st.cardTop}>
                <Avatar config={user.avatar} size={110} />
                <View style={{ flex: 1, marginLeft: spacing.lg }}>
                  <Text style={st.cardName}>{user.name}</Text>
                  <Text style={st.cardSubtitle}>Avventuriero · Liv. {user.level}</Text>
                  <View style={st.cardRow}>
                    <View style={st.cardChip}>
                      <Ionicons name="star" size={12} color="#FFFFFF" />
                      <Text style={st.cardChipText}>{user.total_xp} XP</Text>
                    </View>
                    <View style={st.cardChip}>
                      <Ionicons name="flame" size={12} color="#FFFFFF" />
                      <Text style={st.cardChipText}>{user.streak.current}🔥</Text>
                    </View>
                    <View style={st.cardChip}>
                      <Ionicons name="sparkles" size={12} color="#FFFFFF" />
                      <Text style={st.cardChipText}>{totalExp} exp</Text>
                    </View>
                  </View>
                </View>
              </View>

              {topCats.length > 0 && (
                <View style={st.topSection}>
                  <Text style={st.sectionLabel}>TOP CATEGORIE</Text>
                  {topCats.map((t) => (
                    <View key={t.c.id} style={st.topRow}>
                      <View style={[st.topDot, { backgroundColor: t.c.color }]} />
                      <Text style={st.topName}>{t.c.label}</Text>
                      <Text style={st.topMeta}>{t.exp} · {t.xp} XP</Text>
                    </View>
                  ))}
                </View>
              )}

              {earned.length > 0 && (
                <View style={st.topSection}>
                  <Text style={st.sectionLabel}>BADGE</Text>
                  <View style={st.badgesRow}>
                    {earned.slice(0, 6).map((b) => (
                      <View key={b.id} style={st.badgePill}>
                        <Ionicons name={b.icon as any} size={14} color="#FFFFFF" />
                        <Text style={st.badgePillText}>{b.label}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </View>
          </View>

          <Text style={st.previewNote}>
            La carta condivisa includerà queste informazioni come testo.
          </Text>
        </ScrollView>

        <SafeAreaView edges={['bottom']} style={st.ctaWrap}>
          <Pressable
            testID="share-button"
            onPress={onShare}
            style={({ pressed }) => [st.ctaShadow, pressed && { opacity: 0.9 }]}
          >
            <LinearGradient
              colors={colors.gradientCta}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={st.cta}
            >
              <Ionicons name="share-social" size={20} color={colors.onBrandPrimary} />
              <Text style={st.ctaText}>Condividi</Text>
            </LinearGradient>
          </Pressable>
        </SafeAreaView>
      </SafeAreaView>
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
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
  body: { padding: spacing.lg, paddingBottom: 110 },
  card: {
    borderRadius: radius.lg, overflow: 'hidden',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)',
  },
  cardInner: { padding: spacing.lg },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
  cardName: { color: '#FFFFFF', fontSize: fontSize['2xl'], fontWeight: '800' },
  cardSubtitle: { color: 'rgba(255,255,255,0.85)', fontSize: fontSize.sm, fontWeight: '600', marginTop: 2 },
  cardRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm },
  cardChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(0,0,0,0.3)', paddingHorizontal: spacing.sm, paddingVertical: 4,
    borderRadius: radius.pill,
  },
  cardChipText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  topSection: { marginTop: spacing.lg },
  sectionLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 10, fontWeight: '800', letterSpacing: 1.5, marginBottom: spacing.sm },
  topRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  topDot: { width: 10, height: 10, borderRadius: 5, marginRight: spacing.sm },
  topName: { color: '#FFFFFF', fontSize: fontSize.base, fontWeight: '600', flex: 1 },
  topMeta: { color: 'rgba(255,255,255,0.85)', fontSize: fontSize.sm, fontWeight: '600' },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  badgePill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(255,255,255,0.18)', paddingHorizontal: spacing.sm, paddingVertical: 4,
    borderRadius: radius.pill,
  },
  badgePillText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  previewNote: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, textAlign: 'center', marginTop: spacing.lg },
  ctaWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.lg },
  ctaShadow: { marginBottom: spacing.md, borderRadius: radius.md, overflow: 'hidden' },
  cta: {
    paddingVertical: spacing.lg, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
  },
  ctaText: { color: colors.onBrandPrimary, fontSize: fontSize.lg, fontWeight: '700' },
});
