import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db } from './firebase.js';

const USERS_COLLECTION = 'users';
const VALID_CEFR_LEVELS = new Set(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);

const pendingProfileLoads = new Map();

export function normalizeSelectedLevel(level) {
  if (typeof level !== 'string') {
    return null;
  }
  const normalized = level.trim().toUpperCase();
  return VALID_CEFR_LEVELS.has(normalized) ? normalized : null;
}

function logFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
    },
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
}

export function getFirestoreErrorMessage(error, fallbackMessage) {
  const code = error?.code || '';
  const rawMessage = error instanceof Error ? error.message : '';

  if (
    rawMessage.includes('Cloud Firestore API has not been used') ||
    rawMessage.includes('is disabled') ||
    code === 'failed-precondition'
  ) {
    return 'Cloud Firestore is not enabled yet for this Firebase project. Enable Firestore Database in Firebase Console to save your profile.';
  }

  switch (code) {
    case 'permission-denied':
      return 'Permission denied while accessing your profile. Check that your Firestore security rules allow signed-in participants to read and update their own users/{uid} document.';
    case 'unavailable':
      return 'Unable to reach Cloud Firestore right now. Check your internet connection or verify that Firestore Database is enabled in Firebase Console.';
    case 'unauthenticated':
      return 'Please sign in again to load or save your profile.';
    default:
      return (
        fallbackMessage ||
        'Could not sync your profile with Cloud Firestore right now.'
      );
  }
}

export async function loadOrCreateUserProfile(user) {
  if (!user?.uid) {
    return null;
  }

  const uid = user.uid;
  if (pendingProfileLoads.has(uid)) {
    return pendingProfileLoads.get(uid);
  }

  const path = `${USERS_COLLECTION}/${uid}`;
  const loadPromise = (async () => {
    const userRef = doc(db, USERS_COLLECTION, uid);

    let snapshot;
    try {
      snapshot = await getDoc(userRef);
    } catch (error) {
      logFirestoreError(error, 'get', path);
      throw new Error(
        getFirestoreErrorMessage(
          error,
          'Could not load your participant profile.'
        )
      );
    }

    if (snapshot.exists()) {
      const data = snapshot.data() || {};
      return {
        uid,
        email: typeof data.email === 'string' && data.email ? data.email : user.email || '',
        selectedLevel: normalizeSelectedLevel(data.selectedLevel),
        createdAt: data.createdAt || null,
        updatedAt: data.updatedAt || null,
      };
    }

    const newProfilePayload = {
      uid,
      email: user.email || '',
      selectedLevel: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(userRef, newProfilePayload);
    } catch (error) {
      logFirestoreError(error, 'create', path);
      throw new Error(
        getFirestoreErrorMessage(
          error,
          'Could not create your participant profile.'
        )
      );
    }

    return {
      uid,
      email: user.email || '',
      selectedLevel: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  })();

  pendingProfileLoads.set(uid, loadPromise);
  try {
    return await loadPromise;
  } finally {
    pendingProfileLoads.delete(uid);
  }
}

export async function updateUserSelectedLevel(user, level) {
  if (!user?.uid) {
    return null;
  }

  if (auth.currentUser?.uid && auth.currentUser.uid !== user.uid) {
    throw new Error(
      'Permission denied: your active account does not match the target profile.'
    );
  }

  const validLevel = normalizeSelectedLevel(level);
  if (!validLevel) {
    throw new Error('Please select a valid CEFR level (A1–C2).');
  }

  const uid = user.uid;
  const path = `${USERS_COLLECTION}/${uid}`;
  const userRef = doc(db, USERS_COLLECTION, uid);

  try {
    await updateDoc(userRef, {
      selectedLevel: validLevel,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (error?.code === 'not-found') {
      try {
        await setDoc(userRef, {
          uid,
          email: user.email || '',
          selectedLevel: validLevel,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (createError) {
        logFirestoreError(createError, 'create', path);
        throw new Error(
          getFirestoreErrorMessage(
            createError,
            'Could not save your selected level.'
          )
        );
      }
    } else {
      logFirestoreError(error, 'update', path);
      throw new Error(
        getFirestoreErrorMessage(error, 'Could not save your selected level.')
      );
    }
  }

  return validLevel;
}
