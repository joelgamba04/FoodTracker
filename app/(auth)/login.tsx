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
import React, { useEffect, useMemo, useRef, useState } from "react";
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

  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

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
        console.log("[EMAIL LOGIN] Request failed:", {
          kind: e.kind,
          status: e.status,
          message: e.message,
          backendMessage:
            typeof e.body === "object" &&
            e.body !== null &&
            typeof e.body.message === "string"
              ? e.body.message
              : undefined,
        });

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

  React.useEffect(() => {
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

      // console.log("Google Sign-In result:", result);
      const idToken = result.idToken;

      if (!idToken) {
        throw new Error("Google ID token was not returned.");
      }

      const BEResult = await loginWithGoogle(idToken);
      // console.log(
      //   "login.handleGoogleLogin: Backend login with Google result:",
      //   BEResult,
      // );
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
      console.log("[LOGIN] Authenticated, navigating to Dashboard");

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

              {/* FORM CARD */}
              <View style={[styles.card, { width: CARD_MAX_WIDTH }]}>
                <View style={styles.logoRow}>
                  <View style={styles.logoHalo}>
                    <Image
                      source={require("../../assets/images/FixedSquareNoBg.png")}
                      style={styles.logo}
                      resizeMode="contain"
                    />
                  </View>

                  <View style={styles.brandText}>
                    <Text style={styles.appName}>Taguig NutriApp</Text>
                    <Text style={styles.appSub}>City Government of Taguig</Text>
                  </View>
                </View>

                <Text style={styles.title}>Log in</Text>
                <Text style={styles.subtitle}>
                  Use your account to continue.
                </Text>

                {!!err && <Text style={styles.errorText}>{err}</Text>}

                <View style={styles.field}>
                  <Text style={styles.label}>Email</Text>
                  <TextInput
                    placeholder="name@email.com"
                    placeholderTextColor={COLORS.disabledText}
                    style={styles.input}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    textContentType="emailAddress"
                    returnKeyType="next"
                    value={email}
                    onChangeText={setEmail}
                  />
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>Password</Text>
                  <View style={styles.passwordRow}>
                    <TextInput
                      placeholder="Password"
                      placeholderTextColor={COLORS.disabledText}
                      style={[styles.input, styles.passwordInput]}
                      secureTextEntry={!showPassword}
                      textContentType="password"
                      autoCapitalize="none"
                      autoCorrect={false}
                      multiline={false}
                      returnKeyType="done"
                      enablesReturnKeyAutomatically
                      onSubmitEditing={onSubmit}
                      value={password}
                      onChangeText={setPassword}
                    />

                    <TouchableOpacity
                      onPress={() => setShowPassword((v) => !v)}
                      style={styles.showBtn}
                      accessibilityRole="button"
                    >
                      <Text style={styles.showBtnText}>
                        {showPassword ? "Hide" : "Show"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* GOOGLE SIGN-IN */}
                <View style={{ marginTop: 12 }}>
                  <TouchableOpacity
                    onPress={handleGoogleLogin}
                    disabled={loading}
                    style={[
                      styles.googleBtn,
                      loading && styles.primaryBtnDisabled,
                    ]}
                  >
                    <Text style={styles.googleBtnText}>
                      {loading ? "Signing in..." : "Sign in with Google"}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* PRIVACY POLICY & SUBMIT */}
                <View style={styles.privacyRow}>
                  <TouchableOpacity
                    onPress={togglePrivacyAccepted}
                    style={styles.checkbox}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: privacyAccepted }}
                  >
                    <Text style={styles.checkboxMark}>
                      {privacyAccepted ? "✓" : ""}
                    </Text>
                  </TouchableOpacity>

                  <Text style={styles.privacyText}>
                    I agree to the{" "}
                    <Text
                      style={styles.privacyLink}
                      onPress={() => {
                        // console.log("Opening privacy modal");
                        setPrivacyVisible(true);
                      }}
                    >
                      Privacy Policy
                    </Text>
                  </Text>
                </View>

                <TouchableOpacity
                  style={[
                    styles.primaryBtn,
                    !canSubmit && styles.primaryBtnDisabled,
                  ]}
                  disabled={!canSubmit}
                  onPress={onSubmit}
                >
                  <Text
                    style={[
                      styles.primaryBtnText,
                      !canSubmit && styles.primaryBtnTextDisabled,
                    ]}
                  >
                    {loading ? "Signing in..." : "Login"}
                  </Text>
                </TouchableOpacity>

                <View style={styles.guestRow}>
                  <TouchableOpacity
                    onPress={onGuest}
                    style={[
                      styles.guestBtn,
                      loading && styles.primaryBtnDisabled,
                    ]}
                    disabled={loading}
                    accessibilityRole="button"
                  >
                    <Text style={styles.guestText}>Continue as Guest</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setGuestInfoVisible(true)}
                    style={styles.guestInfoButton}
                    accessibilityRole="button"
                    accessibilityLabel="Learn about guest access"
                  >
                    <Ionicons
                      name="information-circle-outline"
                      size={24}
                      color={COLORS.textMuted}
                    />
                  </TouchableOpacity>
                </View>

                <Text style={styles.legal}>
                  By continuing, you agree to the app’s terms and disclaimers.
                </Text>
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

  bgImage: {
    width: "100%",
    height: "100%",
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

  card: {
    alignSelf: "center",
    backgroundColor: COLORS.whiteBGTransparent,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
    marginTop: 14,
  },

  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    justifyContent: "center",
  },
  logoHalo: {
    width: 58,
    height: 58,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  logo: { width: 42, height: 42 },
  brandText: { alignItems: "flex-start" },
  appName: {
    fontSize: 18,
    fontWeight: "900",
    color: COLORS.textPrimary,
    letterSpacing: 0.2,
  },
  appSub: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textMuted,
  },

  title: {
    marginTop: 12,
    fontSize: 18,
    fontWeight: "900",
    color: COLORS.textPrimary,
  },
  subtitle: {
    marginTop: 6,
    marginBottom: 14,
    fontSize: 13,
    color: COLORS.textMuted,
  },

  errorText: {
    color: COLORS.dangerRed,
    fontWeight: "700",
    marginBottom: 10,
  },

  field: { marginBottom: 12 },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textMuted,
    marginBottom: 6,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === "ios" ? 12 : 10,
    fontSize: 14,
    color: COLORS.textPrimary,
  },

  passwordRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  passwordInput: { flex: 1 },

  googleBtn: {
    marginTop: 6,
    borderRadius: 16,
    paddingVertical: 14,
    backgroundColor: COLORS.googleBtnBg,
    alignItems: "center",
  },
  googleBtnText: {
    color: COLORS.textInverse,
    fontWeight: "900",
    fontSize: 14,
    letterSpacing: 0.3,
  },

  showBtn: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  showBtnText: { fontSize: 12, fontWeight: "900", color: COLORS.textPrimary },

  primaryBtn: {
    marginTop: 6,
    borderRadius: 16,
    paddingVertical: 14,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnDisabled: { backgroundColor: COLORS.disabledBg },
  primaryBtnText: {
    color: COLORS.textInverse,
    fontWeight: "900",
    fontSize: 14,
    letterSpacing: 0.3,
  },
  primaryBtnTextDisabled: { color: COLORS.disabledText },

  guestRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 14,
  },

  guestBtn: {
    flex: 1,

    minHeight: 50,

    paddingVertical: 14,

    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,

    backgroundColor: COLORS.surfaceMuted,

    alignItems: "center",
    justifyContent: "center",
  },

  guestInfoButton: {
    width: 36,
    height: 36,

    marginLeft: 10,

    alignItems: "center",
    justifyContent: "center",

    borderRadius: 18,
  },

  guestInfoText: {
    fontSize: 18,
    color: COLORS.textPrimary,
  },
  guestText: {
    textAlign: "center",
    fontWeight: "700",
    color: COLORS.textPrimary,
  },

  legal: {
    marginTop: 12,
    fontSize: 11,
    lineHeight: 16,
    color: COLORS.textMuted,
  },
  privacyRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginTop: 4,
    marginBottom: 12,
    gap: 10,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  checkboxMark: {
    color: COLORS.primary,
    fontWeight: "900",
    fontSize: 14,
  },
  privacyText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.textMuted,
  },
  privacyLink: {
    color: COLORS.primary,
    fontWeight: "800",
  },
  footer: {
    textAlign: "center",
    fontSize: 11,
    color: COLORS.textMuted,
    paddingTop: 10,
  },
});

export default LoginScreen;
