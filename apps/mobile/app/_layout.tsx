import { Tabs } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { colors } from "@/lib/theme";

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Tabs
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.foreground,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
          },
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.muted,
        }}
      >
        <Tabs.Screen name="index" options={{ title: "Home" }} />
        <Tabs.Screen name="todos/index" options={{ title: "Todos" }} />
        <Tabs.Screen name="settings" options={{ title: "Agents" }} />
        <Tabs.Screen
          name="auth-providers"
          options={{ href: null, title: "Login Providers" }}
        />
        <Tabs.Screen name="login" options={{ href: null, title: "Sign in" }} />
        <Tabs.Screen name="todos/[id]" options={{ href: null, title: "Task" }} />
      </Tabs>
    </>
  );
}
