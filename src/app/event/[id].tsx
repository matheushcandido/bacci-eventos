import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Timestamp, doc, getDoc } from '@react-native-firebase/firestore';
import { useEffect, useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';

import { colors, spacing } from '../../components/theme';
import { Button, Card, DateField, Field, Loading, Muted, Row, Screen, SectionTitle } from '../../components/ui';
import { COLLECTIONS, deleteEvent, saveEvent } from '../../lib/data';
import { db } from '../../lib/firebase';
import { endOfDay, formatDayWithWeekday, startOfDay } from '../../lib/format';
import { pickEventPhoto } from '../../lib/image';
import type { ChurchEvent } from '../../lib/types';

type SlotForm = { date: Date; opensAt: string; closesAt: string };

function timeToDate(base: Date, hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(base.getFullYear(), base.getMonth(), base.getDate(), h, m);
}

function dateToTime(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export default function EventFormScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [startDate, setStartDate] = useState(startOfDay(new Date()));
  const [endDate, setEndDate] = useState(startOfDay(new Date()));
  const [schedule, setSchedule] = useState<SlotForm[]>([]);
  const [nameError, setNameError] = useState<string>();

  useEffect(() => {
    if (isNew) return;
    getDoc(doc(db, COLLECTIONS.events, id))
      .then((snap) => {
        if (!snap.exists()) {
          Alert.alert('Evento não encontrado');
          router.back();
          return;
        }
        const ev = snap.data() as Omit<ChurchEvent, 'id'>;
        setName(ev.name);
        setDescription(ev.description ?? '');
        setPhoto(ev.photo ?? null);
        setStartDate(ev.startDate.toDate());
        setEndDate(ev.endDate.toDate());
        setSchedule((ev.schedule ?? []).map((s) => ({ ...s, date: s.date.toDate() })));
      })
      .catch((e) => Alert.alert('Erro ao carregar', String(e)))
      .finally(() => setLoading(false));
  }, [id, isNew]);

  const choosePhoto = async (source: 'library' | 'camera') => {
    try {
      const uri = await pickEventPhoto(source);
      if (uri) setPhoto(uri);
    } catch (e) {
      Alert.alert('Foto', e instanceof Error ? e.message : String(e));
    }
  };

  const generateSchedule = () => {
    const slots: SlotForm[] = [];
    const cursor = startOfDay(startDate);
    const last = startOfDay(endDate);
    while (cursor <= last && slots.length < 60) {
      slots.push({ date: new Date(cursor), opensAt: '18:00', closesAt: '22:00' });
      cursor.setDate(cursor.getDate() + 1);
    }
    setSchedule(slots);
  };

  const updateSlot = (index: number, patch: Partial<SlotForm>) =>
    setSchedule((list) => list.map((s, i) => (i === index ? { ...s, ...patch } : s)));

  const handleSave = async () => {
    if (!name.trim()) {
      setNameError('Informe o nome do evento.');
      return;
    }
    if (endDate < startDate) {
      Alert.alert('Datas inválidas', 'A data de fim precisa ser igual ou depois da data de início.');
      return;
    }
    const badSlot = schedule.find((s) => s.closesAt <= s.opensAt);
    if (badSlot) {
      Alert.alert('Expediente inválido', `Em ${formatDayWithWeekday(badSlot.date)} o horário de fechamento é antes da abertura.`);
      return;
    }
    setSaving(true);
    try {
      await saveEvent(isNew ? null : id, {
        name: name.trim(),
        description: description.trim(),
        photo,
        startDate: Timestamp.fromDate(startOfDay(startDate)),
        endDate: Timestamp.fromDate(endOfDay(endDate)),
        schedule: [...schedule]
          .sort((a, b) => a.date.getTime() - b.date.getTime() || a.opensAt.localeCompare(b.opensAt))
          .map((s) => ({ date: Timestamp.fromDate(startOfDay(s.date)), opensAt: s.opensAt, closesAt: s.closesAt })),
      });
      router.back();
    } catch (e) {
      Alert.alert('Erro ao salvar', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    Alert.alert('Excluir evento', `Excluir "${name}"? As lanchonetes ligadas a ele ficarão sem evento.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteEvent(id);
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
      <Stack.Screen options={{ title: isNew ? 'Novo evento' : 'Editar evento' }} />

      <Field label="Nome *" value={name} onChangeText={(t) => { setName(t); setNameError(undefined); }} error={nameError} placeholder="Ex.: Festa Junina 2027" />
      <Field label="Descrição" value={description} onChangeText={setDescription} multiline placeholder="Detalhes do evento" />

      <SectionTitle>Foto</SectionTitle>
      {photo ? (
        <View style={{ marginBottom: spacing.sm }}>
          <Image source={{ uri: photo }} style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 10 }} />
        </View>
      ) : (
        <Muted style={{ marginBottom: spacing.sm }}>Nenhuma foto selecionada.</Muted>
      )}
      <Row style={{ marginBottom: spacing.md }}>
        <Button title="Galeria" variant="secondary" onPress={() => choosePhoto('library')} style={{ flex: 1 }} />
        <Button title="Câmera" variant="secondary" onPress={() => choosePhoto('camera')} style={{ flex: 1 }} />
        {photo ? <Button title="Remover" variant="danger" onPress={() => setPhoto(null)} style={{ flex: 1 }} /> : null}
      </Row>

      <SectionTitle>Período</SectionTitle>
      <Row>
        <DateField label="Início" value={startDate} onChange={(d) => { setStartDate(d); if (d > endDate) setEndDate(d); }} style={{ flex: 1 }} />
        <DateField label="Fim" value={endDate} onChange={setEndDate} style={{ flex: 1 }} />
      </Row>

      <SectionTitle>Expediente</SectionTitle>
      <Muted style={{ marginBottom: spacing.sm }}>Dias e horários em que o evento funciona.</Muted>
      {schedule.map((slot, index) => (
        <Card key={index} style={{ padding: spacing.md }}>
          <Row style={{ justifyContent: 'space-between', marginBottom: spacing.xs }}>
            <Text style={{ fontWeight: '600', color: colors.text }}>{formatDayWithWeekday(slot.date)}</Text>
            <Pressable hitSlop={8} onPress={() => setSchedule((l) => l.filter((_, i) => i !== index))}>
              <Text style={{ color: colors.danger }}>Remover</Text>
            </Pressable>
          </Row>
          <Row>
            <DateField label="Dia" value={slot.date} onChange={(d) => updateSlot(index, { date: d })} style={{ flex: 1.3, marginBottom: 0 }} />
            <DateField label="Abre" mode="time" value={timeToDate(slot.date, slot.opensAt)} onChange={(d) => updateSlot(index, { opensAt: dateToTime(d) })} style={{ flex: 1, marginBottom: 0 }} />
            <DateField label="Fecha" mode="time" value={timeToDate(slot.date, slot.closesAt)} onChange={(d) => updateSlot(index, { closesAt: dateToTime(d) })} style={{ flex: 1, marginBottom: 0 }} />
          </Row>
        </Card>
      ))}
      <Row style={{ marginBottom: spacing.xl }}>
        <Button
          title="+ Adicionar dia"
          variant="secondary"
          onPress={() => setSchedule((l) => [...l, { date: l.length ? new Date(l[l.length - 1].date.getTime() + 86400000) : startDate, opensAt: '18:00', closesAt: '22:00' }])}
          style={{ flex: 1 }}
        />
        <Button title="Preencher período" variant="secondary" onPress={generateSchedule} style={{ flex: 1 }} />
      </Row>

      <Button title="Salvar" onPress={handleSave} loading={saving} />
      {!isNew ? <Button title="Excluir evento" variant="danger" onPress={handleDelete} style={{ marginTop: spacing.md }} /> : null}
    </Screen>
  );
}
