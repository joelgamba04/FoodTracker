// src/context/AuthContext.tsx

import {
  AUTHENTICATED_AUTH_MODE,
  GUEST_AUTH_MODE,
  SIGNED_OUT_AUTH_MODE,
} from "@/constants/authModeConstants";
import {
  ACCESS_TOKEN_KEY,
  AUTH_MODE_KEY,
  AUTH_USER_KEY,
  REFRESH_TOKEN_KEY,
} from "@/constants/storageKeys";
import { AuthContextValue, AuthState } from "@/models/authModel";
import { setAuthFatalHandler } from "@/services/authFatalService";
import {
  loginWithGoogle as doGoogleLogin,
  login as doLogin,
  logout as doLogout,
  getStoredUser,
} from "@/services/authService";
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
} from "@/services/tokenService";

import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const AUTH_STORAGE_KEYS = [
  AUTH_USER_KEY,
  AUTH_MODE_KEY,
  ACCESS_TOKEN_KEY, // Legacy AsyncStorage cleanup
  REFRESH_TOKEN_KEY, // Legacy AsyncStorage cleanup
];

// Remove only authentication-related storage.
// Attempt both cleanups even if one fails.
const clearLocalAuth = async (): Promise<void> => {
  const results = await Promise.allSettled([
    clearTokens(),
    AsyncStorage.multiRemove(AUTH_STORAGE_KEYS),
  ]);

  const failure = results.find((result) => result.status === "rejected");

  if (failure?.status === "rejected") {
    throw failure.reason;
  }
};

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [authState, setAuthState] = useState<AuthState>({
    mode: SIGNED_OUT_AUTH_MODE,
    user: null,
  });

  // Register the global authentication failure handler.
  useEffect(() => {
    let handling = false;
    let active = true;

    setAuthFatalHandler(async (reason) => {
      if (!active || handling) return;

      handling = true;
      console.error("AUTH FATAL:", reason);

      try {
        await clearLocalAuth();
      } catch (error) {
        console.error("Failed to clear authentication storage:", error);
      } finally {
        if (active) {
          setAuthState({
            mode: SIGNED_OUT_AUTH_MODE,
            user: null,
          });
        }

        handling = false;
      }
    });

    return () => {
      active = false;
      setAuthFatalHandler(() => {});
    };
  }, []);

  // Restore the previous authentication state.
  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      console.log("[AUTH] Starting session restoration");

      try {
        const mode = await AsyncStorage.getItem(AUTH_MODE_KEY);

        console.log("[AUTH] Stored mode:", mode);

        if (mode === GUEST_AUTH_MODE) {
          console.log("[AUTH] Restoring guest session");

          if (active) {
            setAuthState({
              mode: GUEST_AUTH_MODE,
              user: null,
            });
          }
          return;
        }

        if (mode !== AUTHENTICATED_AUTH_MODE) {
          console.log("[AUTH] No authenticated session");
          return;
        }

        const [storedUser, accessToken, refreshToken] = await Promise.all([
          getStoredUser(),
          getAccessToken(),
          getRefreshToken(),
        ]);

        console.log("[AUTH] Session status:", {
          hasUser: Boolean(storedUser),
          hasAccessToken: Boolean(accessToken),
          hasRefreshToken: Boolean(refreshToken),
        });

        if (!storedUser || !accessToken || !refreshToken) {
          console.log("[AUTH] Clearing incomplete session");
          await clearLocalAuth();
          return;
        }

        if (active) {
          console.log("[AUTH] Restoring authenticated user");

          setAuthState({
            mode: AUTHENTICATED_AUTH_MODE,
            user: storedUser,
          });
        }
      } catch (error) {
        console.error("[AUTH] Session restoration failed:", error);
      } finally {
        console.log("[AUTH] Session restoration finished");

        if (active) {
          setIsAuthLoading(false);
        }
      }
    };

    void restoreSession();

    return () => {
      active = false;
    };
  }, []);

  const login = async (email: string, password: string) => {
    // console.log("AuthContext, Attempting login for email:", email);
    const user = await doLogin(email, password);

    setAuthState({
      mode: AUTHENTICATED_AUTH_MODE,
      user,
    });
  };

  const loginWithGoogle = async (googleIdToken: string) => {
    const user = await doGoogleLogin(googleIdToken);

    setAuthState({
      mode: AUTHENTICATED_AUTH_MODE,
      user,
    });
  };

  const logout = async () => {
    try {
      if (authState.mode === AUTHENTICATED_AUTH_MODE) {
        await doLogout();
      }
    } finally {
      try {
        await clearLocalAuth();
      } finally {
        setAuthState({
          mode: SIGNED_OUT_AUTH_MODE,
          user: null,
        });
      }
    }
  };

  const loginAsGuest = async () => {
    await clearLocalAuth();

    await AsyncStorage.setItem(AUTH_MODE_KEY, GUEST_AUTH_MODE);

    setAuthState({
      mode: GUEST_AUTH_MODE,
      user: null,
    });
  };

  const value = useMemo<AuthContextValue>(
    () => ({
      user: authState.user,
      authMode: authState.mode,
      isAuthLoading,
      login,
      loginWithGoogle,
      logout,
      loginAsGuest,
    }),
    [authState, isAuthLoading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }

  return context;
};
