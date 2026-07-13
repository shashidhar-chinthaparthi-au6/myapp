import { BrandWordmark } from "@/components/brand-logo";
import { getStoredUser } from "@/lib/auth";
import { colors, spacing } from "@/lib/theme";
import type { AuthUser } from "@myapp/shared";
import { Link, router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

export default function HomeScreen() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getStoredUser().then((u) => {
      setUser(u);
      setLoading(false);
      if (u) router.replace("/todos");
    });
  }, []);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.brandRow}>
        <BrandWordmark logoSize={40} textSize={28} />
      </View>
      <Text style={styles.subtitle}>
        Personal & work tasks with comments, status, and AI agent configs.
      </Text>
      {user ? (
        <Link href="/todos" asChild>
          <Pressable style={styles.button}>
            <Text style={styles.buttonText}>Go to Todos</Text>
          </Pressable>
        </Link>
      ) : (
        <Link href="/login" asChild>
          <Pressable style={styles.button}>
            <Text style={styles.buttonText}>Sign in or sign up</Text>
          </Pressable>
        </Link>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: "center",
    padding: spacing.lg,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.background,
  },
  brandRow: {
    alignSelf: "center",
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: 16,
    color: colors.muted,
    marginBottom: spacing.lg,
    lineHeight: 24,
  },
  button: {
    backgroundColor: colors.accent,
    borderRadius: 10,
    padding: spacing.md,
    alignItems: "center",
  },
  buttonText: { color: "#fff", fontWeight: "600", fontSize: 16 },
});
