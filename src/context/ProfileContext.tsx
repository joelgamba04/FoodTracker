// src/context/ProfileContext.tsx

import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  AUTHENTICATED_AUTH_MODE,
  GUEST_AUTH_MODE,
} from "@/constants/authModeConstants";
import { ARBITRARY_RDI } from "@/constants/recommendedDailyIntake";
import { USER_PROFILE_KEY } from "@/constants/storageKeys";
import { api } from "@/lib/apiClient";
import { calculateRecommendedIntake } from "@/lib/recommendedIntake";
import { loadJSON, saveJSON } from "@/lib/storage";
import { UserProfile } from "@/models/models";
import type { UpdateUserPayload } from "@/models/profilemodels";
import { type ApiUserProfileResponse } from "@/models/profilemodels";
import { updateUserProfile } from "@/services/userService";
import { useAuth } from "./AuthContext";

// ----- Types -----
export type NutrientKey = keyof typeof ARBITRARY_RDI;

interface NutrientGoal {
  name: string;
  amount: number;
  unit: string;
}

interface ProfileContextType {
  profile: UserProfile;
  rdi: Record<NutrientKey, NutrientGoal>;
  isProfileLoading: boolean;

  // Local update (your existing behavior)
  updateProfile: (newProfile: UserProfile) => Promise<void>;

  // NEW: refresh from backend (GET /user/profile)
  refreshProfile: () => Promise<boolean>;
  saveProfileToServer: (nextProfile: UserProfile) => Promise<void>;
  reloadLocalProfile: () => Promise<void>;
  isGuest: boolean;
}

const ProfileContext = createContext<ProfileContextType | undefined>(undefined);

const apiToUserProfile = (
  res: NonNullable<ApiUserProfileResponse["data"]>,
): UserProfile => ({
  age: String(res.age ?? ""),
  sex: String(res.gender_id) === "2" ? "Female" : "Male",
  height: String(res.height_cm ?? res.height ?? ""),
  weight: String(res.weight_kg ?? res.weight ?? ""),
});

// ----- Provider -----
export const ProfileProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [profile, setProfile] = useState<UserProfile>({
    age: "",
    sex: "Male",
    height: "",
    weight: "",
  });

  const [isProfileLoading, setIsProfileLoading] = useState(true);
  const { authMode } = useAuth();

  const isGuest = authMode === GUEST_AUTH_MODE;

  // Always derive RDI from the current profile (prevents stale RDI)
  const rdi = useMemo<Record<NutrientKey, NutrientGoal>>(() => {
    try {
      return calculateRecommendedIntake(profile);
    } catch {
      return ARBITRARY_RDI;
    }
  }, [profile]);

  // 1) Load cached profile fast on startup, then optionally refresh from API
  useEffect(() => {
    (async () => {
      try {
        const cached = await loadJSON<UserProfile>(USER_PROFILE_KEY);
        // console.log("ProfileProvider: loaded cached profile", cached);
        if (cached) setProfile(cached);
      } catch (e) {
        console.warn("ProfileProvider: failed to load cached profile", e);
      } finally {
        setIsProfileLoading(false);
      }
    })();
  }, []);

  // 2) Local update + persist (same as your current updateProfile but Promise-safe)

  const updateProfile = useCallback(async (newProfile: UserProfile) => {
    // Persist first so failed storage operations
    // do not report a successful local save.
    await saveJSON(USER_PROFILE_KEY, newProfile);

    setProfile(newProfile);
  }, []);

  const reloadLocalProfile = useCallback(async () => {
    const cached = await loadJSON<UserProfile>(USER_PROFILE_KEY);

    setProfile(
      cached ?? {
        age: "",
        sex: "Male",
        height: "",
        weight: "",
      },
    );
  }, []);

  // 3) NEW: Refresh from backend GET /user/profile and cache it

  const refreshProfile = useCallback(async (): Promise<boolean> => {
    try {
      const res = await api<ApiUserProfileResponse>("/user/profile", {
        method: "GET",
      });

      if (!res?.success || !res.data) {
        throw new Error(res?.message || "Failed to load profile");
      }

      const nextProfile = apiToUserProfile(res.data);

      if (!nextProfile.age || !nextProfile.height || !nextProfile.weight) {
        console.warn(
          "[PROFILE] Incomplete server profile. Keeping local data.",
        );
        return false;
      }

      // Persist before updating React state.
      await saveJSON(USER_PROFILE_KEY, nextProfile);
      setProfile(nextProfile);

      return true;
    } catch (error) {
      console.warn("[PROFILE] Refresh failed:", error);

      try {
        await reloadLocalProfile();
      } catch (cacheError) {
        console.warn("[PROFILE] Local fallback failed:", cacheError);
      }

      return false;
    }
  }, [reloadLocalProfile]);

  const saveProfileToServer = useCallback(
    async (nextProfile: UserProfile) => {
      // Only authenticated users can synchronize with the backend.
      if (authMode !== AUTHENTICATED_AUTH_MODE) {
        return;
      }

      const payload: UpdateUserPayload = {
        gender_id: nextProfile.sex === "Female" ? "2" : "1",
        age: nextProfile.age,
        height_cm: nextProfile.height,
        weight_kg: nextProfile.weight,
        activity_level: "active",
      };

      // The backend identifies the user from the access token.
      await updateUserProfile(payload);

      // Refresh locally cached profile using the backend response.
      const refreshed = await refreshProfile();

      if (!refreshed) {
        console.warn(
          "[PROFILE] Server update succeeded, but profile refresh was unavailable.",
        );
      }
    },
    [authMode, refreshProfile],
  );

  return (
    <ProfileContext.Provider
      value={{
        profile,
        rdi,
        isProfileLoading,
        updateProfile,
        refreshProfile,
        saveProfileToServer,
        reloadLocalProfile,
        isGuest,
      }}
    >
      {children}
    </ProfileContext.Provider>
  );
};

export const useProfile = () => {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error("useProfile must be used within a ProfileProvider");
  return ctx;
};
