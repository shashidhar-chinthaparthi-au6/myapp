"use client";

import { createApiClient } from "@myapp/shared";
import type { AuthUser, IntegrationStatus } from "@myapp/shared";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

const api = createApiClient("");

const navItems = [
  { href: "/", label: "Home", icon: "⌂" },
  { href: "/chat", label: "Chat", icon: "💬" },
  { href: "/integrations", label: "Integrations", icon: "🔗" },
  { href: "/settings", label: "AI Settings", icon: "⚙" },
];

export function Sidebar() {
  const pathname = usePathname();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(
    null
  );

  const load = useCallback(async () => {
    try {
      const { user } = await api.getMe();
      setUser(user);
      if (user) {
        const status = await api.getIntegrations();
        setIntegrations(status);
      }
    } catch {
      setUser(null);
      setIntegrations(null);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, pathname]);

  async function logout() {
    await api.logout();
    window.location.href = "/";
  }

  const initials =
    user?.name?.slice(0, 2).toUpperCase() ??
    user?.githubUsername?.slice(0, 2).toUpperCase() ??
    "?";

  return (
    <aside className="fixed left-0 top-0 z-40 flex h-screen w-[280px] flex-col border-r border-[var(--border)] bg-[var(--surface)]">
      <div className="border-b border-[var(--border)] px-5 py-4">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          MyApp
        </Link>
        <p className="mt-1 text-xs text-[var(--muted)]">AI Dev Assistant</p>
      </div>

      {user ? (
        <div className="border-b border-[var(--border)] p-5">
          <div className="flex items-center gap-3">
            {user.image ? (
              <img
                src={user.image}
                alt={user.name ?? "Profile"}
                className="h-14 w-14 rounded-full border-2 border-[var(--accent)] object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--accent)] text-lg font-bold text-white">
                {initials}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">
                {user.name ?? user.githubUsername}
              </p>
              {user.githubUsername && (
                <p className="truncate text-sm text-[var(--muted)]">
                  @{user.githubUsername}
                </p>
              )}
            </div>
          </div>

          <p className="mt-3 truncate text-xs text-[var(--muted)]">
            {user.email}
          </p>

          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <span
              className={`rounded-full px-2 py-1 ${
                integrations?.github.connected
                  ? "bg-green-500/15 text-green-400"
                  : "bg-[var(--border)] text-[var(--muted)]"
              }`}
            >
              GitHub {integrations?.github.connected ? "✓" : "—"}
            </span>
            <span
              className={`rounded-full px-2 py-1 ${
                integrations?.vercel.connected
                  ? "bg-green-500/15 text-green-400"
                  : "bg-[var(--border)] text-[var(--muted)]"
              }`}
            >
              Vercel {integrations?.vercel.connected ? "✓" : "—"}
            </span>
          </div>

          {integrations?.repo && (
            <p className="mt-2 truncate text-xs text-[var(--accent)]">
              {integrations.repo.fullName}
            </p>
          )}
        </div>
      ) : (
        <div className="border-b border-[var(--border)] p-5">
          <p className="mb-3 text-sm text-[var(--muted)]">
            Sign in to access chat, integrations, and AI settings.
          </p>
          <Link
            href="/login"
            className="inline-block rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)]"
          >
            Sign in with GitHub
          </Link>
        </div>
      )}

      <nav className="flex-1 space-y-1 p-3">
        {navItems.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                active
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--muted)] hover:bg-[var(--background)] hover:text-white"
              }`}
            >
              <span className="w-5 text-center">{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      {user && (
        <div className="border-t border-[var(--border)] p-4">
          <button
            onClick={logout}
            className="w-full rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--muted)] transition-colors hover:border-red-500/50 hover:text-red-400"
          >
            Logout
          </button>
        </div>
      )}
    </aside>
  );
}
