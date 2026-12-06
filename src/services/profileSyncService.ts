// src/services/profileSyncService.ts

import { USER_PROFILE_KEY } from "@/constants/storageKeys";
import { api } from "@/lib/apiClient";
import { loadJSON } from "@/lib/storage";
import { UserProfile } from "@/models/models";
import { type ApiUserProfileResponse } from "@/models/profilemodels";
import { updateUserProfile } from "@/services/userService";

const sexToGenderId = (sex: string) => {
  return sex === "Female" ? "2" : "1";
};

const isServerProfileEmpty = (
  profile: ApiUserProfileResponse["data"],
): boolean => {
  if (!profile) return true;

  const age = Number(profile.age);
  const gender = Number(profile.gender_id);
  const height = Number(profile.height_cm ?? profile.height);
  const weight = Number(profile.weight_kg ?? profile.weight);

  return !(
    Number.isFinite(age) &&
    age > 0 &&
    Number.isFinite(gender) &&
    gender > 0 &&
    Number.isFinite(height) &&
    height > 0 &&
    Number.isFinite(weight) &&
    weight > 0
  );
};

/**
 * Post-login rule:
 * - If server profile is NOT empty -> do nothing (server wins)
 * - If server profile IS empty -> promote draft -> cache -> PUT update -> clear draft
 *
 * Returns info to help you debug.
 */
export const syncDraftIfServerEmpty = async (): Promise<{
  didPromoteDraft: boolean;
  didUpdateServer: boolean;
}> => {
  // 1) Read server profile
  const server = await api<ApiUserProfileResponse>("/user/profile", {
    method: "GET",
  });

  if (!server?.success) {
    throw new Error(server?.message || "Unable to verify server profile");
  }

  // A null profile is the only absence case
  // we can identify explicitly from this response shape.
  if (server.data !== null) {
    return {
      didPromoteDraft: false,
      didUpdateServer: false,
    };
  }

  // 2) Server is empty -> try draft
  const draft = await loadJSON<UserProfile>(USER_PROFILE_KEY);
  if (!draft) {
    // no draft available; nothing to promote
    return { didPromoteDraft: false, didUpdateServer: false };
  }

  await updateUserProfile({
    gender_id: sexToGenderId(draft.sex),
    age: String(draft.age ?? ""),
    height_cm: String(draft.height ?? ""),
    weight_kg: String(draft.weight ?? ""),
    activity_level: "active",
  });

  return { didPromoteDraft: true, didUpdateServer: true };
};
