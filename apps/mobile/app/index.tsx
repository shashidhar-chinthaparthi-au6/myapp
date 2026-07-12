import { clearSession, getStoredUser } from "@/lib/auth";
import { signInWithGitHub as githubSignIn } from "@/lib/github-auth";
import { colors, spacing } from "@/lib/theme";
import { Link, router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { AuthUser } from "@myapp/shared";

export default function HomeScreen() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    getStoredUser().then((u) => {
      setUser(u);
      setLoading(false);
    });
  }, []);

  async function handleSignIn() {
    setSigningIn(true);
    try {
      const u = await githubSignIn();
      setUser(u);
    } catch (e) {
      console.error(e);
    } finally {
      setSigningIn(false);
    }
  }

  async function handleLogout() {
    await clearSession();
    setUser(null);
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.badge}>AI Dev Assistant</Text>
      <Text style={styles.title}>Build with AI.</Text>
      <Text style={styles.subtitle}>Deploy to Vercel.</Text>
      <Text style={styles.description}>
        Chat with Sarvam, OpenAI, or Claude. Connect GitHub, let AI modify
        code, approve changes, and auto-deploy. Same backend as web.
      </Text>

      <Text style={styles.welcome}>Welcome to Homepage</Text>

      {user ? (
        <View style={styles.userBox}>
          <Text style={styles.userText}>
            Signed in as {user.githubUsername ?? user.name ?? user.email}
          </Text>
          <Pressable onPress={handleLogout}>
            <Text style={styles.logoutText}>Logout</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable onPress={handleSignIn}>
          <Text style={styles.signInText}>Sign in with GitHub</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.md,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  badge: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.accent,
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: colors.foreground,
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: 18,
    color: colors.muted,
    marginBottom: spacing.md,
  },
  description: {
    fontSize: 14,
    color: colors.foreground,
    marginBottom: spacing.md,
  },
  welcome: {
    fontSize: 20,
    color: colors.accent,
    marginVertical: spacing.lg,
  },
  userBox: {
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: spacing.sm,
  },
  userText: {
    fontSize: 16,
    color: colors.foreground,
  },
  logoutText: {
    fontSize: 14,
    color: colors.accent,
    marginTop: spacing.sm,
  },
  signInText: {
    fontSize: 16,
    color: colors.accent,
    textAlign: "center",
    marginTop: spacing.md,
  },
});
