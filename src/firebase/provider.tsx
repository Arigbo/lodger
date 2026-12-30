"use client";

import React, {
  DependencyList,
  createContext,
  useContext,
  ReactNode,
  useMemo,
  useState,
  useEffect,
} from "react";
import { FirebaseApp } from "firebase/app";
import { Firestore, doc, onSnapshot } from "firebase/firestore";
import { Auth, User, onAuthStateChanged } from "firebase/auth";
import { FirebaseErrorListener } from "@/components/shared/firebase-error-listener";
import { mergeOwnProfile, PRIVATE_COLLECTION, PRIVATE_DOC_ID } from "@/lib/user-fields";
import type { OwnUserProfile, PrivateUserDetails, UserProfile } from "@/types";

interface FirebaseProviderProps {
  children: ReactNode;
  firebaseApp: FirebaseApp;
  firestore: Firestore;
  auth: Auth;
}

type Role = Exclude<UserProfile["role"], "admin"> | null;

// Internal state for user authentication
interface UserAuthState {
  user: User | null;
  /** The signed-in user's public profile merged with their private details. */
  profile: WithId<OwnUserProfile> | null;
  role: Role;
  isUserLoading: boolean;
  userError: Error | null;
}

// Combined state for the Firebase context
export interface FirebaseContextState extends UserAuthState {
  areServicesAvailable: boolean; // True if core services (app, firestore, auth instance) are provided
  firebaseApp: FirebaseApp | null;
  firestore: Firestore | null;
  auth: Auth | null;
}

// Return type for useFirebase()
export interface FirebaseServicesAndUser extends UserAuthState {
  firebaseApp: FirebaseApp;
  firestore: Firestore;
  auth: Auth;
}

// Return type for useUser() - specific to user auth state
export type UserHookResult = UserAuthState;

type WithId<T> = T & { id: string };

const SIGNED_OUT: UserAuthState = {
  user: null,
  profile: null,
  role: null,
  isUserLoading: false,
  userError: null,
};

// React Context
export const FirebaseContext = createContext<FirebaseContextState | undefined>(
  undefined,
);

/**
 * FirebaseProvider manages Firebase services and the signed-in user's state.
 * The user's public profile (`users/{uid}`) and private details
 * (`users/{uid}/private/details`) are subscribed to in real time and merged,
 * so every component reading `useUser()` sees profile edits immediately,
 * without each one opening its own listener.
 */
export const FirebaseProvider: React.FC<FirebaseProviderProps> = ({
  children,
  firebaseApp,
  firestore,
  auth,
}) => {
  const [userAuthState, setUserAuthState] = useState<UserAuthState>({
    ...SIGNED_OUT,
    isUserLoading: true, // Start loading until first auth event
  });

  useEffect(() => {
    let unsubscribeProfile: (() => void) | undefined;

    const unsubscribeAuth = onAuthStateChanged(
      auth,
      (user) => {
        unsubscribeProfile?.();
        unsubscribeProfile = undefined;

        if (!user) {
          setUserAuthState(SIGNED_OUT);
          return;
        }

        setUserAuthState((prev) => ({ ...prev, user, isUserLoading: true }));

        // `undefined` until the first snapshot of each document arrives.
        let publicData: (UserProfile & PrivateUserDetails) | null | undefined;
        let privateData: PrivateUserDetails | null | undefined;
        let failed = false;

        const publish = () => {
          if (failed || publicData === undefined || privateData === undefined) return;

          const profile = publicData
            ? ({ ...mergeOwnProfile(publicData, privateData), id: user.uid } as WithId<OwnUserProfile>)
            : null;

          // Moderation flags are private now; older records may still carry
          // one on the public profile.
          if ((privateData?.banned || publicData?.banned) && window.location.pathname !== "/auth/banned") {
            window.location.href = "/auth/banned";
            return;
          }

          const role: Role =
            profile?.role === "student" || profile?.role === "landlord" ? profile.role : null;

          setUserAuthState({ user, profile, role, isUserLoading: false, userError: null });
        };

        // Right after sign-up the first listen can reach Firestore before the new
        // sign-in does and be refused; a listener that fails stays dead, which left
        // new accounts on a loading screen until they reloaded. So retry a few times.
        let unsubscribePublicListener: () => void = () => {};
        let retryTimer: ReturnType<typeof setTimeout> | undefined;
        const listenPublic = (attempt: number) => {
          unsubscribePublicListener = onSnapshot(
            doc(firestore, "users", user.uid),
            (snap) => {
              publicData = snap.exists() ? (snap.data() as UserProfile & PrivateUserDetails) : null;
              publish();
            },
            (error) => {
              if (error.code === "permission-denied" && attempt < 4) {
                retryTimer = setTimeout(() => listenPublic(attempt + 1), 500 * 2 ** attempt);
                return;
              }
              console.error("Error loading user profile:", error);
              failed = true;
              setUserAuthState({ user, profile: null, role: null, isUserLoading: false, userError: error });
            },
          );
        };
        listenPublic(0);
        const unsubscribePublic = () => {
          clearTimeout(retryTimer);
          unsubscribePublicListener();
        };

        let unsubscribePrivateListener: () => void = () => {};
        let privateRetryTimer: ReturnType<typeof setTimeout> | undefined;
        const listenPrivate = (attempt: number) => {
          unsubscribePrivateListener = onSnapshot(
            doc(firestore, "users", user.uid, PRIVATE_COLLECTION, PRIVATE_DOC_ID),
            (snap) => {
              privateData = snap.exists() ? (snap.data() as PrivateUserDetails) : null;
              publish();
            },
            (error) => {
              // Don't lock the user out over their private details: carry on
              // with the public profile alone, and keep trying in the background.
              if (privateData === undefined) {
                privateData = null;
                publish();
              }
              if (error.code === "permission-denied" && attempt < 4) {
                privateRetryTimer = setTimeout(() => listenPrivate(attempt + 1), 500 * 2 ** attempt);
                return;
              }
              console.error("Error loading private profile details:", error);
            },
          );
        };
        listenPrivate(0);
        const unsubscribePrivate = () => {
          clearTimeout(privateRetryTimer);
          unsubscribePrivateListener();
        };

        unsubscribeProfile = () => {
          unsubscribePublic();
          unsubscribePrivate();
        };
      },
      (error) => setUserAuthState({ ...SIGNED_OUT, userError: error }),
    );

    return () => {
      unsubscribeProfile?.();
      unsubscribeAuth();
    };
  }, [auth, firestore]);

  const contextValue = useMemo((): FirebaseContextState => {
    const servicesAvailable = !!(firebaseApp && firestore && auth);
    return {
      areServicesAvailable: servicesAvailable,
      firebaseApp: servicesAvailable ? firebaseApp : null,
      firestore: servicesAvailable ? firestore : null,
      auth: servicesAvailable ? auth : null,
      ...userAuthState,
    };
  }, [firebaseApp, firestore, auth, userAuthState]);

  return (
    <FirebaseContext.Provider value={contextValue}>
      <FirebaseErrorListener />
      {children}
    </FirebaseContext.Provider>
  );
};

