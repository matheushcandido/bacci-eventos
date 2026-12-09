import { useMemo, useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from '../../components/theme';
import { Button, Card, Chip, DateField, Empty, ErrorText, Loading, Muted, Row, Screen, SectionTitle } from '../../components/ui';
import { useEvents, useSales, useSnackBars } from '../../lib/data';
import { endOfDay, formatDate, formatMoney, startOfDay } from '../../lib/format';
import { buildReport, filterByPeriod, type SalesReport } from '../../lib/reports';
import { PAYMENT_LABELS, type PaymentMethod } from '../../lib/types';

type Period = 'today' | '7d' | 'month' | 'event' | 'all' | 'custom';

const PERIOD_LABELS: Record<Period, string> = {
  today: 'Hoje',
  '7d': '7 dias',
  month: 'Este mês',
  event: 'Período do evento',
  all: 'Tudo',
  custom: 'Escolher datas',
};

function reportAsText(title: string, periodLabel: string, r: SalesReport): string {
  const lines = [
    `📊 ${title}`,
    `Período: ${periodLabel}`,
    '',
    `Faturamento: ${formatMoney(r.totalCents)}`,
    `Vendas: ${r.count} · Ticket médio: ${formatMoney(r.averageCents)}`,
    `Itens vendidos: ${r.itemsSold}`,
    '',
    'Por forma de pagamento:',
    ...(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map(
      (m) => `• ${PAYMENT_LABELS[m]}: ${formatMoney(r.byPayment[m].totalCents)} (${r.byPayment[m].count})`,
    ),
    '',
    'Por produto:',
    ...r.byProduct.map((p) => `• ${p.quantity}x ${p.name}: ${formatMoney(p.totalCents)}`),
  ];
  return lines.join('\n');
}

export default function ReportsScreen() {
  const { data: snackBars, loading: loadingSnackBars } = useSnackBars();
  const { data: events } = useEvents();
  const [snackBarId, setSnackBarId] = useState<string | 'all'>('all');
  const [period, setPeriod] = useState<Period>('today');
  const [customFrom, setCustomFrom] = useState(startOfDay(new Date()));
  const [customTo, setCustomTo] = useState(startOfDay(new Date()));
  const { data: sales, loading, error } = useSales(snackBarId);

  const snackBar = snackBars.find((s) => s.id === snackBarId) ?? null;
  const event = snackBar?.eventId ? events.find((e) => e.id === snackBar.eventId) ?? null : null;
  const periodOptions = (Object.keys(PERIOD_LABELS) as Period[]).filter((p) => p !== 'event' || event);
  const effectivePeriod: Period = period === 'event' && !event ? 'all' : period;

  const [from, to] = useMemo((): [Date | null, Date | null] => {
    const now = new Date();
    switch (effectivePeriod) {
      case 'today':
        return [startOfDay(now), endOfDay(now)];
      case '7d':
        return [startOfDay(new Date(now.getTime() - 6 * 86400000)), endOfDay(now)];
      case 'month':
        return [new Date(now.getFullYear(), now.getMonth(), 1), endOfDay(now)];
      case 'event':
        return event ? [event.startDate.toDate(), event.endDate.toDate()] : [null, null];
      case 'custom':
        return [startOfDay(customFrom), endOfDay(customTo)];
      default:
        return [null, null];
    }
  }, [effectivePeriod, event, customFrom, customTo]);

  const report = useMemo(() => buildReport(filterByPeriod(sales, from, to)), [sales, from, to]);
  const periodLabel = from && to ? `${formatDate(from)} a ${formatDate(to)}` : 'todo o período';
  const title = snackBar ? snackBar.name : 'Todas as lanchonetes';
  const maxProduct = Math.max(1, ...report.byProduct.map((p) => p.totalCents));

  if (loadingSnackBars) return <Loading />;

  return (
    <Screen>
      <SectionTitle>Lanchonete</SectionTitle>
      <View style={styles.wrap}>
        <Chip label="Todas" selected={snackBarId === 'all'} onPress={() => setSnackBarId('all')} />
        {snackBars.map((s) => (
          <Chip key={s.id} label={s.name} selected={s.id === snackBarId} onPress={() => setSnackBarId(s.id)} />
        ))}
      </View>

      <SectionTitle>Período</SectionTitle>
      <View style={styles.wrap}>
        {periodOptions.map((p) => (
          <Chip key={p} label={PERIOD_LABELS[p]} selected={effectivePeriod === p} onPress={() => setPeriod(p)} />
        ))}
      </View>
      {effectivePeriod === 'custom' ? (
        <Row>
          <DateField label="De" value={customFrom} onChange={setCustomFrom} style={{ flex: 1 }} />
          <DateField label="Até" value={customTo} onChange={setCustomTo} style={{ flex: 1 }} />
        </Row>
      ) : null}
      <Muted style={{ marginBottom: spacing.md }}>{periodLabel}</Muted>

      <ErrorText error={error} />
      {loading ? (
        <Loading />
      ) : report.count === 0 ? (
        <Empty text="Nenhuma venda neste período." />
      ) : (
        <>
          <View style={styles.kpis}>
            <Kpi label="Faturamento" value={formatMoney(report.totalCents)} />
            <Kpi label="Vendas" value={String(report.count)} />
            <Kpi label="Ticket médio" value={formatMoney(report.averageCents)} />
            <Kpi label="Itens vendidos" value={String(report.itemsSold)} />
          </View>

          <SectionTitle>Por forma de pagamento</SectionTitle>
          <Card>
            {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((m) => (
              <Row key={m} style={styles.line}>
                <Text style={styles.lineLabel}>{PAYMENT_LABELS[m]}</Text>
                <Muted>{report.byPayment[m].count} vendas</Muted>
                <Text style={styles.lineValue}>{formatMoney(report.byPayment[m].totalCents)}</Text>
              </Row>
            ))}
          </Card>

          <SectionTitle>Por produto</SectionTitle>
          <Card>
            {report.byProduct.map((p) => (
              <View key={p.productId} style={{ marginBottom: spacing.md }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text style={styles.lineLabel}>
                    {p.quantity}x {p.name}
                  </Text>
                  <Text style={styles.lineValue}>{formatMoney(p.totalCents)}</Text>
                </Row>
                <View style={styles.barTrack}>
                  <View style={[styles.bar, { width: `${(p.totalCents / maxProduct) * 100}%` }]} />
                </View>
              </View>
            ))}
          </Card>

          {report.byDay.length > 1 ? (
            <>
              <SectionTitle>Por dia</SectionTitle>
              <Card>
                {report.byDay.map((d) => {
                  const [y, m, day] = d.day.split('-');
                  return (
                    <Row key={d.day} style={styles.line}>
                      <Text style={styles.lineLabel}>{`${day}/${m}/${y}`}</Text>
                      <Muted>{d.count} vendas</Muted>
                      <Text style={styles.lineValue}>{formatMoney(d.totalCents)}</Text>
                    </Row>
                  );
                })}
              </Card>
            </>
          ) : null}

          <Button
            title="Compartilhar relatório"
            variant="secondary"
            onPress={() => Share.share({ message: reportAsText(title, periodLabel, report) })}
            style={{ marginTop: spacing.md }}
          />
        </>
      )}
    </Screen>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.kpi}>
      <Text style={styles.kpiValue}>{value}</Text>
      <Text style={styles.kpiLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  kpi: {
    width: '48.5%',
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  kpiValue: { fontSize: 20, fontWeight: '800', color: colors.text },
  kpiLabel: { fontSize: 13, color: colors.muted, marginTop: 2 },
  line: { justifyContent: 'space-between', paddingVertical: spacing.xs },
  lineLabel: { flex: 1, fontSize: 15, color: colors.text },
  lineValue: { fontSize: 15, fontWeight: '700', color: colors.text, minWidth: 90, textAlign: 'right' },
  barTrack: { height: 6, backgroundColor: colors.background, borderRadius: 3, marginTop: 4, overflow: 'hidden' },
  bar: { height: 6, backgroundColor: colors.primary, borderRadius: 3 },
});
