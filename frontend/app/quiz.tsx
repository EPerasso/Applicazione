import { useCallback, useEffect, useState } from 'react';
import {
  View, Text, Pressable, StyleSheet, ActivityIndicator, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { api, Question, Category, Subcategory, AnswerResponse } from '@/src/lib/api';
import { colors, spacing, radius, fontSize } from '@/src/lib/theme';
import { SearchBar } from '@/src/components/SearchBar';

type Step = 'category' | 'subcategory' | 'play';

export default function QuizScreen() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('category');
  const [cats, setCats] = useState<Category[]>([]);
  const [subs, setSubs] = useState<Subcategory[]>([]);
  const [cat, setCat] = useState<Category | null>(null);
  const [sub, setSub] = useState<Subcategory | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [question, setQuestion] = useState<Question | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AnswerResponse | null>(null);
  const [didIt, setDidIt] = useState<boolean | null>(null);
  const [counter, setCounter] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const loadCategories = useCallback(async () => {
    setLoadingList(true);
    try { setCats(await api.categories()); } finally { setLoadingList(false); }
  }, []);

  useEffect(() => { loadCategories(); }, [loadCategories]);

  const pickCategory = async (c: Category) => {
    setCat(c);
    setStep('subcategory');
    setLoadingList(true);
    try { setSubs(await api.subcategories(c.id)); } finally { setLoadingList(false); }
  };

  const pickSubcategory = async (s: Subcategory) => {
    setSub(s);
    setStep('play');
    setCounter(0);
    await loadNext(s.id);
  };

  const loadNext = async (subId: string, smart: boolean = false) => {
    setBusy(true);
    setResult(null);
    setDidIt(null);
    setError(null);
    try {
      setQuestion(smart ? await api.smartQuestion(subId) : await api.randomQuestion(subId));
    } catch (e: any) {
      setError(e.message);
    } finally { setBusy(false); }
  };

  const answer = async (val: boolean) => {
    if (!question) return;
    setDidIt(val);
    try {
      await Haptics.impactAsync(val ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
    } catch {}
    setBusy(true);
    try {
      const res = await api.submitAnswer(question.id, val);
      setResult(res);
      setCounter((c) => c + 1);
      if (val) {
        try { await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch {}
      }
    } catch (e: any) {
      setError(e.message);
    } finally { setBusy(false); }
  };

  const goBack = () => {
    if (step === 'play') { setStep('subcategory'); setSub(null); setQuestion(null); setResult(null); return; }
    if (step === 'subcategory') { setStep('category'); setCat(null); setSubs([]); return; }
    router.back();
  };

  // CATEGORY
  if (step === 'category') {
    const filtered = cats.filter((c) =>
      c.label.toLowerCase().includes(search.trim().toLowerCase())
    );
    return (
      <Frame title="Esperienze" onBack={goBack} testID="quiz-screen">
        <Text style={s.subtitle}>Scegli una categoria</Text>
        {cats.length > 4 && (
          <SearchBar
            testID="quiz-category-search"
            value={search}
            onChange={setSearch}
            placeholder="Cerca categoria…"
          />
        )}
        {loadingList ? (
          <ActivityIndicator color={colors.brandPrimary} />
        ) : filtered.length === 0 ? (
          <Text style={s.empty}>Nessuna categoria trovata.</Text>
        ) : (
          filtered.map((c) => (
            <Pressable
              key={c.id}
              testID={`quiz-category-${c.slug || c.id}`}
              onPress={() => pickCategory(c)}
              style={({ pressed }) => [s.row, pressed && { opacity: 0.85 }]}
            >
              <View style={[s.rowIcon, { backgroundColor: `${c.color}22` }]}>
                <Ionicons name={c.icon as any} size={22} color={c.color} />
              </View>
              <Text style={s.rowName}>{c.label}</Text>
              <Ionicons name="chevron-forward" size={22} color={colors.onSurfaceTertiary} />
            </Pressable>
          ))
        )}
      </Frame>
    );
  }

  // SUBCATEGORY
  if (step === 'subcategory') {
    const filtered = subs.filter((sb) =>
      sb.label.toLowerCase().includes(search.trim().toLowerCase())
    );
    return (
      <Frame title={cat?.label || ''} onBack={goBack} testID="quiz-sub-screen">
        <Text style={s.subtitle}>Scegli una sottocategoria</Text>
        {subs.length > 4 && (
          <SearchBar
            testID="quiz-sub-search"
            value={search}
            onChange={setSearch}
            placeholder="Cerca sottocategoria…"
          />
        )}
        {loadingList ? (
          <ActivityIndicator color={colors.brandPrimary} />
        ) : filtered.length === 0 ? (
          <Text style={s.empty}>Nessuna sottocategoria trovata.</Text>
        ) : (
          filtered.map((sb) => (
            <Pressable
              key={sb.id}
              testID={`quiz-sub-${sb.id}`}
              onPress={() => pickSubcategory(sb)}
              style={({ pressed }) => [s.row, pressed && { opacity: 0.85 }]}
            >
              <View style={[s.rowIcon, { backgroundColor: `${cat?.color}22` }]}>
                <Ionicons name="chevron-forward-circle-outline" size={22} color={cat?.color} />
              </View>
              <Text style={s.rowName}>{sb.label}</Text>
              <Ionicons name="play-circle" size={22} color={colors.brandPrimary} />
            </Pressable>
          ))
        )}
      </Frame>
    );
  }

  // PLAY
  return (
    <View style={s.root} testID="quiz-play-screen">
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={s.header}>
          <Pressable testID="quiz-exit-button" onPress={goBack} style={s.iconBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.onSurface} />
          </Pressable>
          <View style={{ alignItems: 'center' }}>
            <Text style={s.smallTitle}>{cat?.label}</Text>
            <Text style={s.subSmall}>{sub?.label}</Text>
          </View>
          <View style={[s.counterBox, { borderColor: cat?.color || colors.brandPrimary }]}>
            <Text style={[s.counterText, { color: cat?.color || colors.brandPrimary }]} testID="quiz-counter">
              {counter}
            </Text>
          </View>
        </View>

        <View style={s.playBody}>
          {busy && !question ? (
            <ActivityIndicator color={colors.brandPrimary} />
          ) : error ? (
            <View style={{ alignItems: 'center' }}>
              <Text style={s.errorText}>{error}</Text>
              <Pressable
                testID="quiz-retry-button"
                onPress={() => sub && loadNext(sub.id)}
                style={s.retryBtn}
              >
                <Text style={s.retryText}>Riprova</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View style={s.questionCard} testID="quiz-question-card">
                <LinearGradient
                  colors={colors.gradientCard}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
                <Ionicons name="help-circle-outline" size={40} color={cat?.color || colors.brandPrimary} />
                <Text style={s.questionLabel}>L&apos;hai fatto?</Text>
                <Text style={s.questionText} testID="quiz-question-text">{question?.text}</Text>
              </View>

              {result !== null && (
                <View
                  style={[s.resultBox, { borderColor: didIt ? colors.success : colors.onSurfaceTertiary }]}
                  testID="quiz-result"
                >
                  <Ionicons
                    name={didIt ? 'sparkles' : 'time-outline'}
                    size={28}
                    color={didIt ? colors.success : colors.onSurfaceTertiary}
                  />
                  <View style={{ flex: 1, marginLeft: spacing.md }}>
                    <Text style={s.resultTitle}>
                      {didIt ? `Esperienza aggiunta! +${result.xp_gained} XP` : 'Non ancora — magari un giorno!'}
                    </Text>
                    <Text style={s.resultSub}>
                      Lv. {result.new_level} · {result.new_total_xp} XP totali
                    </Text>
                  </View>
                </View>
              )}
            </>
          )}
        </View>

        {!busy && question && !error && (
          <SafeAreaView edges={['bottom']} style={s.bottomBar}>
            {result !== null ? (
              <Pressable
                testID="quiz-next-button"
                onPress={() => sub && loadNext(sub.id)}
                style={({ pressed }) => [s.nextBtn, pressed && { opacity: 0.9 }]}
              >
                <LinearGradient
                  colors={colors.gradientCta}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={s.nextBtnGrad}
                >
                  <Text style={s.nextText}>Prossima esperienza</Text>
                  <Ionicons name="arrow-forward" size={20} color={colors.onBrandPrimary} />
                </LinearGradient>
              </Pressable>
            ) : (
              <View>
                <Pressable
                  testID="quiz-smart-button"
                  onPress={() => sub && loadNext(sub.id, true)}
                  style={({ pressed }) => [{
                    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
                    gap: 6, paddingVertical: 10, borderRadius: radius.md,
                    backgroundColor: colors.brandTertiary,
                    borderWidth: 1, borderColor: colors.brandPrimary,
                    marginBottom: spacing.sm,
                  }, pressed && { opacity: 0.85 }]}
                >
                  <Ionicons name="sparkles" size={16} color={colors.brandPrimary} />
                  <Text style={{ color: colors.brandPrimary, fontWeight: '700', fontSize: fontSize.sm }}>
                    Domanda personalizzata
                  </Text>
                </Pressable>
                <View style={s.vfRow}>
                <Pressable
                  testID="quiz-no-button"
                  onPress={() => answer(false)}
                  style={({ pressed }) => [s.vfBtn, s.noBtn, pressed && { opacity: 0.85 }]}
                >
                  <Ionicons name="time-outline" size={24} color={colors.onSurface} />
                  <Text style={[s.vfText, { color: colors.onSurface }]}>NON ANCORA</Text>
                </Pressable>
                <Pressable
                  testID="quiz-yes-button"
                  onPress={() => answer(true)}
                  style={({ pressed }) => [s.vfBtn, s.yesBtn, pressed && { opacity: 0.85 }]}
                >
                  <Ionicons name="checkmark" size={28} color="#FFFFFF" />
                  <Text style={s.vfText}>SÌ, FATTO</Text>
                </Pressable>
              </View>
              </View>
            )}
          </SafeAreaView>
        )}
      </SafeAreaView>
    </View>
  );
}

function Frame({ title, onBack, children, testID }: any) {
  return (
    <View style={s.root} testID={testID}>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={s.header}>
          <Pressable testID="frame-back" onPress={onBack} style={s.iconBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.onSurface} />
          </Pressable>
          <Text style={s.title}>{title}</Text>
          <View style={{ width: 40 }} />
        </View>
        <ScrollView contentContainerStyle={s.body}>{children}</ScrollView>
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
  title: { color: colors.onSurface, fontSize: fontSize.xl, fontWeight: '700' },
  smallTitle: { color: colors.onSurface, fontSize: fontSize.base, fontWeight: '700' },
  subSmall: { color: colors.onSurfaceTertiary, fontSize: 11 },
  counterBox: {
    minWidth: 40, height: 40, paddingHorizontal: spacing.md,
    borderRadius: radius.pill, borderWidth: 1.5,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surfaceSecondary,
  },
  counterText: { fontWeight: '800' },
  body: { padding: spacing.lg },
  subtitle: { color: colors.onSurfaceTertiary, fontSize: fontSize.base, marginBottom: spacing.lg },
  empty: { color: colors.onSurfaceTertiary, fontSize: fontSize.base, textAlign: 'center', marginTop: spacing.xl },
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
  playBody: { flex: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.md, justifyContent: 'center' },
  questionCard: {
    borderRadius: radius.lg, padding: spacing.xl,
    minHeight: 220, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border, overflow: 'hidden',
  },
  questionLabel: {
    color: colors.brandPrimary, fontSize: 11, letterSpacing: 1.5,
    fontWeight: '800', marginTop: spacing.md, marginBottom: spacing.md,
  },
  questionText: {
    color: colors.onSurface, fontSize: fontSize.xl,
    fontWeight: '700', textAlign: 'center', lineHeight: 28,
  },
  resultBox: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md, padding: spacing.md,
    marginTop: spacing.lg, borderWidth: 2,
  },
  resultTitle: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: '700' },
  resultSub: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, marginTop: 2 },
  errorText: { color: colors.error, fontSize: fontSize.base, marginBottom: spacing.lg, textAlign: 'center' },
  retryBtn: {
    backgroundColor: colors.brandPrimary, paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md, borderRadius: radius.md,
  },
  retryText: { color: colors.onBrandPrimary, fontWeight: '700' },
  bottomBar: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  vfRow: { flexDirection: 'row', gap: spacing.md },
  vfBtn: {
    flex: 1, borderRadius: radius.md, paddingVertical: spacing.lg,
    alignItems: 'center', justifyContent: 'center',
    flexDirection: 'row', gap: spacing.sm,
  },
  noBtn: { backgroundColor: colors.surfaceTertiary, borderWidth: 1, borderColor: colors.border },
  yesBtn: { backgroundColor: colors.success },
  vfText: { color: '#FFFFFF', fontSize: fontSize.base, fontWeight: '800', letterSpacing: 1 },
  nextBtn: { borderRadius: radius.md, overflow: 'hidden' },
  nextBtnGrad: {
    paddingVertical: spacing.lg, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
  },
  nextText: { color: colors.onBrandPrimary, fontSize: fontSize.lg, fontWeight: '700' },
});
