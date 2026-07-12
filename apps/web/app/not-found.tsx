import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-4xl px-6 py-24 text-center">
      <h1 className="mb-4 text-4xl font-bold">404</h1>
      <p className="mb-8 text-[var(--muted)]">Page not found.</p>
      <Link
        href="/"
        className="rounded-lg bg-[var(--accent)] px-6 py-3 font-medium text-white"
      >
        Go Home
      </Link>
    </div>
  );
}
