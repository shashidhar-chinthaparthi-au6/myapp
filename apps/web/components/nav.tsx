"use client";

import { createApiClient } from "@myapp/shared";
import type { AuthUser } from "@myapp/shared";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

const api = createApiClient("");

export function Nav() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const pathname = usePathname();

  const load = useCallback(async () => {
    try {
      const { user } = await api.getMe();
      setUser(user);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, pathname]);

  async function logout() {
    await api.logout();
    setUser(null);
    window.location.href = "/";
  }

  return (
    <header className="border-b border-[var(--border)] bg-[var(--surface)]/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          MyApp
        </Link>
        <nav className="flex items-center gap-6 text-sm text-[var(--muted)]">
          {user ? (
            <>
              <Link href="/chat" className="hover:text-white transition-colors">
                Chat
              </Link>
              <Link
                href="/integrations"
                className="hover:text-white transition-colors"
              >
                Integrations
              </Link>
              <Link
                href="/settings"
                className="hover:text-white transition-colors"
              >
                AI Settings
              </Link>
              <span className="text-xs">{user.githubUsername ?? user.name}</span>
              <button
                onClick={logout}
                className="hover:text-white transition-colors"
              >
                Logout
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="rounded-lg bg-[var(--accent)] px-4 py-2 text-white hover:bg-[var(--accent-hover)]"
            >
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
