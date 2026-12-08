import { dayKey } from './format';
import type { PaymentMethod, Sale } from './types';

export type ProductLine = { productId: string; name: string; quantity: number; totalCents: number };
export type DayLine = { day: string; count: number; totalCents: number };

export type SalesReport = {
  count: number;
  totalCents: number;
  averageCents: number;
  itemsSold: number;
  byPayment: Record<PaymentMethod, { count: number; totalCents: number }>;
  byProduct: ProductLine[];
  byDay: DayLine[];
};

export function filterByPeriod(sales: Sale[], from: Date | null, to: Date | null): Sale[] {
  return sales.filter((s) => {
    // Venda recém-criada ainda sem horário do servidor conta como "agora".
    const t = s.createdAt ? s.createdAt.toDate() : new Date();
    return (!from || t >= from) && (!to || t <= to);
  });
}

export function buildReport(sales: Sale[]): SalesReport {
  const byPayment: SalesReport['byPayment'] = {
    dinheiro: { count: 0, totalCents: 0 },
    pix: { count: 0, totalCents: 0 },
    cartao: { count: 0, totalCents: 0 },
  };
  const products = new Map<string, ProductLine>();
  const days = new Map<string, DayLine>();
  let totalCents = 0;
  let itemsSold = 0;

  for (const sale of sales) {
    totalCents += sale.totalCents;
    const pay = byPayment[sale.paymentMethod] ?? (byPayment[sale.paymentMethod] = { count: 0, totalCents: 0 });
    pay.count += 1;
    pay.totalCents += sale.totalCents;

    const key = dayKey(sale.createdAt ? sale.createdAt.toDate() : new Date());
    const day = days.get(key) ?? { day: key, count: 0, totalCents: 0 };
    day.count += 1;
    day.totalCents += sale.totalCents;
    days.set(key, day);

    for (const item of sale.items) {
      itemsSold += item.quantity;
      const line = products.get(item.productId) ?? { productId: item.productId, name: item.name, quantity: 0, totalCents: 0 };
      line.quantity += item.quantity;
      line.totalCents += item.unitPriceCents * item.quantity;
      products.set(item.productId, line);
    }
  }

  return {
    count: sales.length,
    totalCents,
    averageCents: sales.length ? Math.round(totalCents / sales.length) : 0,
    itemsSold,
    byPayment,
    byProduct: [...products.values()].sort((a, b) => b.totalCents - a.totalCents),
    byDay: [...days.values()].sort((a, b) => a.day.localeCompare(b.day)),
  };
}
