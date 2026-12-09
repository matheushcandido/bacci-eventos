import { requireOptionalNativeModule } from 'expo';

export type PairedDevice = { name: string; address: string };

type BluetoothPrinterNative = {
  isAvailable(): boolean;
  isEnabled(): boolean;
  getPairedDevices(): Promise<PairedDevice[]>;
  /** Envia bytes (em base64) para a impressora com este endereço MAC. */
  printBase64(address: string, data: string): Promise<void>;
  disconnect(): Promise<void>;
};

/**
 * Módulo nativo (só Android). É `null` no iOS, na web ou num build antigo do
 * app que ainda não tem o módulo; quem usa precisa tratar esse caso.
 */
const BluetoothPrinter = requireOptionalNativeModule<BluetoothPrinterNative>('BluetoothPrinter');

export default BluetoothPrinter;
