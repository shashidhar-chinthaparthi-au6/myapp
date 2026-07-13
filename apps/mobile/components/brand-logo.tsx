import { colors } from "@/lib/theme";
import { StyleSheet, Text, View } from "react-native";

type BrandLogoProps = {
  size?: number;
};

export function BrandLogo({ size = 32 }: BrandLogoProps) {
  const radius = Math.round(size * 0.28);
  const fontSize = Math.round(size * 0.42);

  return (
    <View
      style={[
        styles.mark,
        {
          width: size,
          height: size,
          borderRadius: radius,
        },
      ]}
    >
      <Text style={[styles.letter, { fontSize, lineHeight: fontSize + 2 }]}>M</Text>
      <View
        style={[
          styles.dot,
          {
            width: size * 0.18,
            height: size * 0.18,
            borderRadius: size * 0.09,
            top: size * 0.12,
            right: size * 0.1,
          },
        ]}
      />
    </View>
  );
}

type BrandWordmarkProps = {
  logoSize?: number;
  textSize?: number;
};

export function BrandWordmark({ logoSize = 28, textSize = 18 }: BrandWordmarkProps) {
  return (
    <View style={styles.wordmark}>
      <BrandLogo size={logoSize} />
      <Text style={[styles.name, { fontSize: textSize }]}>My App</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: {
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  letter: {
    color: "#ffffff",
    fontWeight: "700",
  },
  dot: {
    position: "absolute",
    backgroundColor: "rgba(255,255,255,0.92)",
  },
  wordmark: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  name: {
    color: colors.foreground,
    fontWeight: "600",
    letterSpacing: -0.3,
  },
});
