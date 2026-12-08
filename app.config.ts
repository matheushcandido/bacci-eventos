import type { ExpoConfig } from 'expo/config';

// Esquema de URL do iOS para o login Google (o "iOS URL scheme" do cliente OAuth iOS).
// Defina GOOGLE_IOS_URL_SCHEME no arquivo .env antes de gerar o build de iOS.
const iosUrlScheme =
  process.env.GOOGLE_IOS_URL_SCHEME ?? 'com.googleusercontent.apps.CONFIGURE-ME';

const config: ExpoConfig = {
  name: 'Bacci Eventos',
  slug: 'bacci-eventos',
  owner: 'matheushcandido2',
  scheme: 'bacci-eventos',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.bacci.eventos',
  },
  android: {
    package: 'com.bacci.eventos',
    adaptiveIcon: {
      backgroundColor: '#E6F4FE',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  extra: {
    eas: { projectId: 'e42e278d-b26c-4890-a57b-5d6ef6616a88' },
  },
  plugins: [
    'expo-router',
    ['@react-native-google-signin/google-signin', { iosUrlScheme }],
    [
      'expo-image-picker',
      {
        photosPermission: 'O app precisa acessar suas fotos para adicionar a imagem do evento.',
        cameraPermission: 'O app precisa da câmera para tirar a foto do evento.',
      },
    ],
    '@react-native-community/datetimepicker',
  ],
};

export default config;
