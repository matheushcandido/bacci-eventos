import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

/**
 * As fotos ficam dentro do próprio documento do Firestore (base64), porque o
 * Firebase Storage exige o plano pago (Blaze) para buckets novos. Para caber
 * com folga no limite de 1 MB por documento e gastar pouco da cota gratuita,
 * a imagem é reduzida para no máximo 800 px de largura e comprimida em JPEG
 * (fica em torno de 50 a 120 KB).
 */
const MAX_WIDTH = 800;
const QUALITY = 0.5;
const MAX_BASE64_LENGTH = 700_000; // ~500 KB de imagem, bem abaixo do limite de 1 MB

export async function pickEventPhoto(source: 'library' | 'camera'): Promise<string | null> {
  const permission =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Permissão negada. Libere o acesso nas configurações do aparelho.');
  }

  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [16, 9],
    quality: 1,
  };
  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets[0]) return null;

  const asset = result.assets[0];
  const context = ImageManipulator.manipulate(asset.uri);
  if (asset.width > MAX_WIDTH) context.resize({ width: MAX_WIDTH });
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ base64: true, compress: QUALITY, format: SaveFormat.JPEG });
  if (!saved.base64) throw new Error('Não foi possível processar a imagem.');
  if (saved.base64.length > MAX_BASE64_LENGTH) {
    throw new Error('A imagem ficou grande demais. Tente outra foto.');
  }
  return `data:image/jpeg;base64,${saved.base64}`;
}
