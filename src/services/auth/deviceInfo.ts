import * as Device from "expo-device";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const DEVICE_ID_KEY = "nutriapp_device_id";

export async function getDeviceInfo() {
  const deviceId = await SecureStore.getItemAsync(DEVICE_ID_KEY);

  const deviceName = Device.deviceName || Device.modelName || "Mobile device";

  const osName =
    Platform.OS === "android"
      ? "Android"
      : Platform.OS === "ios"
        ? "iOS"
        : Device.osName || Platform.OS;

  const osVersion = Device.osVersion || "Unknown";

  return {
    ...(deviceId ? { device_id: deviceId } : {}),
    device_name: deviceName,
    browser: "NutriApp/Expo",
    os: `${osName} ${osVersion}`,
  };
}

export async function saveDeviceId(deviceId: string) {
  if (!deviceId) {
    throw new Error("Invalid device ID");
  }

  await SecureStore.setItemAsync(DEVICE_ID_KEY, deviceId);
}
