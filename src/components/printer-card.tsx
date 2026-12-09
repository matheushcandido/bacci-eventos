import { useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import {
  disconnectPrinter,
  listPairedPrinters,
  openBluetoothSettings,
  printingSupported,
  printTestPage,
  unsupportedReason,
  updatePrinterSettings,
  usePrinterSettings,
  type PairedDevice,
} from '../lib/printer';
import { colors, spacing } from './theme';
import { Button, Card, Muted, Row } from './ui';

const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Liga/desliga a impressão de tickets e escolhe a impressora deste celular. */
export function PrinterCard() {
  const { enabled, printer } = usePrinterSettings();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [devices, setDevices] = useState<PairedDevice[] | null>(null);
  const [testing, setTesting] = useState(false);

  const openPicker = async () => {
    setDevices(null);
    setPickerOpen(true);
    try {
      setDevices(await listPairedPrinters());
    } catch (e) {
      setPickerOpen(false);
      Alert.alert('Impressora', errorMessage(e));
    }
  };

  const toggle = (on: boolean) => {
    updatePrinterSettings({ enabled: on });
    if (on && !printer) openPicker();
    if (!on) disconnectPrinter();
  };

  const choose = (d: PairedDevice) => {
    disconnectPrinter();
    updatePrinterSettings({ printer: d });
    setPickerOpen(false);
  };

  const test = async () => {
    setTesting(true);
    try {
      await printTestPage();
    } catch (e) {
      Alert.alert('Falha na impressão', errorMessage(e));
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card style={{ padding: spacing.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={styles.title}>🖨️ Imprimir tickets</Text>
        <Switch
          value={enabled && printingSupported}
          onValueChange={toggle}
          disabled={!printingSupported}
          trackColor={{ true: colors.primary }}
        />
      </Row>
      {!printingSupported ? (
        <Muted>{unsupportedReason}</Muted>
      ) : enabled ? (
        <>
          <Muted>{printer ? `Impressora: ${printer.name}` : 'Nenhuma impressora escolhida.'}</Muted>
          <Row style={{ marginTop: spacing.sm }}>
            <Button title={printer ? 'Trocar' : 'Escolher impressora'} variant="secondary" onPress={openPicker} style={{ flex: 1 }} />
            {printer ? <Button title="Testar" variant="secondary" onPress={test} loading={testing} style={{ flex: 1 }} /> : null}
          </Row>
        </>
      ) : (
        <Muted>Desligado: as vendas não imprimem tickets neste celular.</Muted>
      )}

      <Modal visible={pickerOpen} transparent animationType="slide" onRequestClose={() => setPickerOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <Text style={styles.title}>Escolha a impressora</Text>
            <Muted style={{ marginBottom: spacing.md }}>
              Aparecem aqui os aparelhos já pareados no Bluetooth do celular. Se a impressora não estiver na lista, pareie primeiro (a
              senha costuma ser 0000 ou 1234).
            </Muted>
            {devices === null ? (
              <ActivityIndicator color={colors.primary} style={{ marginVertical: spacing.lg }} />
            ) : devices.length === 0 ? (
              <Muted style={{ marginVertical: spacing.md }}>Nenhum aparelho pareado.</Muted>
            ) : (
              <ScrollView style={{ maxHeight: 300 }}>
                {devices.map((d) => (
                  <Pressable key={d.address} onPress={() => choose(d)} style={({ pressed }) => [styles.device, pressed && { opacity: 0.6 }]}>
                    <Text style={{ color: colors.text, fontWeight: '600' }}>
                      {d.name}
                      {printer?.address === d.address ? '  ✓' : ''}
                    </Text>
                    <Muted>{d.address}</Muted>
                  </Pressable>
                ))}
              </ScrollView>
            )}
            <Button title="Parear nova impressora" variant="secondary" onPress={openBluetoothSettings} style={{ marginTop: spacing.md }} />
            <Row style={{ marginTop: spacing.sm }}>
              <Button title="Atualizar lista" variant="secondary" onPress={openPicker} style={{ flex: 1 }} />
              <Button title="Fechar" onPress={() => setPickerOpen(false)} style={{ flex: 1 }} />
            </Row>
          </View>
        </View>
      </Modal>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 16, fontWeight: '700', color: colors.text },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.3)' },
  sheet: { backgroundColor: colors.card, padding: spacing.lg, paddingBottom: 40, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  device: { paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
});
