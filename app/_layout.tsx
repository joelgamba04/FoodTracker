// app/_layout.tsx
import { useColorScheme } from "@/hooks/use-color-scheme";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import { Stack } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { StyleSheet } from "react-native";
import "react-native-reanimated";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AppErrorBoundary } from "@/components/AppErrorBoundary";

import {
  AUTHENTICATED_AUTH_MODE,
  GUEST_AUTH_MODE,
  SIGNED_OUT_AUTH_MODE,
} from "@/constants/authModeConstants";
import { USER_PROFILE_KEY } from "@/constants/storageKeys";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { FoodLogProvider } from "@/context/FoodLogContext";
import { HydrationProvider } from "@/context/hydrationContext";
import { ProfileProvider } from "@/context/ProfileContext";
import { loadJSON } from "@/lib/storage";
import { UserProfile } from "@/models/models";
import { COLORS } from "@/theme/color";

const isProfileComplete = (profile: UserProfile | null): boolean => {
  if (!profile) return false;
  return !!(profile.age && profile.sex && profile.height && profile.weight);
};

/**
 * Bootstraps the app flow INSIDE providers:
 * 1) Disclaimers (always show)
 * 2) Initial Profile (only if local cache is incomplete)
 * 3) Main app (AuthGate + tabs)
 */
const AppBootstrap = () => {
  const [profileStatus, setProfileStatus] = useState<
    "checking" | "incomplete" | "complete"
  >("checking");
  const { authMode, isAuthLoading } = useAuth();

  const previousAuthMode = useRef(authMode);

  // load local cached profile once

  useEffect(() => {
    if (isAuthLoading) return;

    const previousMode = previousAuthMode.current;

    const wasLoggedIn =
      previousMode === AUTHENTICATED_AUTH_MODE ||
      previousMode === GUEST_AUTH_MODE;

    const isNowSignedOut = authMode === SIGNED_OUT_AUTH_MODE;

    if (wasLoggedIn && isNowSignedOut) {
      console.log(
        "[BOOTSTRAP] Logout detected. Resetting initial profile flow.",
      );

      setProfileStatus("incomplete");
    }

    previousAuthMode.current = authMode;
  }, [authMode, isAuthLoading]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const stored = await loadJSON<UserProfile>(USER_PROFILE_KEY);
        if (!active) return;
        setProfileStatus(isProfileComplete(stored) ? "complete" : "incomplete");
      } catch (e) {
        console.warn("RootLayout: failed to load cached profile", e);
        if (active) setProfileStatus("incomplete");
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
      }}
    />
  );
};

const RootLayout = () => {
  const colorScheme = useColorScheme();

  // console.log("RootLayout render", {
  //   colorScheme,
  // });
  return (
    <SafeAreaProvider>
      <AppErrorBoundary>
        <ProfileProvider>
          <AuthProvider>
            <FoodLogProvider>
              <HydrationProvider>
                <ThemeProvider
                  value={colorScheme === "dark" ? DarkTheme : DefaultTheme}
                >
                  <AppBootstrap />
                </ThemeProvider>
              </HydrationProvider>
            </FoodLogProvider>
          </AuthProvider>
        </ProfileProvider>
      </AppErrorBoundary>
    </SafeAreaProvider>
  );
};

const styles = StyleSheet.create({
  bodyText: {
    fontSize: 14,
    color: "#333",
    lineHeight: 20,
  },
  loadingScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.background,
  },
  loadingText: {
    fontSize: 16,
    color: "#333",
  },
  fullScreenOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: COLORS.background,
    zIndex: 1000,
  },
  blockingScreen: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
  },
});

export default RootLayout;
