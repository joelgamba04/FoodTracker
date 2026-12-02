//src/services/tokenService.ts

import { API_ROUTE_BASE_URL } from "@/constants/apiRouteBaseURL";
import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from "@/constants/storageKeys";
import { authFatal } from "@/services/authFatalService";
import * as SecureStore from "expo-secure-store";

const BASE_URL = API_ROUTE_BASE_URL;

export const refreshAccessToken = async (): Promise<string> => {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) {
    authFatal("missing_refresh_token");
    throw new Error("Refresh token is missing.");
  }

  const res = await fetch(`${BASE_URL}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });

  let response: any = null;
  try {
    response = await res.json();
  } catch {
    // bad payload, handle below
  }

  if (!res.ok || !response?.success || !response?.data?.accessToken) {
    authFatal("refresh_failed");
    throw new Error("Unable to refresh the access token.");
  }

  await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, response.data.accessToken);

  if (response.data.refreshToken) {
    await SecureStore.setItemAsync(
      REFRESH_TOKEN_KEY,
      response.data.refreshToken,
    );
  }

  return response.data.accessToken;
};

export const getAccessToken = async (): Promise<string | null> => {
  try {
    return await SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
  } catch {
    authFatal("storage_error");
    throw new Error("Failed to read access token.");
  }
};

export const getRefreshToken = async (): Promise<string | null> => {
  try {
    return await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
  } catch {
    authFatal("storage_error");
    throw new Error("Failed to read refresh token.");
  }
};

export const clearTokens = async (): Promise<void> => {
  try {
    await Promise.all([
      SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
      SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
    ]);
  } catch {
    authFatal("storage_error");
    console.error("Failed to clear access and or refresh token");
  }
};

export const saveTokens = async (
  accessToken: string,
  refreshToken: string,
): Promise<void> => {
  try {
    await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken);

    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
  } catch (error) {
    // Prevent using a partially saved session.
    console.error(
      "tokenService.saveTokens(): Failed to save tokens, clearing any saved tokens.",
      error,
    );
    await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY).catch(() => {});

    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY).catch(() => {});

    throw error;
  }
};
