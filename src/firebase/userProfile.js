import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  loadPlacementInvitationFallback,
  savePlacementInvitationFallback,
} from '../utils/practiceStorage.js';
import { auth, db } from './firebase.js';

const USERS_COLLECTION = 'users';
const VALID_CEFR_LEVELS = new Set(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
const VALID_INVITATION_STATUSES = new Set(['pending', 'accepted', 'skipped']);

const pendingProfileLoads = new Map();

export function normalizeSelectedLevel(level) {
  if (typeof level !== 'string') {
    return null;
  }
  const normalized = level.trim().toUpperCase();
  return VALID_CEFR_LEVELS.has(normalized) ? normalized : null;
}

export function normalizePlacementInvitationStatus(status) {
  if (typeof status !== 'string') {
    return null;
  }
  const normalized = status.trim().toLowerCase();
  return VALID_INVITATION_STATUSES.has(normalized) ? normalized : null;
}

export function isNewlyCreatedAuthAccount(user) {
  const creationTime = user?.metadata?.creationTime;
  const lastSignInTime = user?.metadata?.lastSignInTime;
  if (!creationTime || !lastSignInTime) {
    return false;
  }
  const createdMs = Date.parse(creationTime);
  const lastSignInMs = Date.parse(lastSignInTime);
  if (!Number.isFinite(createdMs) || !Number.isFinite(lastSignInMs)) {
    return false;
  }
  return Math.abs(lastSignInMs - createdMs) <= 15000;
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

export async function loadOrCreateUserProfile(
  user,
  { isNewRegistration = false } = {}
) {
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
      const firestoreInvitationStatus = normalizePlacementInvitationStatus(
        data.placementInvitationStatus
      );
      const fallbackStatus = loadPlacementInvitationFallback(uid);
      // Existing user documents created prior to this feature have no invitation field
      // and must NEVER trigger the new-user welcome popup.
      const resolvedInvitationStatus =
        firestoreInvitationStatus ||
        (fallbackStatus === 'accepted' || fallbackStatus === 'skipped'
          ? fallbackStatus
          : fallbackStatus === 'pending' &&
              (isNewRegistration || isNewlyCreatedAuthAccount(user))
            ? 'pending'
            : null);

      return {
        uid,
        email:
          typeof data.email === 'string' && data.email
            ? data.email
            : user.email || '',
        selectedLevel: normalizeSelectedLevel(data.selectedLevel),
        placementInvitationStatus: resolvedInvitationStatus,
        createdAt: data.createdAt || null,
        updatedAt: data.updatedAt || null,
      };
    }

    const shouldInviteNewUser =
      Boolean(isNewRegistration) || isNewlyCreatedAuthAccount(user);
    const initialInvitationStatus = shouldInviteNewUser ? 'pending' : null;

    const newProfilePayload = {
      uid,
      email: user.email || '',
      selectedLevel: null,
      ...(initialInvitationStatus
        ? { placementInvitationStatus: initialInvitationStatus }
        : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(userRef, newProfilePayload);
      if (initialInvitationStatus) {
        savePlacementInvitationFallback(initialInvitationStatus, uid);
      }
    } catch (error) {
      // If deployed Firestore rules have not been updated yet for the new field,
      // fall back to creating the base profile document and tracking status locally per UID.
      if (error?.code === 'permission-denied' && initialInvitationStatus) {
        try {
          await setDoc(userRef, {
            uid,
            email: user.email || '',
            selectedLevel: null,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          savePlacementInvitationFallback(initialInvitationStatus, uid);
        } catch (fallbackError) {
          logFirestoreError(fallbackError, 'create', path);
          throw new Error(
            getFirestoreErrorMessage(
              fallbackError,
              'Could not create your participant profile.'
            )
          );
        }
      } else {
        logFirestoreError(error, 'create', path);
        throw new Error(
          getFirestoreErrorMessage(
            error,
            'Could not create your participant profile.'
          )
        );
      }
    }

    return {
      uid,
      email: user.email || '',
      selectedLevel: null,
      placementInvitationStatus: initialInvitationStatus,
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

export async function updateUserPlacementInvitationStatus(user, status) {
  if (!user?.uid) {
    return null;
  }

  if (auth.currentUser?.uid && auth.currentUser.uid !== user.uid) {
    throw new Error(
      'Permission denied: your active account does not match the target profile.'
    );
  }

  const normalizedStatus = normalizePlacementInvitationStatus(status);
  if (!normalizedStatus || normalizedStatus === 'pending') {
    throw new Error('Invalid placement invitation decision.');
  }

  const uid = user.uid;
  const path = `${USERS_COLLECTION}/${uid}`;
  const userRef = doc(db, USERS_COLLECTION, uid);

  try {
    await updateDoc(userRef, {
      placementInvitationStatus: normalizedStatus,
      updatedAt: serverTimestamp(),
    });
    savePlacementInvitationFallback(normalizedStatus, uid);
  } catch (error) {
    if (error?.code === 'not-found') {
      try {
        await setDoc(userRef, {
          uid,
          email: user.email || '',
          selectedLevel: null,
          placementInvitationStatus: normalizedStatus,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        savePlacementInvitationFallback(normalizedStatus, uid);
      } catch (createError) {
        if (createError?.code === 'permission-denied') {
          savePlacementInvitationFallback(normalizedStatus, uid);
          return normalizedStatus;
        }
        logFirestoreError(createError, 'create', path);
        throw new Error(
          getFirestoreErrorMessage(
            createError,
            'Could not save your placement invitation response.'
          )
        );
      }
    } else if (error?.code === 'permission-denied') {
      // Allow graceful local per-UID persistence if Firestore rules have not yet
      // been redeployed to allow placementInvitationStatus.
      savePlacementInvitationFallback(normalizedStatus, uid);
      return normalizedStatus;
    } else {
      logFirestoreError(error, 'update', path);
      throw new Error(
        getFirestoreErrorMessage(
          error,
          'Could not save your placement invitation response.'
        )
      );
    }
  }

  return normalizedStatus;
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
