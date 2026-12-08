import { router } from 'expo-router';
import { Text } from 'react-native';

import { colors, spacing } from '../../components/theme';
import { Button, Card, Empty, ErrorText, Loading, Muted, Row, Screen, Title } from '../../components/ui';
import { useProducts } from '../../lib/data';
import { formatMoney } from '../../lib/format';

export default function ProductsScreen() {
  const { data: products, loading, error } = useProducts();

  return (
    <Screen>
      <Button title="+ Novo produto" onPress={() => router.push('/product/new')} style={{ marginBottom: spacing.lg }} />
      <ErrorText error={error} />
      {loading ? (
        <Loading />
      ) : products.length === 0 ? (
        <Empty text="Nenhum produto cadastrado ainda." />
      ) : (
        products.map((p) => (
          <Card key={p.id} onPress={() => router.push(`/product/${p.id}`)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Title>{p.name}</Title>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.primary }}>{formatMoney(p.priceCents)}</Text>
            </Row>
            {p.description ? <Muted>{p.description}</Muted> : null}
          </Card>
        ))
      )}
    </Screen>
  );
}
