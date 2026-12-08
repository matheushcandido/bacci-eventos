import { router } from 'expo-router';

import { spacing } from '../../components/theme';
import { Button, Card, Empty, ErrorText, Loading, Muted, Screen, Title } from '../../components/ui';
import { useEvents, useSnackBars } from '../../lib/data';

export default function SnackBarsScreen() {
  const { data: snackBars, loading, error } = useSnackBars();
  const { data: events } = useEvents();
  const eventName = (id: string | null) => events.find((e) => e.id === id)?.name;

  return (
    <Screen>
      <Button title="+ Nova lanchonete" onPress={() => router.push('/snackbar/new')} style={{ marginBottom: spacing.lg }} />
      <ErrorText error={error} />
      {loading ? (
        <Loading />
      ) : snackBars.length === 0 ? (
        <Empty text="Nenhuma lanchonete cadastrada ainda." />
      ) : (
        snackBars.map((sb) => (
          <Card key={sb.id} onPress={() => router.push(`/snackbar/${sb.id}`)}>
            <Title>{sb.name}</Title>
            <Muted>Evento: {eventName(sb.eventId) ?? 'nenhum'}</Muted>
            <Muted>
              {sb.productIds.length} {sb.productIds.length === 1 ? 'produto' : 'produtos'}
            </Muted>
          </Card>
        ))
      )}
    </Screen>
  );
}
