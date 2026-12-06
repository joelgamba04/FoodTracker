// src/components/PostLoginSync.tsx
import { AUTHENTICATED_AUTH_MODE } from "@/constants/authModeConstants";
import { useAuth } from "@/context/AuthContext";
import { useProfile } from "@/context/ProfileContext";
import { useEffect, useRef } from "react";

const PostLoginSync = () => {
  const { authMode, isAuthLoading } = useAuth();
  const { refreshProfile } = useProfile();

  // Prevents multiple runs of the effect when authMode changes rapidly
  const didRunRef = useRef(false);

  useEffect(() => {
    if (isAuthLoading) return;

    // No backend synchronization for Guest or Signed Out.
    if (authMode !== AUTHENTICATED_AUTH_MODE) {
      didRunRef.current = false;
      return;
    }

    if (didRunRef.current) return;

    didRunRef.current = true;
    let active = true;

    const syncProfile = async () => {
      try {
        console.log("[PROFILE SYNC] Fetching backend profile");

        const refreshed = await refreshProfile();

        console.log(
          "[PROFILE SYNC]",
          refreshed
            ? "Server profile loaded successfully"
            : "Server refresh unavailable; retaining local profile",
        );

        if (active) {
          console.log("[PROFILE SYNC] Refresh completed");
        }
      } catch (error) {
        console.warn("[PROFILE SYNC] Refresh failed:", error);
      }
    };

    void syncProfile();

    return () => {
      active = false;
    };
  }, [authMode, isAuthLoading, refreshProfile]);

  return null;
};

export default PostLoginSync;
