//src/components/ui/ImageBackground.tsx
import { Image, type ImageSource } from "expo-image";
import React from "react";
import { StyleSheet, View, type ViewProps } from "react-native";

type ImageBackgroundProps = ViewProps & {
  source: ImageSource | number;
  children: React.ReactNode;
  contentFit?: "cover" | "contain" | "fill";
};

export default function ImageBackground({
  source,
  children,
  style,
  contentFit = "cover",
  ...props
}: ImageBackgroundProps) {
  return (
    <View {...props} style={[styles.container, style]}>
      <Image
        source={source}
        style={StyleSheet.absoluteFill}
        contentFit={contentFit}
        accessibilityElementsHidden
        importantForAccessibility="no"
      />

      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "relative",
    overflow: "hidden",
  },
});
