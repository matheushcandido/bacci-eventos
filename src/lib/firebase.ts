import { getAuth } from '@react-native-firebase/auth';
import { getFirestore } from '@react-native-firebase/firestore';

// A configuração vem dos arquivos google-services.json (Android) e
// GoogleService-Info.plist (iOS), lidos pelo SDK nativo no build.
export const auth = getAuth();
export const db = getFirestore();
