import { createContext, useContext, useEffect, useState } from 'react';
import {
  createAccountWithEmail,
  getAuthErrorMessage,
  signInWithEmail,
  signOutUser,
  subscribeToAuthChanges,
} from '../firebase/firebase.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = subscribeToAuthChanges((user) => {
      setCurrentUser(user || null);
      setIsAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signIn = async (email, password) => {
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
    try {
      const credential = await createAccountWithEmail(email, password);
      return credential.user;
    } catch (error) {
      throw new Error(
        getAuthErrorMessage(
          error,
          'Could not create your account right now.'
        )
      );
    }
  };

  const signOut = async () => {
    try {
      await signOutUser();
    } catch (error) {
      throw new Error(
        getAuthErrorMessage(error, 'Could not sign out right now.')
      );
    }
  };

  const value = {
    currentUser,
    isAuthLoading,
    signIn,
    createAccount,
    signOut,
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
