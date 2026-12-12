import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  createAccountWithEmail,
  getAuthErrorMessage,
  signInWithEmail,
  signOutUser,
  subscribeToAuthChanges,
} from '../firebase/firebase.js';
import {
  loadOrCreateUserProfile,
  normalizePlacementInvitationStatus,
  normalizeSelectedLevel,
  updateUserPlacementInvitationStatus,
  updateUserSelectedLevel,
} from '../firebase/userProfile.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  const [userProfile, setUserProfile] = useState(null);
  const [isProfileLoading, setIsProfileLoading] = useState(false);
  const [isSavingLevel, setIsSavingLevel] = useState(false);
  const [isSavingPlacementInvitation, setIsSavingPlacementInvitation] =
    useState(false);
  const [profileError, setProfileError] = useState('');

  const activeUidRef = useRef(null);
  const loadedUidRef = useRef(null);
  const isCreatingAccountRef = useRef(false);
  const newlyRegisteredUidRef = useRef(null);

  useEffect(() => {
    const unsubscribe = subscribeToAuthChanges((user) => {
      const nextUid = user?.uid || null;
      if (nextUid && isCreatingAccountRef.current) {
        newlyRegisteredUidRef.current = nextUid;
      }
      if (activeUidRef.current !== nextUid) {
        activeUidRef.current = nextUid;
        loadedUidRef.current = null;
        setUserProfile(null);
        setProfileError('');
        setIsSavingLevel(false);
        setIsSavingPlacementInvitation(false);
        setIsProfileLoading(Boolean(nextUid));
      }
      setCurrentUser(user || null);
      setIsAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const fetchProfileForUser = useCallback(async (user, { force = false } = {}) => {
    if (!user?.uid) {
      setUserProfile(null);
      setIsProfileLoading(false);
      setProfileError('');
      return null;
    }

    const targetUid = user.uid;
    if (!force && loadedUidRef.current === targetUid) {
      return null;
    }

    setUserProfile(null);
    setProfileError('');
    setIsProfileLoading(true);

    try {
      const isNewRegistration = newlyRegisteredUidRef.current === targetUid;
      const profile = await loadOrCreateUserProfile(user, {
        isNewRegistration,
      });
      if (activeUidRef.current !== targetUid) {
        return null;
      }
      if (newlyRegisteredUidRef.current === targetUid) {
        newlyRegisteredUidRef.current = null;
      }
      loadedUidRef.current = targetUid;
      setUserProfile(profile);
      return profile;
    } catch (error) {
      if (activeUidRef.current === targetUid) {
        setProfileError(
          error instanceof Error
            ? error.message
            : 'Unable to load your participant profile.'
        );
      }
      return null;
    } finally {
      if (activeUidRef.current === targetUid) {
        setIsProfileLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (isAuthLoading) {
      return;
    }
    if (!currentUser?.uid) {
      setUserProfile(null);
      setProfileError('');
      setIsProfileLoading(false);
      loadedUidRef.current = null;
      return;
    }
    fetchProfileForUser(currentUser);
  }, [isAuthLoading, currentUser, fetchProfileForUser]);

  const signIn = async (email, password) => {
    newlyRegisteredUidRef.current = null;
    isCreatingAccountRef.current = false;
    try {
      const credential = await signInWithEmail(email, password);
      return credential.user;
    } catch (error) {
      throw new Error(
        getAuthErrorMessage(
          error,
          'Could not sign in with that email and password.'
        )
      );
    }
  };

  const createAccount = async (email, password) => {
    isCreatingAccountRef.current = true;
    try {
      const credential = await createAccountWithEmail(email, password);
      if (credential?.user?.uid) {
        newlyRegisteredUidRef.current = credential.user.uid;
      }
      return credential.user;
    } catch (error) {
      throw new Error(
        getAuthErrorMessage(
          error,
          'Could not create your account right now.'
        )
      );
    } finally {
      isCreatingAccountRef.current = false;
    }
  };

  const signOut = async () => {
    try {
      activeUidRef.current = null;
      loadedUidRef.current = null;
      isCreatingAccountRef.current = false;
      newlyRegisteredUidRef.current = null;
      setUserProfile(null);
      setProfileError('');
      setIsProfileLoading(false);
      setIsSavingLevel(false);
      setIsSavingPlacementInvitation(false);
      await signOutUser();
    } catch (error) {
      throw new Error(
        getAuthErrorMessage(error, 'Could not sign out right now.')
      );
    }
  };

  const saveSelectedLevel = useCallback(
    async (level) => {
      const validLevel = normalizeSelectedLevel(level);
      if (!validLevel) {
        throw new Error('Please select a valid CEFR level (A1–C2).');
      }
      if (!currentUser?.uid) {
        throw new Error('Please sign in to save your selected CEFR level.');
      }

      const targetUid = currentUser.uid;
      setIsSavingLevel(true);
      setProfileError('');

      try {
        await updateUserSelectedLevel(currentUser, validLevel);
        if (activeUidRef.current === targetUid) {
          loadedUidRef.current = targetUid;
          setUserProfile((prev) => ({
            ...(prev || {}),
            uid: targetUid,
            email: prev?.email || currentUser.email || '',
            selectedLevel: validLevel,
            createdAt: prev?.createdAt || new Date(),
            updatedAt: new Date(),
          }));
        }
        return validLevel;
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Could not save your selected level.';
        if (activeUidRef.current === targetUid) {
          setProfileError(message);
        }
        throw new Error(message);
      } finally {
        if (activeUidRef.current === targetUid) {
          setIsSavingLevel(false);
        }
      }
    },
    [currentUser]
  );

  const savePlacementInvitationDecision = useCallback(
    async (status) => {
      const normalized = normalizePlacementInvitationStatus(status);
      if (!normalized || normalized === 'pending') {
        throw new Error('Invalid placement invitation decision.');
      }
      if (!currentUser?.uid) {
        throw new Error('Please sign in to save your invitation preference.');
      }

      const targetUid = currentUser.uid;
      setIsSavingPlacementInvitation(true);
      try {
        const savedStatus = await updateUserPlacementInvitationStatus(
          currentUser,
          normalized
        );
        if (activeUidRef.current === targetUid && savedStatus) {
          setUserProfile((prev) =>
            prev && prev.uid === targetUid
              ? {
                  ...prev,
                  placementInvitationStatus: savedStatus,
                  updatedAt: new Date(),
                }
              : prev
          );
        }
        return savedStatus;
      } finally {
        if (activeUidRef.current === targetUid) {
          setIsSavingPlacementInvitation(false);
        }
      }
    },
    [currentUser]
  );

  const retryLoadProfile = useCallback(() => {
    if (!currentUser?.uid) {
      return Promise.resolve(null);
    }
    return fetchProfileForUser(currentUser, { force: true });
  }, [currentUser, fetchProfileForUser]);

  const value = {
    currentUser,
    isAuthLoading,
    userProfile,
    isProfileLoading,
    isSavingLevel,
    isSavingPlacementInvitation,
    profileError,
    signIn,
    createAccount,
    signOut,
    saveSelectedLevel,
    savePlacementInvitationDecision,
    retryLoadProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}
