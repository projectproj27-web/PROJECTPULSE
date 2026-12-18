import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, logOut, OperationType, signInWithGoogle } from '../lib/firebase';
import type { UserProfile, UserRole } from '../types/models';

const BOOTSTRAPPED_ADMIN_EMAIL = 'projectproj27@gmail.com';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  isManager: boolean;
  isAdminOrManager: boolean;
  loginError: string | null;
  signIn: () => Promise<void>;
  signOutUser: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const syncUserProfile = async (user: User): Promise<UserProfile> => {
    const userRef = doc(db, 'users', user.uid);
    const dirRef = doc(db, 'directory', user.uid);
    const now = new Date().toISOString();
    const isBootstrapAdmin =
      user.emailVerified && user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const existing = snap.data() as UserProfile;
        // Keep public directory aligned safely
        const dirSnap = await getDoc(dirRef);
        if (!dirSnap.exists()) {
          await setDoc(dirRef, {
            uid: existing.uid,
            displayName: existing.displayName,
            photoURL: existing.photoURL || '',
            role: existing.role,
            department: existing.department || 'Operations',
            jobTitle: existing.jobTitle || 'Team Member',
            active: existing.active,
            updatedAt: now,
          });
        }
        return existing;
      }

      const role: UserRole = isBootstrapAdmin ? 'admin' : 'member';
      const newProfile: UserProfile = {
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || user.email?.split('@')[0] || 'Project Member',
        photoURL: user.photoURL || '',
        role,
        department: isBootstrapAdmin ? 'Leadership & PMO' : 'Engineering',
        jobTitle: isBootstrapAdmin ? 'System Administrator' : 'Project Contributor',
        active: true,
        createdAt: now,
        updatedAt: now,
      };

      await setDoc(userRef, newProfile);
      await setDoc(dirRef, {
        uid: newProfile.uid,
        displayName: newProfile.displayName,
        photoURL: newProfile.photoURL || '',
        role: newProfile.role,
        department: newProfile.department || 'Engineering',
        jobTitle: newProfile.jobTitle || 'Project Contributor',
        active: true,
        updatedAt: now,
      });

      return newProfile;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setAuthReady(true);
        return;
      }
      try {
        const synced = await syncUserProfile(user);
        setProfile(synced);
        setLoginError(null);
      } catch (err) {
        console.error('Failed to sync profile:', err);
        setLoginError('Signed in, but could not load your workspace profile.');
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const signIn = async () => {
    setLoginError(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      console.error('Sign in failed:', err);
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setLoginError(
          `Domain "${host}" is not authorized for Google Sign-In. Add "${host}" under Firebase Console -> Authentication -> Settings -> Authorized domains.`,
        );
      } else if (code === 'auth/popup-blocked') {
        setLoginError('Sign-in popup was blocked by your browser. Allow popups for this site and try again.');
      } else if (code === 'auth/popup-closed-by-user') {
        setLoginError('Sign-in popup was closed before completing login.');
      } else {
        setLoginError('Sign-in failed. Verify Google sign-in is enabled and this domain is authorized in Firebase.');
      }
    }
  };

  const signOutUser = async () => {
    await logOut();
    setProfile(null);
  };

  const refreshProfile = async () => {
    if (!auth.currentUser) return;
    const synced = await syncUserProfile(auth.currentUser);
    setProfile(synced);
  };

  const isAdmin = profile?.role === 'admin';
  const isManager = profile?.role === 'manager';
  const isAdminOrManager = isAdmin || isManager;

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        authReady,
        isAdmin,
        isManager,
        isAdminOrManager,
        loginError,
        signIn,
        signOutUser,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
