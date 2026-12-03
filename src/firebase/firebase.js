import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey:
    import.meta.env.VITE_FIREBASE_API_KEY ||
    'AIzaSyAhxOxetpYSfEBXTN5Ob2aS0lYU7DjgwBU',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
    'english-vocabulary-learn-434d0.firebaseapp.com',
  projectId:
    import.meta.env.VITE_FIREBASE_PROJECT_ID ||
    'english-vocabulary-learn-434d0',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    'english-vocabulary-learn-434d0.firebasestorage.app',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '798559602021',
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ||
    '1:798559602021:web:561ce21781c3668db64d8c',
  measurementId:
    import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-NFNN3Y052C',
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

const persistencePromise = setPersistence(auth, browserLocalPersistence).catch(
  () => {
    // Fallback gracefully if browser local persistence is blocked by storage settings.
  }
);

export function getAuthErrorMessage(error, fallbackMessage) {
  const code = error?.code || '';

  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact support.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email address or password. Please check your details and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Please choose a stronger password with at least 6 characters.';
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is not enabled for this Firebase project.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error while connecting to Firebase. Check your internet connection and try again.';
    case 'auth/unauthorized-domain':
      return 'This app domain is not authorized in Firebase Authentication settings yet.';
    default:
      return (
        fallbackMessage ||
        'Unable to complete authentication right now. Please try again.'
      );
  }
}

export async function signInWithEmail(email, password) {
  await persistencePromise;
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function createAccountWithEmail(email, password) {
  await persistencePromise;
  return createUserWithEmailAndPassword(auth, email.trim(), password);
}

export async function signOutUser() {
  return signOut(auth);
}

export function subscribeToAuthChanges(callback) {
  return onAuthStateChanged(auth, callback);
}
