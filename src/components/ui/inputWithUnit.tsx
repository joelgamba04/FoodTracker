// src/components/ui/inputWithUnit.tsx
import { COLORS } from "@/theme/color";
import React, { forwardRef } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from "react-native";

type InputWithUnitProps = TextInputProps & {
  unit: string;
};

type TextInputRef = React.ComponentRef<typeof TextInput>;

export const InputWithUnit = forwardRef<TextInputRef, InputWithUnitProps>(
  ({ unit, style, ...inputProps }, ref) => {
    return (
      <View style={styles.inputUnitWrap}>
        <TextInput
          ref={ref}
          style={[styles.inputUnitInput, style]}
          placeholderTextColor={COLORS.textMuted}
          {...inputProps}
        />
        <Text style={styles.inputUnitSuffix}>{unit}</Text>
      </View>
    );
  },
);

InputWithUnit.displayName = "InputWithUnit";

const styles = StyleSheet.create({
  inputUnitWrap: {
    minHeight: 58,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 18,
    backgroundColor: COLORS.inputBackground,
    borderColor: COLORS.inputBorder,
    flexDirection: "row",
    alignItems: "center",
    color: COLORS.textPrimary,
  },
  inputUnitInput: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 14,
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  inputUnitSuffix: {
    marginLeft: 10,
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: "700",
  },
});
