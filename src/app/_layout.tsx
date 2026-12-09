import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { colors } from '../components/theme';
import { Loading } from '../components/ui';
import { AuthProvider, useAuth } from '../lib/auth';

function RootNavigator() {
  const { user, allowed, loading } = useAuth();
  if (loading) return <Loading />;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: colors.primaryText,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Protected guard={!user}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!!user && !allowed}>
        <Stack.Screen name="unauthorized" options={{ title: 'Acesso pendente' }} />
      </Stack.Protected>
      <Stack.Protected guard={!!user && allowed}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="event/[id]" options={{ title: 'Evento' }} />
        <Stack.Screen name="snackbar/[id]" options={{ title: 'Lanchonete' }} />
        <Stack.Screen name="product/[id]" options={{ title: 'Produto' }} />
        <Stack.Screen name="account" options={{ title: 'Conta' }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="light" />
      <RootNavigator />
    </AuthProvider>
  );
}
