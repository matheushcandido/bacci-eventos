import { Text, View } from 'react-native';

import { colors, spacing } from '../components/theme';
import { Button, Card, Muted, Title } from '../components/ui';
import { useAuth } from '../lib/auth';

export default function UnauthorizedScreen() {
  const { user, signOut, recheckAccess } = useAuth();
  return (
    <View style={{ flex: 1, padding: spacing.lg, backgroundColor: colors.background }}>
      <Card>
        <Title>Seu acesso ainda não foi liberado</Title>
        <Muted style={{ marginTop: spacing.sm }}>
          Peça a um administrador para liberar o e-mail abaixo no app.
        </Muted>
        <Text style={{ fontSize: 16, fontWeight: '600', marginTop: spacing.md, color: colors.text }}>{user?.email}</Text>
      </Card>
      <Button title="Verificar novamente" onPress={recheckAccess} style={{ marginBottom: spacing.sm }} />
      <Button title="Sair" variant="secondary" onPress={signOut} />
    </View>
  );
}
