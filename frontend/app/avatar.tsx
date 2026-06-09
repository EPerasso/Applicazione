import { useCallback, useEffect, useState } from 'react';
import {
  View, Text, Pressable, StyleSheet, ScrollView, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api, AvatarOptions, UserPublic } from '@/src/lib/api';
import { colors, spacing, radius, fontSize } from '@/src/lib/theme';
import { Avatar } from '@/src/components/Avatar';

type Slot = 'bg' | 'skin' | 'eyes' | 'mouth' | 'hat';

const SLOT_LABEL: Record<Slot, string> = {
  bg: 'Sfondo',
  skin: 'Pelle',
  eyes: 'Occhi',
  mouth: 'Bocca',
  hat: 'Cappello',
};

const SLOT_ORDER: Slot[] = ['bg', 'skin', 'eyes', 'mouth', 'hat'];

export default function AvatarScreen() {
  const router = useRouter();
  const [user, setUser] = useState<UserPublic | null>(null);
  const [options, setOptions] = useState<AvatarOptions | null>(null);
  const [activeSlot, setActiveSlot] = useState<Slot>('bg');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [u, o] = await Promise.all([api.me(), api.avatarOptions()]);
    setUser(u);
    setOptions(o);
  }, []);

  useEffect(() => { load(); }, [load]);

  const choose = async (value: string) => {
    if (!user || !options) return;
    const opt = options[activeSlot].find((o) => o.id === value);
    if (!opt) return;
    if (user.level < opt.level) {
      setError(`Sblocca "${opt.label}" al livello ${opt.level}`);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const updated = await api.updateAvatar({ [activeSlot]: value });
      setUser(updated);
    } catch (e: any) {
      setError(e.message);
    } finally { setSaving(false); }
  };

  if (!user || !options) {
    return <View style={s.centered}><ActivityIndicator color={colors.brandPrimary} /></View>;
  }

  const slotOptions = options[activeSlot];

  return (
    <View style={s.root} testID="avatar-screen">
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={s.header}>
          <Pressable testID="avatar-back" onPress={() => router.back()} style={s.iconBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.onSurface} />
          </Pressable>
          <Text style={s.title}>Personalizza</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Preview */}
        <View style={s.preview}>
          <Avatar config={user.avatar} size={180} />
          <View style={s.levelTag}>
            <Ionicons name="star" size={14} color={colors.onBrandPrimary} />
            <Text style={s.levelText}>Liv. {user.level}</Text>
          </View>
          {error && <Text style={s.errorText} testID="avatar-error">{error}</Text>}
        </View>

        {/* Slot tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.tabsRow}
          style={s.tabsScroll}
        >
          {SLOT_ORDER.map((slot) => (
            <Pressable
              key={slot}
              testID={`avatar-tab-${slot}`}
              onPress={() => { setActiveSlot(slot); setError(null); }}
              style={[s.tab, activeSlot === slot && s.tabActive]}
            >
              <Text style={[s.tabText, activeSlot === slot && s.tabTextActive]}>
                {SLOT_LABEL[slot]}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {/* Options grid */}
        <ScrollView contentContainerStyle={s.grid}>
          {slotOptions.map((opt) => {
            const locked = user.level < opt.level;
            const selected = user.avatar[activeSlot] === opt.id;
            return (
              <Pressable
                key={opt.id}
                testID={`avatar-option-${activeSlot}-${opt.id}`}
                onPress={() => !locked && choose(opt.id)}
                style={({ pressed }) => [
                  s.optionCard,
                  selected && s.optionSelected,
                  locked && s.optionLocked,
                  pressed && !locked && { opacity: 0.85 },
                ]}
              >
                <View style={s.optionPreview}>
                  {activeSlot === 'bg' || activeSlot === 'skin' ? (
                    <View style={[s.swatch, { backgroundColor: opt.color || '#888' }]} />
                  ) : (
                    <Avatar
                      size={70}
                      config={{
                        ...user.avatar,
                        [activeSlot]: opt.id,
                      }}
                    />
                  )}
                  {locked && (
                    <View style={s.lockOverlay}>
                      <Ionicons name="lock-closed" size={20} color="#FFFFFF" />
                    </View>
                  )}
                </View>
                <Text style={[s.optionLabel, locked && { color: colors.onSurfaceTertiary }]}>
                  {opt.label}
                </Text>
                {locked && <Text style={s.lockHint}>Liv. {opt.level}</Text>}
                {selected && (
                  <View style={s.selectedBadge}>
                    <Ionicons name="checkmark" size={14} color={colors.onBrandPrimary} />
                  </View>
                )}
              </Pressable>
            );
          })}
          <View style={{ height: spacing.xl }} />
        </ScrollView>

        {saving && (
          <View style={s.savingPill}>
            <ActivityIndicator size="small" color={colors.brandPrimary} />
            <Text style={s.savingText}>Salvataggio…</Text>
          </View>
        )}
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
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { color: colors.onSurface, fontSize: fontSize.xl, fontWeight: '700' },
  preview: { alignItems: 'center', paddingVertical: spacing.lg },
  levelTag: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: colors.brandPrimary, borderRadius: radius.pill,
    paddingHorizontal: spacing.md, paddingVertical: 4, marginTop: -8,
  },
  levelText: { color: colors.onBrandPrimary, fontSize: fontSize.sm, fontWeight: '800' },
  errorText: { color: colors.error, fontSize: fontSize.sm, marginTop: spacing.sm },
  tabsScroll: { maxHeight: 56 },
  tabsRow: {
    paddingHorizontal: spacing.lg, gap: spacing.sm,
    alignItems: 'center', paddingVertical: spacing.sm,
  },
  tab: {
    flexShrink: 0,
    paddingHorizontal: spacing.lg, height: 36,
    borderRadius: radius.pill, backgroundColor: colors.surfaceSecondary,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border,
  },
  tabActive: { backgroundColor: colors.brandPrimary, borderColor: colors.brandPrimary },
  tabText: { color: colors.onSurfaceSecondary, fontWeight: '600', fontSize: fontSize.sm },
  tabTextActive: { color: colors.onBrandPrimary, fontWeight: '700' },
  grid: {
    padding: spacing.lg, flexDirection: 'row', flexWrap: 'wrap',
    gap: spacing.md, justifyContent: 'flex-start',
  },
  optionCard: {
    width: '30%', minWidth: 100, aspectRatio: 0.9,
    backgroundColor: colors.surfaceSecondary, borderRadius: radius.md,
    padding: spacing.sm, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: colors.border, position: 'relative',
  },
  optionSelected: { borderColor: colors.brandPrimary, backgroundColor: colors.brandTertiary },
  optionLocked: { opacity: 0.7 },
  optionPreview: {
    width: 70, height: 70, borderRadius: radius.md,
    alignItems: 'center', justifyContent: 'center',
    overflow: 'hidden',
  },
  swatch: { width: 56, height: 56, borderRadius: radius.pill, borderWidth: 2, borderColor: '#FFFFFF22' },
  lockOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center', justifyContent: 'center', borderRadius: radius.md,
  },
  optionLabel: {
    color: colors.onSurface, fontSize: fontSize.sm, fontWeight: '600',
    marginTop: spacing.xs, textAlign: 'center',
  },
  lockHint: { color: colors.onSurfaceTertiary, fontSize: 10, marginTop: 2, fontWeight: '700' },
  selectedBadge: {
    position: 'absolute', top: 6, right: 6,
    width: 22, height: 22, borderRadius: 11,
    backgroundColor: colors.brandPrimary,
    alignItems: 'center', justifyContent: 'center',
  },
  savingPill: {
    position: 'absolute', bottom: spacing.lg, alignSelf: 'center',
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: colors.surfaceSecondary, paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border,
  },
  savingText: { color: colors.onSurfaceSecondary, fontSize: fontSize.sm },
});
