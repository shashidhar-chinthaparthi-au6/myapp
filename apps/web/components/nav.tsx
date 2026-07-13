"use client";

import { createApiClient } from "@myapp/shared";
import type { AuthUser } from "@myapp/shared";
import Link from "next/link";
import { BrandWordmark } from "@/components/brand-logo";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

const api = createApiClient("");

export function Nav() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const pathname = usePathname();
  const hideNav = pathname === "/login";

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

  if (hideNav) return null;

  return (
    <header className="border-b border-[var(--border)] bg-[var(--surface)]/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="hover:opacity-90 transition-opacity">
          <BrandWordmark />
        </Link>
        <nav className="flex items-center gap-6 text-sm text-[var(--muted)]">
          {user ? (
            <>
              <Link href="/todos" className="hover:text-white transition-colors">
                Todos
              </Link>
              <Link
                href="/finances"
                className="hover:text-white transition-colors"
              >
                Finances
              </Link>
              <Link
                href="/health"
                className="hover:text-white transition-colors"
              >
                Health
              </Link>
              <Link
                href="/settings"
                className="hover:text-white transition-colors"
              >
                Settings
              </Link>
              <Link
                href="/settings/usage"
                className="hover:text-white transition-colors"
              >
                Usage
              </Link>
              <Link
                href="/settings/providers"
                className="hover:text-white transition-colors"
              >
                AI Providers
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
