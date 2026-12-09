import type { Timestamp } from '@react-native-firebase/firestore';

/** Um período do expediente do evento (ex.: sábado das 18:00 às 22:00). */
export type ScheduleSlot = {
  date: Timestamp;
  opensAt: string; // "HH:mm"
  closesAt: string; // "HH:mm"
};

export type ChurchEvent = {
  id: string;
  name: string;
  description: string;
  /** Foto comprimida em JPEG, como data URI base64 (ver src/lib/image.ts). */
  photo: string | null;
  startDate: Timestamp;
  endDate: Timestamp;
  schedule: ScheduleSlot[];
};

export type SnackBar = {
  id: string;
  name: string;
  description: string;
  eventId: string | null;
  productIds: string[];
};

export type Product = {
  id: string;
  name: string;
  description: string;
  /** Preço em centavos, para evitar erros de arredondamento. */
  priceCents: number;
};

export type PaymentMethod = 'dinheiro' | 'pix' | 'cartao';

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  dinheiro: 'Dinheiro',
  pix: 'Pix',
  cartao: 'Cartão',
};

export type SaleItem = {
  productId: string;
  name: string;
  unitPriceCents: number;
  quantity: number;
};

export type Sale = {
  id: string;
  snackBarId: string;
  eventId: string | null;
  items: SaleItem[];
  totalCents: number;
  paymentMethod: PaymentMethod;
  createdAt: Timestamp | null;
  createdBy: string;
  createdByName: string;
};
