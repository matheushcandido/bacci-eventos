import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from '../components/theme';
import { Button } from '../components/ui';
import { useAuth } from '../lib/auth';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [busy, setBusy] = useState(false);

  const handleLogin = async () => {
    setBusy(true);
    try {
      await signIn();
    } catch (e) {
      Alert.alert('Não foi possível entrar', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.logo}>⛪</Text>
      <Text style={styles.title}>Bacci Eventos</Text>
      <Text style={styles.subtitle}>Eventos e lanchonetes da igreja</Text>
      <Button title="Entrar com Google" onPress={handleLogin} loading={busy} style={styles.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, backgroundColor: colors.background },
  logo: { fontSize: 64, marginBottom: spacing.md },
  title: { fontSize: 28, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 16, color: colors.muted, marginTop: spacing.xs, marginBottom: spacing.xl * 2 },
  button: { alignSelf: 'stretch' },
});
