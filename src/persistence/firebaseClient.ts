import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  signInWithPopup,
  signInWithRedirect,
  type Auth,
  type User,
} from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

export interface FirebaseEnvConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
}

export interface FirebaseServices {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
}

function readFirebaseConfig(): FirebaseEnvConfig | null {
  const env = import.meta.env;
  const apiKey = typeof env.VITE_FIREBASE_API_KEY === 'string' ? env.VITE_FIREBASE_API_KEY.trim() : '';
  const authDomain =
    typeof env.VITE_FIREBASE_AUTH_DOMAIN === 'string' ? env.VITE_FIREBASE_AUTH_DOMAIN.trim() : '';
  const projectId =
    typeof env.VITE_FIREBASE_PROJECT_ID === 'string' ? env.VITE_FIREBASE_PROJECT_ID.trim() : '';
  const appId = typeof env.VITE_FIREBASE_APP_ID === 'string' ? env.VITE_FIREBASE_APP_ID.trim() : '';

  if (!apiKey || !authDomain || !projectId || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket:
      typeof env.VITE_FIREBASE_STORAGE_BUCKET === 'string'
        ? env.VITE_FIREBASE_STORAGE_BUCKET.trim() || undefined
        : undefined,
    messagingSenderId:
      typeof env.VITE_FIREBASE_MESSAGING_SENDER_ID === 'string'
        ? env.VITE_FIREBASE_MESSAGING_SENDER_ID.trim() || undefined
        : undefined,
    appId,
  };
}

let cachedServices: FirebaseServices | null = null;

export function isFirebaseConfigured(): boolean {
  return readFirebaseConfig() !== null;
}

function createPersistentAuth(app: FirebaseApp): Auth {
  try {
    return initializeAuth(app, {
      persistence: [indexedDBLocalPersistence, browserLocalPersistence],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    // Si Auth ya fue inicializado previamente (ej. HMR), reutilizamos la instancia activa
    return getAuth(app);
  }
}

export function getFirebaseServices(): FirebaseServices | null {
  if (cachedServices) return cachedServices;
  const config = readFirebaseConfig();
  if (!config) return null;

  const existing = getApps();
  const app = existing.length > 0 ? existing[0] : initializeApp(config);
  const auth = createPersistentAuth(app);
  const db = getFirestore(app);

  cachedServices = { app, auth, db };
  return cachedServices;
}

export async function waitForAuthReady(auth: Auth): Promise<void> {
  if (typeof auth.authStateReady === 'function') {
    await auth.authStateReady();
  }
}

/**
 * Prioriza `signInWithPopup` incluso en iOS PWA moderno porque el flujo redirect
 * cross-origin (github.io <-> firebaseapp.com) suele perder estado por ITP en Safari.
 * Si el popup es bloqueado, hace fallback automático a `signInWithRedirect`.
 */
export async function signInWithGoogleSmart(auth: Auth): Promise<User | null> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  try {
    const result = await signInWithPopup(auth, provider, browserPopupRedirectResolver);
    return result.user;
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, provider, browserPopupRedirectResolver);
      return null;
    }
    throw err;
  }
}

export async function resolvePendingGoogleRedirect(auth: Auth): Promise<User | null> {
  try {
    const result = await getRedirectResult(auth, browserPopupRedirectResolver);
    return result?.user ?? null;
  } catch {
    return null;
  }
}
