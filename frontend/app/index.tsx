import { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { api } from '@/src/lib/api';
import { colors } from '@/src/lib/theme';

export default function Index() {
  const router = useRouter();

  useEffect(() => {
    (async () => {
      try {
        const has = await api.hasToken();
        if (!has) {
          router.replace('/auth');
          return;
        }
        const user = await api.me();
        router.replace(user.onboarding_done ? '/dashboard' : '/onboarding');
      } catch {
        await api.logout();
        router.replace('/auth');
      }
    })();
  }, [router]);

  return (
    <View style={styles.container} testID="splash-screen">
      <ActivityIndicator color={colors.brandPrimary} size="large" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
