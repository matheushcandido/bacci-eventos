import { Image } from 'react-native';
import { router } from 'expo-router';

import { spacing } from '../../components/theme';
import { Button, Card, Empty, ErrorText, Loading, Muted, Screen, Title } from '../../components/ui';
import { useEvents } from '../../lib/data';
import { formatDate } from '../../lib/format';

export default function EventsScreen() {
  const { data: events, loading, error } = useEvents();

  return (
    <Screen>
      <Button title="+ Novo evento" onPress={() => router.push('/event/new')} style={{ marginBottom: spacing.lg }} />
      <ErrorText error={error} />
      {loading ? (
        <Loading />
      ) : events.length === 0 ? (
        <Empty text="Nenhum evento cadastrado ainda." />
      ) : (
        events.map((ev) => (
          <Card key={ev.id} onPress={() => router.push(`/event/${ev.id}`)} style={{ padding: 0, overflow: 'hidden' }}>
            {ev.photo ? <Image source={{ uri: ev.photo }} style={{ width: '100%', aspectRatio: 16 / 9 }} /> : null}
            <Card style={{ marginBottom: 0, borderWidth: 0 }}>
              <Title>{ev.name}</Title>
              <Muted>
                {formatDate(ev.startDate.toDate())} até {formatDate(ev.endDate.toDate())}
              </Muted>
              {ev.description ? (
                <Muted style={{ marginTop: spacing.xs }}>
                  {ev.description.length > 120 ? `${ev.description.slice(0, 120)}…` : ev.description}
                </Muted>
              ) : null}
            </Card>
          </Card>
        ))
      )}
    </Screen>
  );
}
