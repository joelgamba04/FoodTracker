// src/models/profilemodels.ts

export type ApiUserProfile = {
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
  email?: string | null;

  gender_id?: number | string | null;
  age?: number | string | null;

  // Support either backend naming convention.
  height?: number | string | null;
  weight?: number | string | null;
  height_cm?: number | string | null;
  weight_kg?: number | string | null;
};

export type ApiUserProfileResponse = {
  success: boolean;
  message?: string;
  data: ApiUserProfile | null;
};

export type UpdateUserPayload = {
  gender_id: string;
  age: string;
  height_cm: string;
  weight_kg: string;
  activity_level: "sedentary" | "light" | "moderate" | "active";
};

export type ApiUpdateProfileResponse = {
  success?: boolean;
  message?: string;
  data?: unknown;
};

export type AppProfile = {
  firstName: string;
  middleName: string;
  lastName: string;
  email: string;
  genderId?: "1" | "2";
  age?: string;
  heightCm?: string;
  weightKg?: string;
  activityLevel?: "sedentary" | "light" | "moderate" | "active";
};

export const apiToAppProfile = (api: ApiUserProfile): AppProfile => ({
  firstName: api.first_name ?? "",
  middleName: api.middle_name ?? "",
  lastName: api.last_name ?? "",
  email: api.email ?? "",
  genderId: String(api.gender_id) === "2" ? "2" : "1", // Default to "1" (Male) if not specified
  age: String(api.age ?? ""),
  heightCm: String(api.height_cm ?? api.height ?? ""),
  weightKg: String(api.weight_kg ?? api.weight ?? ""),
});

export const appToUpdatePayload = (profile: AppProfile) => {
  return {
    gender_id: profile.genderId,
    age: profile.age,
    height_cm: profile.heightCm,
    weight_kg: profile.weightKg,
    activity_level: profile.activityLevel ?? "active",
  };
};
