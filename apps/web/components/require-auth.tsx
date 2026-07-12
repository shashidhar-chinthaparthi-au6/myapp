"use client";

import { createApiClient } from "@myapp/shared";
import type { AuthUser } from "@myapp/shared";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

const api = createApiClient("");

export function RequireAuth({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getMe()
      .then(({ user }) => {
        if (!user) {
          router.replace("/login");
          return;
        }
        setUser(user);
      })
      .catch(() => router.replace("/login"))
      .finally(() => setLoading(false));
  }, [router]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-24 text-center text-[var(--muted)]">
        Loading...
      </div>
    );
  }

  if (!user) return null;

  return <>{children}</>;
}
