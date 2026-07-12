import { Text, View, StyleSheet } from "react-native";
import { colors, spacing } from "@/lib/theme";

export default function HomePage() {
  return (
    <View style={styles.container}>
      <Text style={styles.welcomeText}>Welcome to Homepage</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.background,
  },
  welcomeText: {
    fontSize: 24,
    color: colors.foreground,
    padding: spacing.large,
  },
});
