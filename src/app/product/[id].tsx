import { Stack, router, useLocalSearchParams } from 'expo-router';
import { doc, getDoc } from '@react-native-firebase/firestore';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { spacing } from '../../components/theme';
import { Button, Field, Loading, Screen } from '../../components/ui';
import { COLLECTIONS, deleteProduct, saveProduct } from '../../lib/data';
import { db } from '../../lib/firebase';
import { centsToInput, parseMoney } from '../../lib/format';
import type { Product } from '../../lib/types';

export default function ProductFormScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [errors, setErrors] = useState<{ name?: string; price?: string }>({});

  useEffect(() => {
    if (isNew) return;
    getDoc(doc(db, COLLECTIONS.products, id))
      .then((snap) => {
        if (!snap.exists()) {
          router.back();
          return;
        }
        const p = snap.data() as Omit<Product, 'id'>;
        setName(p.name);
        setDescription(p.description ?? '');
        setPrice(centsToInput(p.priceCents));
      })
      .catch((e) => Alert.alert('Erro ao carregar', String(e)))
      .finally(() => setLoading(false));
  }, [id, isNew]);

  const handleSave = async () => {
    const priceCents = parseMoney(price);
    const newErrors = {
      name: name.trim() ? undefined : 'Informe o nome do produto.',
      price: priceCents === null ? 'Informe um preço válido, ex.: 7,50' : undefined,
    };
    setErrors(newErrors);
    if (newErrors.name || newErrors.price || priceCents === null) return;

    setSaving(true);
    try {
      await saveProduct(isNew ? null : id, { name: name.trim(), description: description.trim(), priceCents });
      router.back();
    } catch (e) {
      Alert.alert('Erro ao salvar', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    Alert.alert('Excluir produto', `Excluir "${name}"? Ele será removido das lanchonetes. As vendas já feitas continuam nos relatórios.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteProduct(id);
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
      <Stack.Screen options={{ title: isNew ? 'Novo produto' : 'Editar produto' }} />
      <Field label="Nome *" value={name} onChangeText={setName} error={errors.name} placeholder="Ex.: Pastel de carne" />
      <Field label="Descrição" value={description} onChangeText={setDescription} multiline />
      <Field label="Preço (R$) *" value={price} onChangeText={setPrice} error={errors.price} keyboardType="decimal-pad" placeholder="0,00" />
      <Button title="Salvar" onPress={handleSave} loading={saving} style={{ marginTop: spacing.md }} />
      {!isNew ? <Button title="Excluir produto" variant="danger" onPress={handleDelete} style={{ marginTop: spacing.md }} /> : null}
    </Screen>
  );
}
