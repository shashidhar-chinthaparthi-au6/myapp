import { createApiClient } from "@myapp/shared";
import { saveSession } from "@/lib/auth";
import { getApiBaseUrl } from "@/lib/api";
import { colors, spacing } from "@/lib/theme";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

export default function LoginScreen() {
  const [isSignup, setIsSignup] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    setLoading(true);
    setError("");
    try {
      const api = createApiClient(getApiBaseUrl());
      const result = isSignup
        ? await api.signup({ email, password, name: name || undefined })
        : await api.login({ email, password });
      await saveSession(result.token, result.user);
      router.replace("/todos");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.brand}>TodoApp</Text>
      <Text style={styles.title}>
        {isSignup ? "Create your account" : "Sign in to TodoApp"}
      </Text>
      <Text style={styles.subtitle}>
        Email and password — no third-party setup required
      </Text>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.card}>
        {isSignup && (
          <TextInput
            style={styles.input}
            placeholder="Name (optional)"
            placeholderTextColor={colors.muted}
            value={name}
            onChangeText={setName}
          />
        )}
        <TextInput
          style={styles.input}
          placeholder="Email address"
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          style={styles.input}
          placeholder={isSignup ? "Password (min 8 characters)" : "Password"}
          placeholderTextColor={colors.muted}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />
        <Pressable
          style={[styles.primaryBtn, loading && styles.disabled]}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#000" />
          ) : (
            <Text style={styles.primaryBtnText}>
              {isSignup ? "Create account" : "Sign in"}
            </Text>
          )}
        </Pressable>

        <Pressable onPress={() => setIsSignup(!isSignup)}>
          <Text style={styles.switchMode}>
            {isSignup
              ? "Already have an account? Sign in"
              : "Don't have an account? Sign up"}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    padding: spacing.lg,
  },
  brand: {
    textAlign: "center",
    fontSize: 18,
    fontWeight: "700",
    color: colors.foreground,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: colors.foreground,
    marginTop: spacing.lg,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    color: colors.muted,
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
    textAlign: "center",
  },
  error: {
    color: colors.error,
    marginBottom: spacing.sm,
    textAlign: "center",
  },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
    backgroundColor: colors.surface,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: spacing.md,
    color: colors.foreground,
    marginBottom: spacing.sm,
    backgroundColor: colors.background,
  },
  primaryBtn: {
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: spacing.md,
    alignItems: "center",
    marginTop: spacing.sm,
  },
  primaryBtnText: { color: "#000", fontWeight: "600" },
  disabled: { opacity: 0.5 },
  switchMode: {
    color: colors.muted,
    textAlign: "center",
    marginTop: spacing.md,
    fontSize: 13,
  },
});
