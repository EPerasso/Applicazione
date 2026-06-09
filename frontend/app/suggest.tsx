import { useCallback, useEffect, useState } from 'react';
import {
  View, Text, Pressable, StyleSheet, ActivityIndicator, ScrollView,
  TextInput, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api, Category, Subcategory } from '@/src/lib/api';
import { colors, spacing, radius, fontSize } from '@/src/lib/theme';
import { AddItemModal } from '@/src/components/AddItemModal';
import { SearchBar } from '@/src/components/SearchBar';

type Step = 'category' | 'subcategory' | 'form';

export default function SuggestScreen() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('category');
  const [cats, setCats] = useState<Category[]>([]);
  const [subs, setSubs] = useState<Subcategory[]>([]);
  const [cat, setCat] = useState<Category | null>(null);
  const [sub, setSub] = useState<Subcategory | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [addCatOpen, setAddCatOpen] = useState(false);
  const [addSubOpen, setAddSubOpen] = useState(false);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const loadCategories = useCallback(async () => {
    setLoadingList(true);
    try { setCats(await api.categories()); } finally { setLoadingList(false); }
  }, []);

  const loadSubs = useCallback(async (cid: string) => {
    setLoadingList(true);
    try { setSubs(await api.subcategories(cid)); } finally { setLoadingList(false); }
  }, []);

  useEffect(() => { loadCategories(); }, [loadCategories]);

  const pickCat = async (c: Category) => {
    setCat(c);
    setStep('subcategory');
    await loadSubs(c.id);
  };

  const pickSub = (sb: Subcategory) => {
    setSub(sb);
    setStep('form');
    setText('');
    setError(null);
    setSuccess(null);
  };

  const goBack = () => {
    if (step === 'form') { setStep('subcategory'); setSub(null); return; }
    if (step === 'subcategory') { setStep('category'); setCat(null); setSubs([]); return; }
    router.back();
  };

  const submit = async () => {
    if (!cat || !sub) return;
    setError(null); setSuccess(null);
    if (text.trim().length < 8) { setError('Almeno 8 caratteri'); return; }
    setSubmitting(true);
    try {
      const res = await api.suggestQuestion(cat.id, sub.id, text.trim());
      setSuccess(res.message);
      setText('');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  // CATEGORY STEP
  if (step === 'category') {
    return (
      <View style={s.root} testID="suggest-screen">
        <SafeAreaView style={{ flex: 1 }} edges={['top']}>
          <Header title="Suggerisci" onBack={goBack} />
          <ScrollView contentContainerStyle={s.body}>
            <Text style={s.subtitle}>Scegli una categoria o creane una nuova</Text>
            <Pressable
              testID="suggest-add-category"
              onPress={() => setAddCatOpen(true)}
              style={({ pressed }) => [s.addRow, pressed && { opacity: 0.85 }]}
            >
              <View style={s.addIcon}>
                <Ionicons name="add" size={28} color={colors.brandPrimary} />
              </View>
              <Text style={s.addText}>Nuova categoria</Text>
            </Pressable>
            {cats.length > 4 && (
              <SearchBar
                testID="suggest-category-search"
                value={search}
                onChange={setSearch}
                placeholder="Cerca categoria…"
              />
            )}
            {loadingList ? (
              <ActivityIndicator color={colors.brandPrimary} />
            ) : (
              cats
                .filter((c) => c.label.toLowerCase().includes(search.trim().toLowerCase()))
                .map((c) => (
                <Pressable
                  key={c.id}
                  testID={`suggest-category-${c.slug || c.id}`}
                  onPress={() => pickCat(c)}
                  style={({ pressed }) => [s.row, pressed && { opacity: 0.85 }]}
                >
                  <View style={[s.rowIcon, { backgroundColor: `${c.color}22` }]}>
                    <Ionicons name={c.icon as any} size={22} color={c.color} />
                  </View>
                  <Text style={s.rowName}>{c.label}</Text>
                  {!c.is_default && (
                    <View style={s.communityBadge}>
                      <Text style={s.communityText}>community</Text>
                    </View>
                  )}
                  <Ionicons name="chevron-forward" size={22} color={colors.onSurfaceTertiary} />
                </Pressable>
              ))
            )}
          </ScrollView>
        </SafeAreaView>
        <AddItemModal
          visible={addCatOpen}
          title="Nuova categoria"
          placeholder="Es: Musica, Lettura..."
          onClose={() => setAddCatOpen(false)}
          onSubmit={async (label) => {
            await api.createCategory(label);
            await loadCategories();
          }}
        />
      </View>
    );
  }

  // SUBCATEGORY STEP
  if (step === 'subcategory' && cat) {
    return (
      <View style={s.root} testID="suggest-sub-screen">
        <SafeAreaView style={{ flex: 1 }} edges={['top']}>
          <Header title={cat.label} onBack={goBack} />
          <ScrollView contentContainerStyle={s.body}>
            <Text style={s.subtitle}>Scegli una sottocategoria o creane una</Text>
            <Pressable
              testID="suggest-add-subcategory"
              onPress={() => setAddSubOpen(true)}
              style={({ pressed }) => [s.addRow, pressed && { opacity: 0.85 }]}
            >
              <View style={s.addIcon}>
                <Ionicons name="add" size={28} color={colors.brandPrimary} />
              </View>
              <Text style={s.addText}>Nuova sottocategoria</Text>
            </Pressable>
            {subs.length > 4 && (
              <SearchBar
                testID="suggest-sub-search"
                value={search}
                onChange={setSearch}
                placeholder="Cerca sottocategoria…"
              />
            )}
            {loadingList ? (
              <ActivityIndicator color={colors.brandPrimary} />
            ) : (
              subs
                .filter((sb) => sb.label.toLowerCase().includes(search.trim().toLowerCase()))
                .map((sb) => (
                <Pressable
                  key={sb.id}
                  testID={`suggest-sub-${sb.id}`}
                  onPress={() => pickSub(sb)}
                  style={({ pressed }) => [s.row, pressed && { opacity: 0.85 }]}
                >
                  <View style={[s.rowIcon, { backgroundColor: `${cat.color}22` }]}>
                    <Ionicons name="layers-outline" size={22} color={cat.color} />
                  </View>
                  <Text style={s.rowName}>{sb.label}</Text>
                  {!sb.is_default && (
                    <View style={s.communityBadge}>
                      <Text style={s.communityText}>community</Text>
                    </View>
                  )}
                  <Ionicons name="chevron-forward" size={22} color={colors.onSurfaceTertiary} />
                </Pressable>
              ))
            )}
          </ScrollView>
        </SafeAreaView>
        <AddItemModal
          visible={addSubOpen}
          title="Nuova sottocategoria"
          placeholder={`Es: una specializzazione di ${cat.label.toLowerCase()}`}
          onClose={() => setAddSubOpen(false)}
          onSubmit={async (label) => {
            await api.createSubcategory(cat.id, label);
            await loadSubs(cat.id);
          }}
        />
      </View>
    );
  }

  // FORM STEP
  return (
    <View style={s.root} testID="suggest-form-screen">
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <Header title="Nuova domanda" onBack={goBack} />
          <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
            <View style={[s.catChip, { borderColor: cat?.color }]}>
              <Ionicons name={cat?.icon as any} size={14} color={cat?.color} />
              <Text style={[s.catChipText, { color: cat?.color }]}>
                {cat?.label} · {sub?.label}
              </Text>
            </View>

            <Text style={s.label}>Domanda di esperienza</Text>
            <Text style={s.help}>
              Esempi: &quot;Sai sciare?&quot;, &quot;Hai mai cambiato una presa elettrica?&quot;, &quot;Hai mai visitato Tokyo?&quot;
            </Text>
            <TextInput
              testID="suggest-text-input"
              style={s.textarea}
              placeholder="Scrivi la tua domanda..."
              placeholderTextColor={colors.onSurfaceTertiary}
              multiline
              maxLength={280}
              value={text}
              onChangeText={(t) => { setText(t); setError(null); setSuccess(null); }}
            />
            <Text style={s.counter}>{text.length}/280</Text>

            {error && <Text style={s.error} testID="suggest-error">{error}</Text>}
            {success && (
              <View style={s.successBox} testID="suggest-success">
                <Ionicons name="checkmark-circle" size={20} color={colors.success} />
                <Text style={s.successText}>{success}</Text>
              </View>
            )}

            <View style={s.hintBox}>
              <Ionicons name="information-circle-outline" size={16} color={colors.onSurfaceTertiary} />
              <Text style={s.hintText}>
                Le domande con linguaggio inappropriato vengono rifiutate. Guadagni +25 XP per ogni domanda accettata!
              </Text>
            </View>
          </ScrollView>

          <SafeAreaView edges={['bottom']} style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
            <Pressable
              testID="suggest-submit-button"
              onPress={submit}
              disabled={submitting || text.trim().length < 8}
              style={({ pressed }) => [
                s.cta,
                (submitting || text.trim().length < 8) && { opacity: 0.5 },
                pressed && { opacity: 0.9 },
              ]}
            >
              {submitting ? <ActivityIndicator color={colors.onBrandPrimary} /> : <Text style={s.ctaText}>Invia domanda</Text>}
            </Pressable>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

function Header({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <View style={s.header}>
      <Pressable testID="suggest-back" onPress={onBack} style={s.iconBtn}>
        <Ionicons name="chevron-back" size={24} color={colors.onSurface} />
      </Pressable>
      <Text style={s.title}>{title}</Text>
      <View style={{ width: 40 }} />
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
  body: { padding: spacing.lg, paddingBottom: spacing['2xl'] },
  subtitle: { color: colors.onSurfaceTertiary, fontSize: fontSize.base, marginBottom: spacing.lg },
  addRow: {
    backgroundColor: colors.brandTertiary, borderColor: colors.brandPrimary,
    borderWidth: 1, borderRadius: radius.md, padding: spacing.lg,
    flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md,
    minHeight: 72,
  },
  addIcon: {
    width: 44, height: 44, borderRadius: radius.md,
    backgroundColor: colors.brandPrimary,
    alignItems: 'center', justifyContent: 'center', marginRight: spacing.lg,
  },
  addText: { color: colors.brandPrimary, fontSize: fontSize.lg, fontWeight: '700', flex: 1 },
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
  communityBadge: {
    backgroundColor: colors.surfaceTertiary, paddingHorizontal: 6,
    paddingVertical: 2, borderRadius: radius.sm,
    borderWidth: 1, borderColor: colors.border, marginRight: spacing.sm,
  },
  communityText: { color: colors.onSurfaceTertiary, fontSize: 10, fontWeight: '700' },
  catChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: spacing.sm, paddingVertical: 6,
    borderRadius: radius.pill, borderWidth: 1.5,
    alignSelf: 'flex-start', marginBottom: spacing.lg,
    backgroundColor: colors.surfaceSecondary,
  },
  catChipText: { fontSize: fontSize.sm, fontWeight: '700' },
  label: {
    color: colors.onSurfaceSecondary, fontSize: fontSize.sm,
    textTransform: 'uppercase', letterSpacing: 1, marginBottom: spacing.xs, fontWeight: '700',
  },
  help: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, marginBottom: spacing.sm },
  textarea: {
    backgroundColor: colors.surfaceSecondary, color: colors.onSurface,
    borderRadius: radius.md, padding: spacing.lg,
    fontSize: fontSize.lg, minHeight: 120, textAlignVertical: 'top',
    borderWidth: 1, borderColor: colors.border,
  },
  counter: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, textAlign: 'right', marginTop: 4 },
  error: { color: colors.error, marginTop: spacing.md, fontSize: fontSize.base },
  successBox: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: 'rgba(52,211,153,0.12)', borderColor: colors.success,
    borderWidth: 1, borderRadius: radius.md, padding: spacing.md,
    marginTop: spacing.md,
  },
  successText: { color: colors.success, fontWeight: '600' },
  hintBox: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginTop: spacing.lg },
  hintText: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, flex: 1, lineHeight: 18 },
  cta: {
    backgroundColor: colors.brandPrimary, paddingVertical: spacing.lg,
    borderRadius: radius.md, alignItems: 'center',
  },
  ctaText: { color: colors.onBrandPrimary, fontSize: fontSize.lg, fontWeight: '700' },
});
