// src/services/authService.ts
import { AUTHENTICATED_AUTH_MODE } from "@/constants/authModeConstants";
import {
  ACCESS_TOKEN_KEY,
  AUTH_MODE_KEY,
  AUTH_USER_KEY,
  REFRESH_TOKEN_KEY,
} from "@/constants/storageKeys";
import { api } from "@/lib/apiClient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getDeviceInfo } from "./auth/deviceInfo";

type LoginResponse = {
  success: boolean;
  message: string;
  data: {
    user: { user_id: number; email: string };
    accessToken: string;
    refreshToken: string;
  };
};

export const login = async (email: string, password: string) => {
  const result = await api<LoginResponse>("/auth/login", {
    method: "POST",
    auth: false,
    body: JSON.stringify({ email, password }),
  });

  // 1) Must be success
  if (!result?.success) {
    throw new Error(result?.message || "Login failed");
  }

  // 2) Must have an access token
  const accessToken = result.data?.accessToken;
  if (!accessToken) {
    throw new Error("Login succeeded but access token is missing.");
  }

  const refreshToken = result.data?.refreshToken;
  if (!refreshToken) {
    throw new Error("Login succeeded but refresh token is missing.");
  }

  const user = result.data?.user;
  if (!user) {
    throw new Error("Login succeeded but user data is missing.");
  }

  await AsyncStorage.multiSet([
    [ACCESS_TOKEN_KEY, accessToken],
    [REFRESH_TOKEN_KEY, refreshToken],
    [AUTH_USER_KEY, JSON.stringify(user)],
    [AUTH_MODE_KEY, AUTHENTICATED_AUTH_MODE],
  ]);

  return user;
};

export const loginWithGoogle = async (googleIdToken: string) => {
  // Get device info to send along with the login request.
  const deviceInfo = await getDeviceInfo();
  // console.log("Device info for Google login:", deviceInfo);
  // console.log("Google ID Token for login:", googleIdToken);

  const result = await api<LoginResponse>("/auth/google-login", {
    method: "POST",
    auth: false,
    body: JSON.stringify({ id_token: googleIdToken, device: deviceInfo }),
  });

  console.log("Backend response for Google login:", result);

  if (!result?.success) {
    throw new Error(result?.message || "Google login failed");
  }

  const accessToken = result.data?.accessToken;
  if (!accessToken) {
    throw new Error("Google login succeeded but access token is missing.");
  }

  const refreshToken = result.data?.refreshToken;
  if (!refreshToken) {
    throw new Error("Google login succeeded but refresh token is missing.");
  }

  const user = result.data?.user;
  if (!user) {
    throw new Error("Google login succeeded but user data is missing.");
  }

  await AsyncStorage.multiSet([
    [ACCESS_TOKEN_KEY, accessToken],
    [REFRESH_TOKEN_KEY, refreshToken],
    [AUTH_USER_KEY, JSON.stringify(user)],
    [AUTH_MODE_KEY, AUTHENTICATED_AUTH_MODE],
  ]);

  return user;
};

export const getStoredUser = async () => {
  const raw = await AsyncStorage.getItem(AUTH_USER_KEY);
  return raw ? JSON.parse(raw) : null;
};

export const logout = async () => {
  try {
    await api("/auth/logout", {
      method: "POST",
    });
  } catch {
    // ignore errors — logout should still proceed locally
  } finally {
    await AsyncStorage.multiRemove([
      ACCESS_TOKEN_KEY,
      REFRESH_TOKEN_KEY,
      AUTH_USER_KEY,
      AUTH_MODE_KEY,
    ]);
  }
};
