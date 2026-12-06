// src/services/authService.ts
import { AUTHENTICATED_AUTH_MODE } from "@/constants/authModeConstants";
import {
  ACCESS_TOKEN_KEY,
  AUTH_MODE_KEY,
  AUTH_USER_KEY,
  REFRESH_TOKEN_KEY,
} from "@/constants/storageKeys";
import { api } from "@/lib/apiClient";
import { saveDeviceId } from "@/services/auth/deviceInfo";
import { clearTokens, saveTokens } from "@/services/tokenService";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getDeviceInfo } from "./auth/deviceInfo";
import { getAccessToken } from "./tokenService";

type LoginResponse = {
  success: boolean;
  message: string;
  data: {
    device_id: string;
    accessToken: string;
    refreshToken: string;
    user: { email: string };
  };
};

export const login = async (email: string, password: string) => {
  const deviceInfo = await getDeviceInfo();

  const result = await api<LoginResponse>("/auth/login", {
    method: "POST",
    auth: false,
    body: JSON.stringify({ email, password, device: deviceInfo }),
  });

  // console.log("Backend response for login:", result);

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

  await saveTokens(accessToken, refreshToken);

  await AsyncStorage.multiSet([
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

  // console.log("Backend response for Google login:", result);

  if (!result?.success) {
    throw new Error(result?.message || "Google login failed");
  }

  const { accessToken, refreshToken, user, device_id } = result.data ?? {};

  if (!accessToken) {
    throw new Error("Google login succeeded but access token is missing.");
  }

  if (!refreshToken) {
    throw new Error("Google login succeeded but refresh token is missing.");
  }

  if (!user) {
    throw new Error("Google login succeeded but user data is missing.");
  }

  // Persist the device ID returned by the backend for future login requests.
  if (device_id) {
    await saveDeviceId(device_id);
  }

  // Store sensitive credentials securely.
  await saveTokens(accessToken, refreshToken);

  // Store nonsensitive authentication state separately.
  await AsyncStorage.multiSet([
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
    const accessToken = await getAccessToken();

    if (accessToken) {
      await api("/auth/logout", {
        method: "POST",
        auth: false,
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });
    }
  } catch (error) {
    // Backend logout is best-effort.
    // Local logout must still proceed.
    console.error("Logout API failed:", error);
  } finally {
    await clearTokens();

    await AsyncStorage.multiRemove([
      AUTH_USER_KEY,
      AUTH_MODE_KEY,
      ACCESS_TOKEN_KEY,
      REFRESH_TOKEN_KEY,
    ]);
  }
};
