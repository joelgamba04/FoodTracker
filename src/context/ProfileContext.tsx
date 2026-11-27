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

import { GUEST_AUTH_MODE } from "@/constants/authModeConstants";
import { ARBITRARY_RDI } from "@/constants/recommendedDailyIntake";
import {
  AUTH_MODE_KEY,
  AUTH_USER_KEY,
  USER_PROFILE_KEY,
} from "@/constants/storageKeys";
import { api } from "@/lib/apiClient";
import { calculateRecommendedIntake } from "@/lib/recommendedIntake";
import { loadJSON, saveJSON } from "@/lib/storage";
import { UserProfile } from "@/models/models";
import { updateUserProfile } from "@/services/userService";
import AsyncStorage from "@react-native-async-storage/async-storage";

// ----- Types -----
export type NutrientKey = keyof typeof ARBITRARY_RDI;

interface NutrientGoal {
  name: string;
  amount: number;
  unit: string;
}

type ApiUserProfileResponse = {
  success: boolean;
  data: {
    first_name: string;
    middle_name: string;
    last_name: string;
    email: string;
    gender_id: number; // assumed: 1=Male, 2=Female (adjust if backend differs)
    age: number;
    height: string; // "150.00"
    weight: string; // "70.00"
  };
};

interface ProfileContextType {
  profile: UserProfile;
  rdi: Record<NutrientKey, NutrientGoal>;
  isProfileLoading: boolean;

  // Local update (your existing behavior)
  updateProfile: (newProfile: UserProfile) => Promise<void>;

  // NEW: refresh from backend (GET /user/profile)
  refreshProfile: () => Promise<void>;
  saveProfileToServer: (nextProfile: UserProfile) => Promise<void>;
  reloadLocalProfile: () => Promise<void>;
  isGuest: boolean;
}

const getCurrentUserId = async (): Promise<number> => {
  const raw = await AsyncStorage.getItem(AUTH_USER_KEY);
  if (!raw) throw new Error("Not logged in.");
  const user = JSON.parse(raw);
  if (!user?.user_id) throw new Error("Missing user_id.");
  return user.user_id;
};

const ProfileContext = createContext<ProfileContextType | undefined>(undefined);

const genderIdToSex = (genderId: number): "Male" | "Female" => {
  return genderId === 2 ? "Female" : "Male";
};

const apiToUserProfile = (res: ApiUserProfileResponse["data"]): UserProfile => {
  return {
    age: String(res.age ?? ""),
    sex: genderIdToSex(res.gender_id ?? 1),
    height: String(res.height ?? ""),
    weight: String(res.weight ?? ""),
  };
};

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
  const [isGuest, setIsGuest] = useState(false);

  // Always derive RDI from the current profile (prevents stale RDI)
  const rdi = useMemo<Record<NutrientKey, NutrientGoal>>(() => {
    try {
      return calculateRecommendedIntake(profile);
    } catch {
      return ARBITRARY_RDI;
    }
  }, [profile]);

  useEffect(() => {
    (async () => {
      try {
        const mode = await AsyncStorage.getItem(AUTH_MODE_KEY);

        // Guest-safe default: if mode is missing, treat as guest
        setIsGuest(mode === GUEST_AUTH_MODE || mode == null);
      } catch (e) {
        console.warn("ProfileProvider: failed to read auth mode", e);
        setIsGuest(true);
      }
    })();
  }, []);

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
    setProfile(newProfile);

    try {
      await saveJSON(USER_PROFILE_KEY, newProfile);
    } catch (e) {
      console.warn("ProfileProvider: failed to save profile", e);
    }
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
  const refreshProfile = useCallback(async () => {
    try {
      const res = await api<ApiUserProfileResponse>("/user/profile", {
        method: "GET",
      });

      if (!res?.success) throw new Error("Failed to load profile");

      const nextProfile = apiToUserProfile(res.data);
      setProfile(nextProfile);

      // Cache the backend result as the new local profile
      try {
        await saveJSON(USER_PROFILE_KEY, nextProfile);
      } catch (e) {
        console.warn("ProfileProvider: failed to cache server profile", e);
      }
    } catch (e) {
      console.warn("ProfileProvider: refreshProfile failed", e);

      // Fallback to cached profile if API call fails
      try {
        await reloadLocalProfile();
      } catch (cacheError) {
        console.warn(
          "ProfileProvider: failed to reload cached profile",
          cacheError,
        );
      }
    }
  }, [reloadLocalProfile]);

  const saveProfileToServer = useCallback(
    async (nextProfile: UserProfile) => {
      const raw = await AsyncStorage.getItem(AUTH_USER_KEY);
      if (!raw) {
        // guest mode or logged out — do nothing
        return;
      }

      const userId = await getCurrentUserId();

      const payload = {
        gender_id: nextProfile.sex === "Female" ? "2" : "1",
        age: nextProfile.age,
        height_cm: nextProfile.height,
        weight_kg: nextProfile.weight,
        activity_level: "active",
      };

      await updateUserProfile(userId, payload);

      // Recommended: refresh from backend so app stays aligned with server formatting
      await refreshProfile();
    },
    [refreshProfile],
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
