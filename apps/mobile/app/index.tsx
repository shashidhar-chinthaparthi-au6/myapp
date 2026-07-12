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
        <Pressable
          style={styles.primaryButton}
          onPress={handleSignIn}
          disabled={signingIn}
        >
          {signingIn ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryButtonText}>Sign in with GitHub</Text>
          )}
        </Pressable>
      )}

      <View style={styles.actions}>
        <Link href="/chat" style={styles.primaryButton}>
          <Text style={styles.primaryButtonText}>Start Chatting</Text>
        </Link>
        <Link href="/integrations" style={styles.secondaryButton}>
          <Text style={styles.secondaryButtonText}>Integrations</Text>
        </Link>
        <Link href="/settings" style={styles.secondaryButton}>
          <Text style={styles.secondaryButtonText}>AI Settings</Text>
        </Link>
      </View>

      <View style={styles.features}>
        {[
          { title: "Switch AI Providers", desc: "Sarvam, OpenAI, Claude presets." },
          { title: "Git Agent", desc: "AI edits repo, you approve the push." },
          { title: "Vercel Deploy", desc: "Auto-deploy after approved push." },
        ].map((f) => (
          <View key={f.title} style={styles.card}>
            <Text style={styles.cardTitle}>{f.title}</Text>
            <Text style={styles.cardDesc}>{f.desc}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingTop: spacing.xl },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.background,
  },
  badge: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 2,
    textTransform: "uppercase",
    marginBottom: spacing.md,
  },
  title: { color: colors.foreground, fontSize: 36, fontWeight: "700" },
  subtitle: {
    color: colors.muted,
    fontSize: 36,
    fontWeight: "700",
    marginBottom: spacing.md,
  },
  description: {
    color: colors.muted,
    fontSize: 16,
    lineHeight: 24,
    marginBottom: spacing.lg,
  },
  userBox: {
    backgroundColor: colors.surface,
    borderRadius: 10,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  userText: { color: colors.foreground, marginBottom: spacing.sm },
  logoutText: { color: colors.error, fontSize: 13 },
  actions: { gap: spacing.sm, marginBottom: spacing.xl },
  primaryButton: {
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  primaryButtonText: { color: "#fff", fontWeight: "600", fontSize: 16 },
  secondaryButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
  },
  secondaryButtonText: { color: colors.foreground, fontWeight: "600", fontSize: 16 },
  features: { gap: spacing.sm },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
  },
  cardTitle: {
    color: colors.foreground,
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 4,
  },
  cardDesc: { color: colors.muted, fontSize: 13, lineHeight: 18 },
});
