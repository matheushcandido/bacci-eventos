import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { PrinterCard } from '../../components/printer-card';
import { colors, spacing } from '../../components/theme';
import { Button, Card, Chip, Empty, Field, Loading, Muted, Row, Screen, SectionTitle } from '../../components/ui';
import { createSale, deleteSale, useEvents, useProducts, useSales, useSnackBars } from '../../lib/data';
import { formatMoney, formatTime, parseMoney } from '../../lib/format';
import { printSaleTickets, printingSupported, usePrinterSettings } from '../../lib/printer';
import { PAYMENT_LABELS, type PaymentMethod, type Sale, type SaleItem } from '../../lib/types';

const LAST_SNACKBAR_KEY = 'pdv:lastSnackBarId';

export default function PosScreen() {
  const { data: snackBars, loading: loadingSnackBars } = useSnackBars();
  const { data: products } = useProducts();
  const { data: events } = useEvents();
  const printerSettings = usePrinterSettings();
  const printEnabled = printingSupported && printerSettings.enabled;
  const [snackBarId, setSnackBarId] = useState<string | null>(null);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [payment, setPayment] = useState<PaymentMethod>('dinheiro');
  const [received, setReceived] = useState('');
  const [saving, setSaving] = useState(false);
  const { data: sales } = useSales(snackBarId);

  // Lembra a última lanchonete usada neste aparelho.
  useEffect(() => {
    AsyncStorage.getItem(LAST_SNACKBAR_KEY).then((v) => v && setSnackBarId((cur) => cur ?? v));
  }, []);

  const snackBar = snackBars.find((s) => s.id === snackBarId) ?? null;
  const menu = useMemo(
    () => (snackBar ? products.filter((p) => snackBar.productIds.includes(p.id)) : []),
    [snackBar, products],
  );

  const selectSnackBar = (id: string) => {
    if (Object.keys(cart).length && id !== snackBarId) setCart({});
    setSnackBarId(id);
    AsyncStorage.setItem(LAST_SNACKBAR_KEY, id);
  };

  const changeQty = (productId: string, delta: number) =>
    setCart((c) => {
      const qty = (c[productId] ?? 0) + delta;
      const next = { ...c };
      if (qty <= 0) delete next[productId];
      else next[productId] = qty;
      return next;
    });

  const items = menu
    .filter((p) => cart[p.id])
    .map((p) => ({ productId: p.id, name: p.name, unitPriceCents: p.priceCents, quantity: cart[p.id] }));
  const totalCents = items.reduce((sum, i) => sum + i.unitPriceCents * i.quantity, 0);
  const receivedCents = parseMoney(received);
  const change = payment === 'dinheiro' && receivedCents !== null ? receivedCents - totalCents : null;

  const finishSale = async () => {
    if (!snackBar || items.length === 0) return;
    if (change !== null && change < 0) {
      Alert.alert('Valor insuficiente', 'O valor recebido é menor que o total.');
      return;
    }
    setSaving(true);
    try {
      const saleId = await createSale({ snackBarId: snackBar.id, eventId: snackBar.eventId, items, totalCents, paymentMethod: payment });
      setCart({});
      setReceived('');
      setPayment('dinheiro');
      const summary = change && change > 0 ? `Troco: ${formatMoney(change)}` : formatMoney(totalCents);
      if (printEnabled) {
        printTickets(saleId, snackBar.eventId, snackBar.name, items, new Date(), summary);
      } else {
        Alert.alert('Venda registrada', summary);
      }
    } catch (e) {
      Alert.alert('Erro ao registrar venda', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  /** Imprime um ticket por unidade. Se falhar, a venda continua salva e dá para tentar de novo. */
  const printTickets = async (
    saleId: string,
    eventId: string | null,
    snackBarName: string,
    saleItems: SaleItem[],
    date: Date,
    summary?: string,
  ) => {
    const eventName = events.find((e) => e.id === eventId)?.name ?? null;
    try {
      await printSaleTickets(saleItems, { saleId, eventName, snackBarName, date });
      if (summary) Alert.alert('Venda registrada', summary);
    } catch (e) {
      Alert.alert(
        summary ? 'Venda registrada, mas os tickets não imprimiram' : 'Falha na impressão',
        `${summary ? `${summary}\n\n` : ''}${e instanceof Error ? e.message : String(e)}`,
        [
          { text: 'Agora não', style: 'cancel' },
          { text: 'Tentar de novo', onPress: () => printTickets(saleId, eventId, snackBarName, saleItems, date) },
        ],
      );
    }
  };

  const reprint = (s: Sale) => {
    const name = snackBars.find((b) => b.id === s.snackBarId)?.name ?? '';
    const units = s.items.reduce((n, i) => n + i.quantity, 0);
    Alert.alert('Reimprimir tickets', `Imprimir de novo os ${units} ticket(s) desta venda?`, [
      { text: 'Voltar', style: 'cancel' },
      { text: 'Imprimir', onPress: () => printTickets(s.id, s.eventId, name, s.items, s.createdAt?.toDate() ?? new Date()) },
    ]);
  };

  const recent = [...sales]
    .sort((a, b) => (b.createdAt?.toMillis() ?? Date.now()) - (a.createdAt?.toMillis() ?? Date.now()))
    .slice(0, 5);

  const cancelSale = (id: string, total: number) =>
    Alert.alert('Cancelar venda', `Cancelar a venda de ${formatMoney(total)}? Ela sai dos relatórios.`, [
      { text: 'Voltar', style: 'cancel' },
      { text: 'Cancelar venda', style: 'destructive', onPress: () => deleteSale(id).catch((e) => Alert.alert('Erro', String(e))) },
    ]);

  if (loadingSnackBars) return <Loading />;
  if (snackBars.length === 0) {
    return (
      <Screen>
        <Empty text="Cadastre uma lanchonete com produtos para começar a vender." />
      </Screen>
    );
  }

  return (
    <Screen>
      <PrinterCard />
      <SectionTitle>Lanchonete</SectionTitle>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {snackBars.map((s) => (
          <Chip key={s.id} label={s.name} selected={s.id === snackBarId} onPress={() => selectSnackBar(s.id)} />
        ))}
      </View>

      {!snackBar ? (
        <Muted style={{ marginTop: spacing.md }}>Escolha a lanchonete acima.</Muted>
      ) : menu.length === 0 ? (
        <Muted style={{ marginTop: spacing.md }}>Esta lanchonete não tem produtos vinculados.</Muted>
      ) : (
        <>
          <SectionTitle>Produtos</SectionTitle>
          <View style={styles.grid}>
            {menu.map((p) => (
              <Pressable key={p.id} onPress={() => changeQty(p.id, 1)} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.7 }]}>
                {cart[p.id] ? <Text style={styles.badge}>{cart[p.id]}</Text> : null}
                <Text style={styles.tileName} numberOfLines={2}>{p.name}</Text>
                <Text style={styles.tilePrice}>{formatMoney(p.priceCents)}</Text>
              </Pressable>
            ))}
          </View>

          <SectionTitle>Venda atual</SectionTitle>
          <Card>
            {items.length === 0 ? (
              <Muted>Toque nos produtos para adicionar.</Muted>
            ) : (
              items.map((i) => (
                <Row key={i.productId} style={{ marginBottom: spacing.sm }}>
                  <Text style={{ flex: 1, color: colors.text }}>{i.name}</Text>
                  <Pressable onPress={() => changeQty(i.productId, -1)} style={styles.qtyBtn}><Text style={styles.qtyText}>−</Text></Pressable>
                  <Text style={{ width: 28, textAlign: 'center', color: colors.text }}>{i.quantity}</Text>
                  <Pressable onPress={() => changeQty(i.productId, 1)} style={styles.qtyBtn}><Text style={styles.qtyText}>+</Text></Pressable>
                  <Text style={{ width: 90, textAlign: 'right', color: colors.text }}>{formatMoney(i.unitPriceCents * i.quantity)}</Text>
                </Row>
              ))
            )}
            <Row style={{ justifyContent: 'space-between', marginTop: spacing.sm }}>
              <Text style={styles.total}>Total</Text>
              <Text style={styles.total}>{formatMoney(totalCents)}</Text>
            </Row>
          </Card>

          <SectionTitle>Pagamento</SectionTitle>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((m) => (
              <Chip key={m} label={PAYMENT_LABELS[m]} selected={payment === m} onPress={() => setPayment(m)} />
            ))}
          </View>
          {payment === 'dinheiro' ? (
            <>
              <Field label="Valor recebido (opcional)" value={received} onChangeText={setReceived} keyboardType="decimal-pad" placeholder="0,00" />
              {change !== null ? (
                <Text style={{ marginBottom: spacing.md, fontSize: 16, color: change < 0 ? colors.danger : colors.success }}>
                  {change < 0 ? `Faltam ${formatMoney(-change)}` : `Troco: ${formatMoney(change)}`}
                </Text>
              ) : null}
            </>
          ) : null}

          <Button title={`Finalizar venda · ${formatMoney(totalCents)}`} onPress={finishSale} loading={saving} disabled={items.length === 0} />
          {items.length > 0 ? <Button title="Limpar" variant="secondary" onPress={() => setCart({})} style={{ marginTop: spacing.sm }} /> : null}

          {recent.length > 0 ? (
            <>
              <SectionTitle>Últimas vendas</SectionTitle>
              {recent.map((s) => (
                <Card key={s.id} style={{ padding: spacing.md }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Text style={{ flex: 1, fontWeight: '600', color: colors.text }}>
                      {s.createdAt ? formatTime(s.createdAt.toDate()) : 'agora'} · {formatMoney(s.totalCents)} · {PAYMENT_LABELS[s.paymentMethod]}
                    </Text>
                    <Row style={{ gap: spacing.md }}>
                      {printEnabled ? (
                        <Pressable hitSlop={8} onPress={() => reprint(s)}>
                          <Text style={{ color: colors.primary }}>Reimprimir</Text>
                        </Pressable>
                      ) : null}
                      <Pressable hitSlop={8} onPress={() => cancelSale(s.id, s.totalCents)}>
                        <Text style={{ color: colors.danger }}>Cancelar</Text>
                      </Pressable>
                    </Row>
                  </Row>
                  <Muted>{s.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}</Muted>
                </Card>
              ))}
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    width: '31.5%',
    minHeight: 84,
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
    justifyContent: 'space-between',
  },
  tileName: { fontSize: 14, fontWeight: '600', color: colors.text },
  tilePrice: { fontSize: 13, color: colors.primary, fontWeight: '700' },
  badge: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: colors.primary,
    color: colors.primaryText,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    textAlign: 'center',
    lineHeight: 22,
    fontSize: 12,
    fontWeight: '700',
    overflow: 'hidden',
  },
  qtyBtn: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  qtyText: { fontSize: 18, color: colors.primary, fontWeight: '700' },
  total: { fontSize: 18, fontWeight: '800', color: colors.text },
});
