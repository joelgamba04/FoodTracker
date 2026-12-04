// app/onboarding/DisclaimerPage.tsx

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { COLORS } from "@/theme/color";

const DISCLAIMERS = [
  {
    title: "Important Health Disclaimer",
    body: `This app is intended for use by healthy adult males and females, aged 19–59, who are residents of Taguig City and have no underlying medical comorbidities such as diabetes, hypertension, etc.

It is not a substitute for professional medical advice, diagnosis, or treatment. Always seek the advice of a qualified healthcare provider with any questions you may have regarding a medical condition or treatment, especially if you have pre-existing health issues (e.g., diabetes, hypertension, kidney disease) or are taking medication.

The RDI recommendations provided in the profile section are simplified adjustments and must be verified by a medical professional.

By accepting this disclaimer, you acknowledge that you are a healthy individual and understand the limitations of this tool. If you are unwell or have any health concerns, do not proceed without consulting a doctor.`,
  },
  {
    title: "Data Sources Disclaimer",
    body: `This application, "Taguig NutriApp," uses data sourced solely from the Philippine Dietary Reference Intakes (PDRI) 2015 (Revised September 2018, published by the Food and Nutrition Research Institute–Department of Science and Technology) and the Food Exchange Lists for Meal Planning, 4th Edition (2019), also published by DOST-FNRI.`,
  },
];
const DisclaimerScreen = () => {
  const router = useRouter();
  const { authMode } = useAuth();

  const [step, setStep] = useState(0);

  const disclaimer = DISCLAIMERS[step];
  const isLastStep = step === DISCLAIMERS.length - 1;

  const handleAccept = () => {
    if (!isLastStep) {
      setStep((previous) => previous + 1);
      return;
    }

    router.replace("/onboarding/InitialProfileRouteScreen");
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.step}>
          Disclaimer {step + 1} of {DISCLAIMERS.length}
        </Text>

        <Text style={styles.title}>{disclaimer.title}</Text>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator
        >
          <Text style={styles.body}>{disclaimer.body}</Text>
        </ScrollView>

        <TouchableOpacity
          style={styles.button}
          onPress={handleAccept}
          accessibilityRole="button"
        >
          <Text style={styles.buttonText}>I Understand and Accept</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F5F5",
    justifyContent: "center",
    padding: 20,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 24,
    maxHeight: "85%",
  },
  step: {
    fontSize: 12,
    color: "#777777",
    textAlign: "center",
    marginBottom: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.taguigBlue,
    textAlign: "center",
    marginBottom: 20,
  },
  scroll: {
    flexShrink: 1,
  },
  scrollContent: {
    paddingBottom: 16,
  },
  body: {
    fontSize: 14,
    lineHeight: 23,
    color: COLORS.textPrimaryDark,
  },
  button: {
    backgroundColor: COLORS.taguigGreen,
    borderRadius: 12,
    padding: 16,
    marginTop: 18,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
    textAlign: "center",
  },
});

export default DisclaimerScreen;
