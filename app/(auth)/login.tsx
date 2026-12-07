// app/(auth)/login.tsx
import InfoPopupModal, {
  type InfoPopupItem,
} from "@/components/InfoPopupModal";
import PrivacyPolicyModal from "@/components/PrivacyPolicyModal";
import ImageBackground from "@/components/ui/ImageBackground";
import {
  AUTHENTICATED_AUTH_MODE,
  GUEST_AUTH_MODE,
} from "@/constants/authModeConstants";
import { useRouter } from "expo-router";

import { PRIVACY_POLICY_ACCEPTED_KEY } from "@/constants/storageKeys";
import { useAuth } from "@/context/AuthContext";
import { isApiError } from "@/lib/apiClient";
import { signInWithGoogle } from "@/services/auth/googleAuth";
import { COLORS } from "@/theme/color";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useMemo, useState } from "react";
import {
  Dimensions,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

const { width } = Dimensions.get("window");
const CARD_MAX_WIDTH = Math.min(420, width - 36);

const GUEST_INFO_ITEMS: InfoPopupItem[] = [
  {
    icon: "person-outline",
    title: "Limited features",
    description:
      "Some app features may be unavailable while using Taguig NutriApp as a guest.",
  },
  {
    icon: "phone-portrait-outline",
    title: "Data stays on this device",
    description:
      "Guest data is stored locally on your device and is not linked to a registered account.",
  },
  {
    icon: "cloud-offline-outline",
    title: "No account backup",
    description:
      "Your guest data may be lost if the app is removed, its data is cleared, or you change devices.",
  },
  {
    icon: "sync-outline",
    title: "No cross-device sync",
    description:
      "Guest information does not automatically sync between multiple devices.",
  },
  {
    icon: "shield-checkmark-outline",
    title: "Create an account later",
    description:
      "A registered account can provide access to account-based features, backup, and synchronization when available.",
  },
];

export const LoginScreen = () => {
  const { login, loginAsGuest, loginWithGoogle, authMode, isAuthLoading } =
    useAuth();

  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [privacyVisible, setPrivacyVisible] = useState(false);

  const [guestInfoVisible, setGuestInfoVisible] = useState(false);

  const canSubmit = useMemo(() => {
    const e = email.trim();
    return (
      e.length > 3 &&
      e.includes("@") &&
      password.length >= 1 &&
      privacyAccepted &&
      !loading
    );
  }, [email, password, privacyAccepted, loading]);

  const onSubmit = async () => {
    if (!canSubmit) {
      setErr("Please enter a valid email and password.");
      return;
    }

    setLoading(true);
    setErr(null);

    try {
      await login(email.trim(), password);
    } catch (e: unknown) {
      console.error("Login failed:", e);

      if (isApiError(e)) {
        switch (e.kind) {
          case "NETWORK":
            setErr(
              "No internet connection or server unreachable. Please try again later.",
            );
            break;

          case "TIMEOUT":
            setErr("Login timed out. Please try again.");
            break;

          case "SERVER_UNAVAILABLE":
            setErr(
              "Server is temporarily unavailable. Please try again later.",
            );
            break;

          case "BAD_REQUEST":
            setErr(e.message || "Invalid email or password.");
            break;

          case "UNAUTHORIZED":
            setErr("Invalid email or password.");
            break;

          default:
            setErr(e.message || "Login failed. Please try again.");
            break;
        }
      } else {
        console.warn("[EMAIL LOGIN] Unexpected login error");
        setErr("Login failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const onGuest = async () => {
    if (loading) return;

    if (!privacyAccepted) {
      setErr("Please accept the Privacy Policy before continuing.");
      return;
    }

    setErr(null);
    try {
      await loginAsGuest();
    } catch (e: unknown) {
      console.error("Guest login failed:", e);
      setErr("Unable to continue as guest right now. Please try again.");
    }
  };

  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem(PRIVACY_POLICY_ACCEPTED_KEY);
      setPrivacyAccepted(saved === "true");
    })();
  }, []);

  const togglePrivacyAccepted = async () => {
    const next = !privacyAccepted;
    setPrivacyAccepted(next);
    await AsyncStorage.setItem(PRIVACY_POLICY_ACCEPTED_KEY, String(next));
  };

  const handleGoogleLogin = async () => {
    // Prevent multiple simultaneous login attempts
    if (loading) return;

    // Ensure the user has accepted the privacy policy before proceeding
    if (!privacyAccepted) {
      setErr("Please accept the Privacy Policy before continuing.");
      return;
    }

    setLoading(true);
    setErr(null);
    try {
      const result = await signInWithGoogle();

      if (!result) {
        return;
      }

      const idToken = result.idToken;

      if (!idToken) {
        throw new Error("Google ID token was not returned.");
      }

      await loginWithGoogle(idToken);
    } catch (error) {
      console.error("login.handleGoogleLogin: Google Sign-In error:", error);

      setErr(
        error instanceof Error
          ? error.message
          : "Unable to complete Google authentication.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthLoading) return;

    const hasAppAccess =
      authMode === AUTHENTICATED_AUTH_MODE || authMode === GUEST_AUTH_MODE;

    if (hasAppAccess) {
      console.log("[LOGIN] App access confirmed, navigating to Dashboard");

      router.replace("/(tabs)/DashboardPage");
    }
  }, [authMode, isAuthLoading, router]);

  return (
    <ImageBackground
      source={require("../../assets/images/login_bg.png")}
      style={styles.bg}
      contentFit="fill"
    >
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={Platform.OS === "ios" ? insets.top + 8 : 0}
        >
          <TouchableWithoutFeedback
            onPress={Keyboard.dismiss}
            accessible={false}
          >
            <ScrollView
              style={styles.flex}
              contentContainerStyle={[
                styles.scrollContent,
                { paddingBottom: insets.bottom + 24 },
              ]}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={
                Platform.OS === "ios" ? "interactive" : "on-drag"
              }
            >
              {/* BRAND BLOCK */}
              <View style={styles.brandWrap}>
                <View style={styles.brandCard}>
                  <Image
                    source={require("../../assets/images/welcome_banner.png")}
                    style={styles.thinkBig}
                    resizeMode="contain"
                  />
                </View>
              </View>

              {/* LOGIN CARD */}
              <View style={styles.loginCard}>
                <Text style={styles.loginHeading}>Welcome back</Text>
                <Text style={styles.loginDescription}>
                  Sign in to continue your health journey.
                </Text>

                {err ? (
                  <View style={styles.loginErrorBox}>
                    <Ionicons
                      name="alert-circle-outline"
                      size={19}
                      color={COLORS.dangerRed}
                    />
                    <Text style={styles.loginErrorText}>{err}</Text>
                  </View>
                ) : null}

                {/* EMAIL */}
                <View style={styles.loginField}>
                  <Text style={styles.loginLabel}>Email address</Text>

                  <View style={styles.loginInputRow}>
                    <Ionicons
                      name="mail-outline"
                      size={20}
                      color={COLORS.textMuted}
                    />

                    <TextInput
                      placeholder="Enter your email address"
                      placeholderTextColor={COLORS.textMuted}
                      style={styles.loginInput}
                      value={email}
                      onChangeText={setEmail}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="email-address"
                      autoComplete="email"
                      textContentType="emailAddress"
                      returnKeyType="next"
                      editable={!loading}
                    />
                  </View>
                </View>

                {/* PASSWORD */}
                <View style={styles.loginField}>
                  <Text style={styles.loginLabel}>Password</Text>

                  <View style={styles.loginInputRow}>
                    <Ionicons
                      name="lock-closed-outline"
                      size={20}
                      color={COLORS.textMuted}
                    />

                    <TextInput
                      placeholder="Enter your password"
                      placeholderTextColor={COLORS.textMuted}
                      style={styles.loginInput}
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      textContentType="password"
                      autoComplete="password"
                      returnKeyType="done"
                      onSubmitEditing={onSubmit}
                      editable={!loading}
                    />

                    <TouchableOpacity
                      onPress={() => setShowPassword((prev) => !prev)}
                      accessibilityRole="button"
                      accessibilityLabel={
                        showPassword ? "Hide password" : "Show password"
                      }
                    >
                      <Ionicons
                        name={showPassword ? "eye-off-outline" : "eye-outline"}
                        size={20}
                        color={COLORS.textMuted}
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* PRIVACY POLICY */}
                <View style={styles.loginPrivacyRow}>
                  <TouchableOpacity
                    style={[
                      styles.loginCheckbox,
                      privacyAccepted && styles.loginCheckboxActive,
                    ]}
                    onPress={togglePrivacyAccepted}
                    accessibilityRole="checkbox"
                    accessibilityState={{
                      checked: privacyAccepted,
                    }}
                  >
                    {privacyAccepted && (
                      <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                    )}
                  </TouchableOpacity>

                  <Text style={styles.loginPrivacyText}>
                    I agree to the{" "}
                    <Text
                      style={styles.loginPrivacyLink}
                      onPress={() => setPrivacyVisible(true)}
                    >
                      Privacy Policy
                    </Text>
                  </Text>
                </View>

                {/* EMAIL LOGIN */}
                <TouchableOpacity
                  style={[
                    styles.loginPrimaryBtn,
                    !canSubmit && styles.loginButtonDisabled,
                  ]}
                  onPress={onSubmit}
                  disabled={!canSubmit}
                  accessibilityRole="button"
                >
                  <Text style={styles.loginPrimaryText}>
                    {loading ? "Signing in..." : "Sign in"}
                  </Text>

                  {!loading && (
                    <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
                  )}
                </TouchableOpacity>

                {/* DIVIDER */}
                <View style={styles.loginDividerRow}>
                  <View style={styles.loginDivider} />
                  <Text style={styles.loginDividerText}>or continue with</Text>
                  <View style={styles.loginDivider} />
                </View>

                {/* GOOGLE LOGIN */}
                <TouchableOpacity
                  style={styles.loginGoogleBtn}
                  onPress={handleGoogleLogin}
                  disabled={loading}
                  accessibilityRole="button"
                >
                  <Ionicons name="logo-google" size={21} color="#4285F4" />

                  <Text style={styles.loginGoogleText}>
                    Sign in with Google
                  </Text>
                </TouchableOpacity>

                {/* GUEST LOGIN */}
                <View style={styles.loginGuestRow}>
                  <TouchableOpacity
                    style={styles.loginGuestButton}
                    onPress={onGuest}
                    disabled={loading}
                    accessibilityRole="button"
                  >
                    <Text style={styles.loginGuestText}>Continue as Guest</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setGuestInfoVisible(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Learn about guest access"
                  >
                    <Ionicons
                      name="information-circle-outline"
                      size={21}
                      color={COLORS.textMuted}
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {/* FOOTER */}
              <Text style={styles.footer}>
                © 2026 City Government of Taguig
              </Text>
            </ScrollView>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
        <PrivacyPolicyModal
          visible={privacyVisible}
          onClose={() => setPrivacyVisible(false)}
        />

        <InfoPopupModal
          visible={guestInfoVisible}
          title="Continue as Guest"
          description="What does continuing as a guest entail?"
          items={GUEST_INFO_ITEMS}
          buttonText="Got it"
          onClose={() => setGuestInfoVisible(false)}
        />
      </SafeAreaView>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  bg: {
    flex: 1,
    backgroundColor: COLORS.whiteBGTransparent,
  },

  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: COLORS.whiteBGTransparent },

  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 18,
    justifyContent: "space-between",
  },

  brandWrap: { paddingTop: 6, alignItems: "center" },
  brandCard: {
    width: CARD_MAX_WIDTH,
    paddingVertical: 14,
    paddingHorizontal: 14,
    backgroundColor: COLORS.whiteBGTransparent,
    shadowOpacity: 0,
    elevation: 0,
  },
  thinkBig: {
    width: "100%",
    height: Math.min(width * 0.7, 280),
  },

  footer: {
    textAlign: "center",
    fontSize: 11,
    color: COLORS.textMuted,
    paddingTop: 10,
  },

  loginCard: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: "#000",
    shadowOpacity: 0.07,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 18,
    elevation: 3,
  },

  loginHeading: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.textPrimary,
  },

  loginDescription: {
    marginTop: 6,
    marginBottom: 24,
    fontSize: 13,
    lineHeight: 20,
    color: COLORS.textMuted,
  },

  loginField: {
    marginBottom: 18,
  },

  loginLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.textPrimary,
    marginBottom: 8,
  },

  loginInputRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 14,
    gap: 10,
  },

  loginInput: {
    flex: 1,
    minWidth: 0,
    color: COLORS.textPrimary,
    fontSize: 14,
    paddingVertical: 12,
  },

  loginPrivacyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 20,
  },

  loginCheckbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },

  loginCheckboxActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },

  loginPrivacyText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textMuted,
  },

  loginPrivacyLink: {
    color: COLORS.primary,
    fontWeight: "700",
  },

  loginPrimaryBtn: {
    height: 52,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },

  loginButtonDisabled: {
    opacity: 0.5,
  },

  loginPrimaryText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },

  loginDividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 22,
    gap: 12,
  },

  loginDivider: {
    height: 1,
    flex: 1,
    backgroundColor: COLORS.border,
  },

  loginDividerText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },

  loginGoogleBtn: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },

  loginGoogleText: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },

  loginGuestRow: {
    marginTop: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },

  loginGuestButton: {
    paddingVertical: 8,
  },

  loginGuestText: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: "700",
  },

  loginErrorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    backgroundColor: "#FFF1F2",
    borderRadius: 12,
    marginTop: 12,
    marginBottom: 16,
  },

  loginErrorText: {
    flex: 1,
    color: COLORS.dangerRed,
    fontSize: 12,
    lineHeight: 18,
  },
});

export default LoginScreen;
