import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/src/lib/api';
import { colors, spacing, radius, fontSize } from '@/src/lib/theme';

export default function AuthScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    if (!email || !password) {
      setError('Inserisci email e password');
      return;
    }
    if (mode === 'register' && !name.trim()) {
      setError('Inserisci il tuo nome');
      return;
    }
    setLoading(true);
    try {
      if (mode === 'login') {
        await api.login(email.trim(), password);
        router.replace('/dashboard');
      } else {
        const user = await api.register(email.trim(), password, name.trim());
        router.replace(user.onboarding_done ? '/dashboard' : '/onboarding');
      }
    } catch (e: any) {
      setError(e.message || 'Errore di autenticazione');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root} testID="auth-screen">
      <LinearGradient
        colors={['#1A1C23', '#0D0E11']}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.header}>
              <View style={styles.logoCircle}>
                <Ionicons name="game-controller" size={36} color={colors.brandPrimary} />
              </View>
              <Text style={styles.title}>GDR Personale</Text>
              <Text style={styles.subtitle}>
                Trasforma la tua vita in un&apos;avventura.
              </Text>
            </View>

            <View style={styles.tabs}>
              <Pressable
                testID="auth-tab-login"
                onPress={() => setMode('login')}
                style={[styles.tab, mode === 'login' && styles.tabActive]}
              >
                <Text style={[styles.tabText, mode === 'login' && styles.tabTextActive]}>
                  Accedi
                </Text>
              </Pressable>
              <Pressable
                testID="auth-tab-register"
                onPress={() => setMode('register')}
                style={[styles.tab, mode === 'register' && styles.tabActive]}
              >
                <Text style={[styles.tabText, mode === 'register' && styles.tabTextActive]}>
                  Registrati
                </Text>
              </Pressable>
            </View>

            <View style={styles.form}>
              {mode === 'register' && (
                <View style={styles.field}>
                  <Text style={styles.label}>Nome</Text>
                  <TextInput
                    testID="auth-name-input"
                    style={styles.input}
                    placeholder="Il tuo nome avventuriero"
                    placeholderTextColor={colors.onSurfaceTertiary}
                    value={name}
                    onChangeText={setName}
                  />
                </View>
              )}
              <View style={styles.field}>
                <Text style={styles.label}>Email</Text>
                <TextInput
                  testID="auth-email-input"
                  style={styles.input}
                  placeholder="tu@email.com"
                  placeholderTextColor={colors.onSurfaceTertiary}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={email}
                  onChangeText={setEmail}
                />
              </View>
              <View style={styles.field}>
                <Text style={styles.label}>Password</Text>
                <TextInput
                  testID="auth-password-input"
                  style={styles.input}
                  placeholder="Almeno 6 caratteri"
                  placeholderTextColor={colors.onSurfaceTertiary}
                  secureTextEntry
                  value={password}
                  onChangeText={setPassword}
                />
              </View>

              {error && (
                <Text testID="auth-error" style={styles.error}>
                  {error}
                </Text>
              )}
            </View>

            <Pressable
              testID="auth-submit-button"
              onPress={submit}
              disabled={loading}
              style={({ pressed }) => [
                styles.cta,
                pressed && { opacity: 0.85 },
                loading && { opacity: 0.6 },
              ]}
            >
              {loading ? (
                <ActivityIndicator color={colors.onBrandPrimary} />
              ) : (
                <Text style={styles.ctaText}>
                  {mode === 'login' ? 'Entra nel GDR' : "Inizia l'avventura"}
                </Text>
              )}
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing['2xl'],
    justifyContent: 'center',
  },
  header: { alignItems: 'center', marginBottom: spacing['2xl'] },
  logoCircle: {
    width: 72,
    height: 72,
    borderRadius: radius.pill,
    backgroundColor: colors.brandTertiary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.brandPrimary,
  },
  title: {
    color: colors.onSurface,
    fontSize: fontSize['3xl'],
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  subtitle: {
    color: colors.onSurfaceTertiary,
    fontSize: fontSize.base,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.pill,
    padding: 4,
    marginBottom: spacing.xl,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderRadius: radius.pill,
  },
  tabActive: { backgroundColor: colors.brandPrimary },
  tabText: { color: colors.onSurfaceTertiary, fontWeight: '600', fontSize: fontSize.base },
  tabTextActive: { color: colors.onBrandPrimary },
  form: { marginBottom: spacing.xl },
  field: { marginBottom: spacing.lg },
  label: {
    color: colors.onSurfaceSecondary,
    fontSize: fontSize.sm,
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  input: {
    backgroundColor: colors.surfaceSecondary,
    color: colors.onSurface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: fontSize.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  error: {
    color: colors.error,
    fontSize: fontSize.base,
    marginTop: spacing.sm,
  },
  cta: {
    backgroundColor: colors.brandPrimary,
    paddingVertical: spacing.lg,
    borderRadius: radius.md,
    alignItems: 'center',
  },
  ctaText: {
    color: colors.onBrandPrimary,
    fontSize: fontSize.lg,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
