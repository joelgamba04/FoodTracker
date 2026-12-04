import InitialProfileScreen from "@/components/InitialProfileScreen";
import {
  AUTHENTICATED_AUTH_MODE,
  GUEST_AUTH_MODE,
} from "@/constants/authModeConstants";
import { USER_PROFILE_KEY } from "@/constants/storageKeys";
import { useAuth } from "@/context/AuthContext";
import { loadJSON } from "@/lib/storage";
import { UserProfile } from "@/models/models";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

const InitialProfileRoute = () => {
  const router = useRouter();
  const { authMode, isAuthLoading } = useAuth();

  const { force } = useLocalSearchParams<{
    force?: string;
  }>();

  const [checking, setChecking] = useState(true);

  const hasAppAccess =
    authMode === AUTHENTICATED_AUTH_MODE || authMode === GUEST_AUTH_MODE;

  const navigateNext = () => {
    router.replace(hasAppAccess ? "/(tabs)/DashboardPage" : "/(auth)/login");
  };

  useEffect(() => {
    if (isAuthLoading) return;

    let active = true;

    const checkProfile = async () => {
      try {
        // A forced setup is used after logout.
        if (force === "1") {
          return;
        }

        const profile = await loadJSON<UserProfile>(USER_PROFILE_KEY);

        const isComplete = Boolean(
          profile?.age && profile?.sex && profile?.height && profile?.weight,
        );

        if (isComplete && active) {
          navigateNext();
        }
      } catch (error) {
        console.error("Failed to check initial profile:", error);
      } finally {
        if (active) {
          setChecking(false);
        }
      }
    };

    void checkProfile();

    return () => {
      active = false;
    };
  }, [isAuthLoading, force, hasAppAccess]);

  if (checking || isAuthLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return <InitialProfileScreen onComplete={navigateNext} />;
};

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
});

export default InitialProfileRoute;
