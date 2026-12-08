import { Stack, router, useLocalSearchParams } from 'expo-router';
import { doc, getDoc } from '@react-native-firebase/firestore';
import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { colors, spacing } from '../../components/theme';
import { Button, Chip, Field, Loading, Muted, Screen, SectionTitle } from '../../components/ui';
import { COLLECTIONS, deleteSnackBar, saveSnackBar, useEvents, useProducts } from '../../lib/data';
import { db } from '../../lib/firebase';
import { formatMoney } from '../../lib/format';
import type { SnackBar } from '../../lib/types';

export default function SnackBarFormScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const { data: events } = useEvents();
  const { data: products, loading: loadingProducts } = useProducts();

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [eventId, setEventId] = useState<string | null>(null);
  const [productIds, setProductIds] = useState<string[]>([]);
  const [nameError, setNameError] = useState<string>();

  useEffect(() => {
    if (isNew) return;
    getDoc(doc(db, COLLECTIONS.snackBars, id))
      .then((snap) => {
        if (!snap.exists()) {
          router.back();
          return;
        }
        const sb = snap.data() as Omit<SnackBar, 'id'>;
        setName(sb.name);
        setDescription(sb.description ?? '');
        setEventId(sb.eventId ?? null);
        setProductIds(sb.productIds ?? []);
      })
      .catch((e) => Alert.alert('Erro ao carregar', String(e)))
      .finally(() => setLoading(false));
  }, [id, isNew]);

  const toggleProduct = (pid: string) =>
    setProductIds((list) => (list.includes(pid) ? list.filter((p) => p !== pid) : [...list, pid]));

  const handleSave = async () => {
    if (!name.trim()) {
      setNameError('Informe o nome da lanchonete.');
      return;
    }
    setSaving(true);
    try {
      // Só guarda produtos que ainda existem.
      const valid = productIds.filter((pid) => products.some((p) => p.id === pid));
      await saveSnackBar(isNew ? null : id, { name: name.trim(), description: description.trim(), eventId, productIds: valid });
      router.back();
    } catch (e) {
      Alert.alert('Erro ao salvar', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    Alert.alert('Excluir lanchonete', `Excluir "${name}"? As vendas já registradas continuam nos relatórios.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteSnackBar(id);
            router.back();
          } catch (e) {
            Alert.alert('Erro ao excluir', String(e));
          }
        },
      },
    ]);
  };

  if (loading) return <Loading />;

  return (
    <Screen>
      <Stack.Screen options={{ title: isNew ? 'Nova lanchonete' : 'Editar lanchonete' }} />
      <Field label="Nome *" value={name} onChangeText={(t) => { setName(t); setNameError(undefined); }} error={nameError} placeholder="Ex.: Barraca do pastel" />
      <Field label="Descrição" value={description} onChangeText={setDescription} multiline />

      <SectionTitle>Evento</SectionTitle>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        <Chip label="Nenhum" selected={eventId === null} onPress={() => setEventId(null)} />
        {events.map((ev) => (
          <Chip key={ev.id} label={ev.name} selected={eventId === ev.id} onPress={() => setEventId(ev.id)} />
        ))}
      </View>

      <SectionTitle>Produtos ({productIds.length} selecionados)</SectionTitle>
      {loadingProducts ? (
        <Loading />
      ) : products.length === 0 ? (
        <Muted>Cadastre produtos na aba Produtos para vinculá-los aqui.</Muted>
      ) : (
        products.map((p) => {
          const selected = productIds.includes(p.id);
          return (
            <Pressable
              key={p.id}
              onPress={() => toggleProduct(p.id)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                padding: spacing.md,
                marginBottom: spacing.xs,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: selected ? colors.primary : colors.border,
                backgroundColor: colors.card,
              }}
            >
              <Text style={{ fontSize: 18, marginRight: spacing.md }}>{selected ? '☑️' : '⬜'}</Text>
              <Text style={{ flex: 1, color: colors.text, fontSize: 16 }}>{p.name}</Text>
              <Text style={{ color: colors.muted }}>{formatMoney(p.priceCents)}</Text>
            </Pressable>
          );
        })
      )}

      <Button title="Salvar" onPress={handleSave} loading={saving} style={{ marginTop: spacing.xl }} />
      {!isNew ? <Button title="Excluir lanchonete" variant="danger" onPress={handleDelete} style={{ marginTop: spacing.md }} /> : null}
    </Screen>
  );
}
