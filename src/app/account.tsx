import { useState } from 'react';
import { Alert, Pressable, Text } from 'react-native';

import { colors, spacing } from '../components/theme';
import { Button, Card, Field, Muted, Row, Screen, SectionTitle, Title } from '../components/ui';
import { useAuth } from '../lib/auth';
import { allowEmail, revokeEmail, useAllowlist } from '../lib/data';

export default function AccountScreen() {
  const { user, signOut } = useAuth();
  const { data: allowed } = useAllowlist();
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const myEmail = user?.email?.toLowerCase();

  const add = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      Alert.alert('E-mail inválido', 'Digite o e-mail da conta Google da pessoa.');
      return;
    }
    setSaving(true);
    try {
      await allowEmail(email);
      setEmail('');
    } catch (e) {
      Alert.alert('Erro', String(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = (target: string) =>
    Alert.alert('Remover acesso', `Remover o acesso de ${target}?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Remover', style: 'destructive', onPress: () => revokeEmail(target).catch((e) => Alert.alert('Erro', String(e))) },
    ]);

  return (
    <Screen>
      <Card>
        <Title>{user?.displayName ?? 'Usuário'}</Title>
        <Muted>{user?.email}</Muted>
      </Card>
      <Button title="Sair" variant="secondary" onPress={signOut} />

      <SectionTitle>Pessoas com acesso</SectionTitle>
      <Muted style={{ marginBottom: spacing.sm }}>
        Só os e-mails desta lista conseguem usar o app depois de entrar com o Google.
      </Muted>
      {allowed.map((a) => (
        <Card key={a.id} style={{ padding: spacing.md }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ color: colors.text, flex: 1 }}>{a.id}</Text>
            {a.id !== myEmail ? (
              <Pressable hitSlop={8} onPress={() => remove(a.id)}>
                <Text style={{ color: colors.danger }}>Remover</Text>
              </Pressable>
            ) : (
              <Muted>você</Muted>
            )}
          </Row>
        </Card>
      ))}
      <Field label="Liberar novo e-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="pessoa@gmail.com" />
      <Button title="Liberar acesso" onPress={add} loading={saving} />
    </Screen>
  );
}
