import { useEffect, useState } from 'react';
import {
  View, Text, Pressable, StyleSheet, ScrollView, TextInput, ActivityIndicator,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { api } from '@/src/lib/api';
import { colors, spacing, radius, fontSize } from '@/src/lib/theme';

const GENDERS = [
  { id: 'm', label: 'Uomo' },
  { id: 'f', label: 'Donna' },
  { id: 'nb', label: 'Non binario' },
  { id: 'na', label: 'Preferisco non dire' },
];

const LIFESTYLES = [
  { id: 'sedentario', label: 'Sedentario', icon: 'cafe-outline' },
  { id: 'attivo', label: 'Attivo', icon: 'walk-outline' },
  { id: 'molto_attivo', label: 'Molto attivo', icon: 'flash-outline' },
];

const HOBBIES = [
  { id: 'sport', label: 'Sport', icon: 'fitness-outline' },
  { id: 'arte', label: 'Arte', icon: 'color-palette-outline' },
  { id: 'musica', label: 'Musica', icon: 'musical-notes-outline' },
  { id: 'viaggi', label: 'Viaggi', icon: 'airplane-outline' },
  { id: 'lettura', label: 'Lettura', icon: 'book-outline' },
  { id: 'gaming', label: 'Gaming', icon: 'game-controller-outline' },
  { id: 'cucina', label: 'Cucina', icon: 'restaurant-outline' },
  { id: 'natura', label: 'Natura', icon: 'leaf-outline' },
  { id: 'cinema', label: 'Cinema', icon: 'film-outline' },
  { id: 'fotografia', label: 'Fotografia', icon: 'camera-outline' },
  { id: 'scrittura', label: 'Scrittura', icon: 'create-outline' },
  { id: 'tecnologia', label: 'Tecnologia', icon: 'hardware-chip-outline' },
  { id: 'animali', label: 'Animali', icon: 'paw-outline' },
  { id: 'volontariato', label: 'Volontariato', icon: 'people-outline' },
  { id: 'bricolage', label: 'Bricolage', icon: 'hammer-outline' },
  { id: 'meditazione', label: 'Meditazione', icon: 'flower-outline' },
];

// goals removed per spec — kept only for backward compat in API


export default function Onboarding() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [age, setAge] = useState('');
  const [height, setHeight] = useState('');
  const [gender, setGender] = useState<string>('');
  const [lifestyle, setLifestyle] = useState<string>('');
  const [hobbies, setHobbies] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isEdit, setIsEdit] = useState(false);

  // Prefill if user already onboarded (edit mode)
  useEffect(() => {
    (async () => {
      try {
        const u = await api.me();
        if (u.onboarding_done) {
          setIsEdit(true);
          if (u.profile.age) setAge(String(u.profile.age));
          if (u.profile.height_cm) setHeight(String(u.profile.height_cm));
          if (u.profile.gender) setGender(u.profile.gender);
          if (u.profile.lifestyle) setLifestyle(u.profile.lifestyle);
          if (u.profile.hobbies?.length) setHobbies(u.profile.hobbies);
        }
      } catch {}
    })();
  }, []);

  const STEPS = 4;
  const progress = (step + 1) / STEPS;

  const toggleHobby = (h: string) => {
    setHobbies((prev) => prev.includes(h) ? prev.filter((x) => x !== h) : [...prev, h]);
  };

  const next = () => setStep((s) => Math.min(STEPS - 1, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));

  const skipToHome = async () => {
    setSubmitting(true);
    try {
      await api.updateProfile({ onboarding_done: true });
      router.replace('/dashboard');
    } catch (e: any) {
      setError(e.message);
    } finally { setSubmitting(false); }
  };

  const finish = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const patch: any = { onboarding_done: true };
      const ageN = parseInt(age, 10);
      const hN = parseInt(height, 10);
      if (age && !isNaN(ageN)) patch.age = ageN;
      if (height && !isNaN(hN)) patch.height_cm = hN;
      if (gender) patch.gender = gender;
      if (lifestyle) patch.lifestyle = lifestyle;
      if (hobbies.length > 0) patch.hobbies = hobbies;
      await api.updateProfile(patch);
      router.replace('/dashboard');
    } catch (e: any) {
      setError(e.message);
      setSubmitting(false);
    }
  };

  const canNext = () => {
    if (step === 0) return age === '' || (!isNaN(parseInt(age, 10)) && parseInt(age, 10) >= 8);
    if (step === 1) return height === '' || (!isNaN(parseInt(height, 10)) && parseInt(height, 10) >= 80);
    return true;
  };

  return (
    <View style={s.root} testID="onboarding-screen">
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          {/* Header */}
          <View style={s.header}>
            {step > 0 ? (
              <Pressable testID="onboarding-back" onPress={back} style={s.iconBtn}>
                <Ionicons name="chevron-back" size={22} color={colors.onSurface} />
              </Pressable>
            ) : <View style={{ width: 40 }} />}
            <Text style={s.title}>{isEdit ? 'Modifica scheda' : 'Scheda Personaggio'}</Text>
            <Pressable testID="onboarding-skip" onPress={skipToHome}>
              <Text style={s.skip}>Salta</Text>
            </Pressable>
          </View>

          <View style={s.progressTrack}>
            <View style={[s.progressFill, { width: `${progress * 100}%` }]} />
          </View>
          <Text style={s.stepHint}>Passo {step + 1} di {STEPS}</Text>

          <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
            {step === 0 && (
              <View>
                <Text style={s.q}>Quanti anni hai?</Text>
                <Text style={s.help}>Ci aiuta a personalizzare le proposte. Niente di sensibile, promesso.</Text>
                <TextInput
                  testID="onboarding-age-input"
                  style={s.input}
                  placeholder="Es: 28"
                  placeholderTextColor={colors.onSurfaceTertiary}
                  keyboardType="number-pad"
                  value={age}
                  onChangeText={setAge}
                  maxLength={3}
                />
              </View>
            )}
            {step === 1 && (
              <View>
                <Text style={s.q}>Quanto sei alto/a?</Text>
                <Text style={s.help}>In centimetri. Utile per missioni di fitness.</Text>
                <TextInput
                  testID="onboarding-height-input"
                  style={s.input}
                  placeholder="Es: 175"
                  placeholderTextColor={colors.onSurfaceTertiary}
                  keyboardType="number-pad"
                  value={height}
                  onChangeText={setHeight}
                  maxLength={3}
                />
              </View>
            )}
            {step === 2 && (
              <View>
                <Text style={s.q}>Come ti identifichi?</Text>
                <Text style={s.help}>Opzionale.</Text>
                <View style={s.optGrid}>
                  {GENDERS.map((g) => (
                    <Pressable
                      key={g.id}
                      testID={`onboarding-gender-${g.id}`}
                      onPress={() => setGender(g.id)}
                      style={[s.optCard, gender === g.id && s.optCardActive]}
                    >
                      <Text style={[s.optText, gender === g.id && s.optTextActive]}>{g.label}</Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={[s.q, { marginTop: spacing.xl }]}>Stile di vita</Text>
                <View style={s.optGrid}>
                  {LIFESTYLES.map((l) => (
                    <Pressable
                      key={l.id}
                      testID={`onboarding-life-${l.id}`}
                      onPress={() => setLifestyle(l.id)}
                      style={[s.optCard, lifestyle === l.id && s.optCardActive]}
                    >
                      <Ionicons
                        name={l.icon as any}
                        size={18}
                        color={lifestyle === l.id ? colors.onBrandPrimary : colors.onSurface}
                      />
                      <Text style={[s.optText, lifestyle === l.id && s.optTextActive]}>{l.label}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
            {step === 3 && (
              <View>
                <Text style={s.q}>Quali sono i tuoi hobby?</Text>
                <Text style={s.help}>Scegline quanti vuoi. Sblocca badge in base alle scelte!</Text>
                <View style={s.optGrid}>
                  {HOBBIES.map((h) => (
                    <Pressable
                      key={h.id}
                      testID={`onboarding-hobby-${h.id}`}
                      onPress={() => toggleHobby(h.id)}
                      style={[s.optCard, hobbies.includes(h.id) && s.optCardActive]}
                    >
                      <Ionicons
                        name={h.icon as any}
                        size={18}
                        color={hobbies.includes(h.id) ? colors.onBrandPrimary : colors.onSurface}
                      />
                      <Text style={[s.optText, hobbies.includes(h.id) && s.optTextActive]}>{h.label}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}

            {error && <Text style={s.error}>{error}</Text>}
          </ScrollView>

          <SafeAreaView edges={['bottom']} style={s.ctaWrap}>
            <Pressable
              testID="onboarding-next"
              onPress={step === STEPS - 1 ? finish : next}
              disabled={!canNext() || submitting}
              style={({ pressed }) => [
                s.ctaShadow,
                (!canNext() || submitting) && { opacity: 0.5 },
                pressed && { opacity: 0.9 },
              ]}
            >
              <LinearGradient
                colors={colors.gradientCta}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={s.cta}
              >
                {submitting ? (
                  <ActivityIndicator color={colors.onBrandPrimary} />
                ) : (
                  <>
                    <Text style={s.ctaText}>
                      {step === STEPS - 1 ? (isEdit ? 'Salva modifiche' : 'Crea il personaggio') : 'Avanti'}
                    </Text>
                    <Ionicons name="arrow-forward" size={20} color={colors.onBrandPrimary} />
                  </>
                )}
              </LinearGradient>
            </Pressable>
          </SafeAreaView>
        </KeyboardAvoidingView>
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
    backgroundColor: colors.surfaceSecondary, alignItems: 'center', justifyContent: 'center',
  },
  title: { color: colors.onSurface, fontSize: fontSize.lg, fontWeight: '700' },
  skip: { color: colors.onSurfaceTertiary, fontSize: fontSize.base, fontWeight: '600' },
  progressTrack: {
    height: 6, backgroundColor: colors.surfaceSecondary,
    marginHorizontal: spacing.lg, borderRadius: radius.pill, overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: colors.brandPrimary, borderRadius: radius.pill },
  stepHint: { color: colors.onSurfaceTertiary, fontSize: fontSize.sm, marginHorizontal: spacing.lg, marginTop: 4 },
  body: { padding: spacing.lg, paddingBottom: spacing.xl },
  q: { color: colors.onSurface, fontSize: fontSize['2xl'], fontWeight: '800', marginTop: spacing.md, marginBottom: 4 },
  help: { color: colors.onSurfaceTertiary, fontSize: fontSize.base, marginBottom: spacing.lg },
  input: {
    backgroundColor: colors.surfaceSecondary, color: colors.onSurface,
    borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    fontSize: fontSize.xl, borderWidth: 1, borderColor: colors.border,
    fontWeight: '700',
  },
  optGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  optCard: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
    backgroundColor: colors.surfaceSecondary, paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.border,
  },
  optCardActive: { backgroundColor: colors.brandPrimary, borderColor: colors.brandPrimary },
  optText: { color: colors.onSurface, fontWeight: '600', fontSize: fontSize.base },
  optTextActive: { color: colors.onBrandPrimary, fontWeight: '700' },
  error: { color: colors.error, marginTop: spacing.md, fontSize: fontSize.base },
  ctaWrap: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  ctaShadow: { borderRadius: radius.md, overflow: 'hidden' },
  cta: {
    paddingVertical: spacing.lg, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
  },
  ctaText: { color: colors.onBrandPrimary, fontSize: fontSize.lg, fontWeight: '700' },
});
