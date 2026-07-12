import Link from "next/link";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-4xl px-6 py-20 text-center">
      <p className="mb-4 text-sm font-medium uppercase tracking-widest text-[var(--accent)]">
        Todo + AI Agents
      </p>
      <h1 className="mb-6 text-5xl font-bold tracking-tight">
        Personal & work tasks,
        <br />
        one place.
      </h1>
      <p className="mx-auto mb-10 max-w-xl text-lg text-[var(--muted)]">
        Manage todos with status and comments. Configure separate AI agents for
        personal and work — each with its own provider, model, and system prompt.
      </p>
      <div className="flex justify-center gap-4">
        <Link
          href="/login"
          className="rounded-lg bg-[var(--accent)] px-8 py-3 font-medium text-white hover:bg-[var(--accent-hover)]"
        >
          Get started
        </Link>
        <Link
          href="/todos"
          className="rounded-lg border border-[var(--border)] px-8 py-3 font-medium hover:border-[var(--accent)]"
        >
          View todos
        </Link>
      </div>
      <div className="mt-16 grid gap-6 text-left md:grid-cols-3">
        {[
          {
            title: "Personal / Work",
            desc: "Switch tabs to keep life and work tasks separate.",
          },
          {
            title: "Status & Comments",
            desc: "Track todo → in progress → done. Comment on any task.",
          },
          {
            title: "Agent configs",
            desc: "Multiple AI presets per category — Sarvam and Claude.",
          },
        ].map((f) => (
          <div
            key={f.title}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6"
          >
            <h3 className="mb-2 font-medium">{f.title}</h3>
            <p className="text-sm text-[var(--muted)]">{f.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