/**
 * Hook to access core Firebase services and user authentication state.
 * Throws error if core services are not available or used outside provider.
 */
export const useFirebase = (): FirebaseServicesAndUser => {
  const context = useContext(FirebaseContext);

  if (context === undefined) {
    throw new Error("useFirebase must be used within a FirebaseProvider.");
  }

  if (
    !context.areServicesAvailable ||
    !context.firebaseApp ||
    !context.firestore ||
    !context.auth
  ) {
    throw new Error(
      "Firebase core services not available. Check FirebaseProvider props.",
    );
  }

  return {
    firebaseApp: context.firebaseApp,
    firestore: context.firestore,
    auth: context.auth,
    user: context.user,
    profile: context.profile,
    role: context.role,
    isUserLoading: context.isUserLoading,
    userError: context.userError,
  };
};

/** Hook to access Firebase Auth instance. */
export const useAuth = (): Auth => {
  const { auth } = useFirebase();
  return auth;
};

/** Hook to access Firestore instance. */
export const useFirestore = (): Firestore => {
  const { firestore } = useFirebase();
  return firestore;
};

/** Hook to access Firebase App instance. */
export const useFirebaseApp = (): FirebaseApp => {
  const { firebaseApp } = useFirebase();
  return firebaseApp;
};

/** Firestore refs/queries created through useMemoFirebase (checked by useDoc/useCollection). */
const memoizedFirebaseObjects = new WeakSet<object>();

export function isMemoizedFirebaseObject(value: unknown): boolean {
  return typeof value === "object" && value !== null && memoizedFirebaseObjects.has(value);
}

/**
 * useMemo for Firestore refs and queries. useDoc/useCollection subscribe by
 * identity, so an un-memoised query would resubscribe on every render; they
 * throw if given a ref that did not come from this hook.
 */
export function useMemoFirebase<T>(factory: () => T, deps: DependencyList): T {
  // A generic memo wrapper must forward caller-provided deps.
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo
  const memoized = useMemo(factory, deps);
  if (typeof memoized === "object" && memoized !== null) memoizedFirebaseObjects.add(memoized);
  return memoized;
}

/**
 * Hook specifically for accessing the authenticated user's state.
 * Provides the Firebase User, their live Firestore profile, role, loading
 * status and any auth errors.
 */
export const useUser = (): UserHookResult => {
  const { user, profile, role, isUserLoading, userError } = useFirebase();
  return { user, profile, role, isUserLoading, userError };
};
