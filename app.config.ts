import type { ExpoConfig } from 'expo/config';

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
    // Baixado do console do Firebase (app iOS).
    googleServicesFile: './GoogleService-Info.plist',
  },
  android: {
    package: 'com.bacci.eventos',
    // Baixado do console do Firebase (app Android).
    googleServicesFile: './google-services.json',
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
    // Precisa vir antes dos plugins do Firebase (ver o arquivo do plugin).
    ['./plugins/withFirebaseBom.js', { bom: '34.19.0' }],
    '@react-native-firebase/app',
    '@react-native-firebase/auth',
    // Sem opções: o plugin lê os arquivos do Firebase acima.
    '@react-native-google-signin/google-signin',
    // O SDK nativo do Firebase no iOS exige frameworks estáticos.
    ['expo-build-properties', { ios: { useFrameworks: 'static' } }],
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
