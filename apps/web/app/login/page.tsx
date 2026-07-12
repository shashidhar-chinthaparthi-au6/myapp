import Link from "next/link";

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-65px)] max-w-md flex-col items-center justify-center px-6">
      <h1 className="mb-2 text-3xl font-bold">Sign in</h1>
      <p className="mb-8 text-center text-sm text-[var(--muted)]">
        Connect with GitHub to chat, manage repos, and deploy with AI.
      </p>

      <LoginError searchParams={searchParams} />

      <a
        href="/api/auth/github"
        className="flex w-full items-center justify-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-6 py-3 font-medium transition-colors hover:border-[var(--accent)]"
      >
        Continue with GitHub
      </a>

      <Link
        href="/"
        className="mt-6 text-sm text-[var(--muted)] hover:text-white"
      >
        Back to home
      </Link>
    </div>
  );
}

async function LoginError({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  if (!params.error) return null;
  return (
    <div className="mb-6 w-full rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
      {params.error}
    </div>
  );
}
