// src/services/userService.ts

import { api } from "@/lib/apiClient";
import {
  ApiUpdateProfileResponse,
  UpdateUserPayload,
} from "@/models/profilemodels";

// User Registration is handled in a separate service TLC Website and in Taguig App.

export const updateUserProfile = async (
  payload: UpdateUserPayload,
): Promise<ApiUpdateProfileResponse> => {
  const res = await api<ApiUpdateProfileResponse>("/user/update", {
    method: "PUT",
    body: JSON.stringify(payload),
  });

  // Temporary diagnostic: metadata only.
  // console.log("[PROFILE UPDATE]", {
  //   success: res?.success,
  //   message: res?.message,
  // });

  if (res?.success === false) {
    throw new Error(res.message || "Failed to update user profile");
  }

  return res;
};
