import Link from "next/link";

export default function HomePage() {
  return (
    <div className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(99,102,241,0.15),_transparent_50%)]" />

      <section className="mx-auto max-w-6xl px-6 py-24 text-center">
        <p className="mb-4 text-sm font-medium uppercase tracking-widest text-[var(--accent)]">
          AI Dev Assistant
        </p>
        <h1 className="mb-6 text-5xl font-bold tracking-tight md:text-6xl">
          Build with AI.
          <br />
          <span className="text-[var(--muted)]">Deploy to Vercel.</span>
        </h1>
        <p className="mx-auto mb-10 max-w-2xl text-lg text-[var(--muted)]">
          Chat with configurable AI providers — Sarvam, OpenAI, Claude.
          Connect GitHub, let AI modify your code, approve changes, and
          auto-deploy on Vercel. One backend, web and mobile in sync.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/chat"
            className="rounded-lg bg-[var(--accent)] px-6 py-3 font-medium text-white transition-colors hover:bg-[var(--accent-hover)]"
          >
            Start Chatting
          </Link>
          <Link
            href="/settings"
            className="rounded-lg border border-[var(--border)] px-6 py-3 font-medium transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-hover)]"
          >
            Configure AI
          </Link>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-6 pb-24 md:grid-cols-3">
        {[
          {
            title: "Switch AI Providers",
            desc: "Use Sarvam, OpenAI, or Claude. Save model presets and switch anytime.",
          },
          {
            title: "Web + Mobile",
            desc: "Same features on web and Expo mobile — one MongoDB backend.",
          },
          {
            title: "Git & Deploy",
            desc: "AI edits your repo, you approve, then Vercel deploys automatically.",
          },
        ].map((feature) => (
          <div
            key={feature.title}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6"
          >
            <h3 className="mb-2 text-lg font-semibold">{feature.title}</h3>
            <p className="text-sm text-[var(--muted)]">{feature.desc}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
