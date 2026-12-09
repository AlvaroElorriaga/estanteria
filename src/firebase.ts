import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, type Firestore } from 'firebase/firestore';

/**
 * Pega aquí el firebaseConfig de tu proyecto «estanteria»
 * (Firebase › Configuración del proyecto › Tus apps › App web).
 * Mientras esté vacío, la app funciona en «modo prueba» y guarda los datos solo en este dispositivo.
 */
export const firebaseConfig = {
  apiKey: 'AIzaSyBAhKwFAlauzTdn2d2koscu1IpCUpiTdgM',
  authDomain: 'estanteria-d3bde.firebaseapp.com',
  projectId: 'estanteria-d3bde',
  storageBucket: 'estanteria-d3bde.firebasestorage.app',
  messagingSenderId: '309451135211',
  appId: '1:309451135211:web:4c7fb6e82b24cee5ebc6ae',
};

export const demoMode = !firebaseConfig.apiKey;

let app: FirebaseApp | null = null;
export let auth: Auth | null = null;
export let db: Firestore | null = null;

if (!demoMode) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
}
