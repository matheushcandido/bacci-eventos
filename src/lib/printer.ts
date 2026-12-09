import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import { Linking, PermissionsAndroid, Platform } from 'react-native';

import BluetoothPrinter, { type PairedDevice } from '../../modules/bluetooth-printer';
import { EscPos } from './escpos';
import { formatDateTime, formatMoney } from './format';
import type { SaleItem } from './types';

export type { PairedDevice };

// ---------- Configuração (salva neste aparelho) ----------

export type PrinterSettings = {
  enabled: boolean;
  printer: PairedDevice | null;
};

const STORAGE_KEY = 'printer:settings';
let settings: PrinterSettings = { enabled: false, printer: null };
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

async function load() {
  if (loaded) return;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) settings = { ...settings, ...JSON.parse(raw) };
  } catch {
    // Configuração corrompida: fica o padrão (impressão desligada).
  }
  emit();
}

export async function updatePrinterSettings(patch: Partial<PrinterSettings>) {
  settings = { ...settings, ...patch };
  emit();
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

/** Configuração de impressão deste aparelho (cada caixa tem a sua impressora). */
export function usePrinterSettings(): PrinterSettings {
  useEffect(() => {
    load();
  }, []);
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => settings,
  );
}

// ---------- Bluetooth ----------

/** A impressão só funciona no Android (impressoras Bluetooth clássicas). */
export const printingSupported = Platform.OS === 'android' && BluetoothPrinter !== null;

export const unsupportedReason =
  Platform.OS !== 'android'
    ? 'A impressão por Bluetooth está disponível só no Android por enquanto.'
    : 'Esta versão do app não tem o módulo de impressão. Instale o build mais recente.';

function native() {
  if (!BluetoothPrinter) throw new Error(unsupportedReason);
  return BluetoothPrinter;
}

async function ensurePermission() {
  if (Platform.OS !== 'android' || Number(Platform.Version) < 31) return;
  const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT);
  if (result !== PermissionsAndroid.RESULTS.GRANTED) {
    throw new Error('Permita o acesso a "Dispositivos por perto" para o app usar a impressora.');
  }
}

export async function listPairedPrinters(): Promise<PairedDevice[]> {
  const bt = native();
  await ensurePermission();
  if (!bt.isEnabled()) throw new Error('Ligue o Bluetooth do celular.');
  const devices = await bt.getPairedDevices();
  return devices.sort((a, b) => a.name.localeCompare(b.name));
}

/** Abre a tela de Bluetooth do Android para parear uma impressora nova. */
export function openBluetoothSettings() {
  return Linking.sendIntent('android.settings.BLUETOOTH_SETTINGS').catch(() => Linking.openSettings());
}

async function send(data: string) {
  const bt = native();
  const printer = settings.printer;
  if (!printer) throw new Error('Escolha a impressora no PDV antes de imprimir.');
  await ensurePermission();
  if (!bt.isEnabled()) throw new Error('Ligue o Bluetooth do celular.');
  await bt.printBase64(printer.address, data);
}

// ---------- Tickets ----------

export type TicketContext = {
  saleId: string;
  eventName: string | null;
  snackBarName: string;
  date: Date;
};

/** Monta um ticket por unidade vendida: 3 pastéis = 3 tickets. */
export function buildTickets(items: SaleItem[], ctx: TicketContext): string {
  const units = items.flatMap((i) => Array.from({ length: i.quantity }, () => i));
  const code = ctx.saleId.slice(-6).toUpperCase();
  const p = new EscPos().init();
  units.forEach((item, idx) => {
    p.align('center');
    if (ctx.eventName) p.bold(true).line(ctx.eventName).bold(false);
    p.line(ctx.snackBarName).separator();
    p.size(2).bold(true).line(item.name.toUpperCase()).bold(false).size(1);
    p.line(formatMoney(item.unitPriceCents)).separator();
    p.line(`Ticket ${idx + 1} de ${units.length} - Venda ${code}`);
    p.line(formatDateTime(ctx.date));
    p.feed(3).cut();
  });
  return p.toBase64();
}

export async function printSaleTickets(items: SaleItem[], ctx: TicketContext) {
  await send(buildTickets(items, ctx));
}

export async function printTestPage() {
  const p = new EscPos()
    .init()
    .align('center')
    .size(2)
    .bold(true)
    .line('TESTE')
    .bold(false)
    .size(1)
    .line('Bacci Eventos')
    .line('A impressora esta funcionando.')
    .line(formatDateTime(new Date()))
    .feed(3)
    .cut();
  await send(p.toBase64());
}

export async function disconnectPrinter() {
  await BluetoothPrinter?.disconnect();
}
