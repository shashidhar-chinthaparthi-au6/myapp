"use client";

import { createApiClient, formatAgentRunMessage, isDevRequest, shouldRunAgent, sumMessageTokens } from "@myapp/shared";
import type { AgentRun, AIPreset, AuthUser, ChatMessage, IntegrationStatus } from "@myapp/shared";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { RequireAuth } from "@/components/require-auth";
import { TokenUsageBar } from "@/components/token-usage-bar";

const api = createApiClient("");

export default function ChatPage() {
  return (
    <RequireAuth>
      <ChatContent />
    </RequireAuth>
  );
}

function ChatContent() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);
  const [presets, setPresets] = useState<AIPreset[]>([]);
  const [selectedPresetId, setSelectedPresetId] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string>();
  const [error, setError] = useState<string>();
  const [sessionTokens, setSessionTokens] = useState(0);
  const [lastRequestTokens, setLastRequestTokens] = useState<number>();
  const [activeRun, setActiveRun] = useState<AgentRun | null>(null);
  const [runMessageIndex, setRunMessageIndex] = useState<number | null>(null);
  const [acting, setActing] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const selectedPreset = presets.find((p) => p.id === selectedPresetId);

  const loadSidebar = useCallback(async () => {
    const [me, ints, presetList] = await Promise.all([
      api.getMe(),
      api.getIntegrations(),
      api.getPresets(),
    ]);
    setUser(me.user);
    setIntegrations(ints);
    setPresets(presetList);
    const defaultPreset = presetList.find((p) => p.isDefault) ?? presetList[0];
    if (defaultPreset) setSelectedPresetId(defaultPreset.id);
  }, []);

  useEffect(() => {
    loadSidebar().catch((e) =>
      setError(e instanceof Error ? e.message : "Failed to load")
    );
  }, [loadSidebar]);

  useEffect(() => {
    setSessionTokens(sumMessageTokens(messages));
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (
      !activeRun ||
      ["completed", "failed", "rejected"].includes(activeRun.status) ||
      runMessageIndex === null
    ) {
      return;
    }

    setMessages((prev) => {
      const updated = [...prev];
      if (updated[runMessageIndex]) {
        updated[runMessageIndex] = {
          role: "assistant",
          content: formatAgentRunMessage(activeRun),
        };
      }
      return updated;
    });

    const interval = setInterval(async () => {
      try {
        const run = await api.getAgentRun(activeRun.id);
        setActiveRun(run);
      } catch {
        // ignore poll errors
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [activeRun, runMessageIndex]);

  const sendMessage = useCallback(async () => {
    if (!input.trim() || loading) return;

    const userMessage = input.trim();
    const buildRequest = shouldRunAgent(userMessage);

    if (buildRequest && !integrations?.repo) {
      setError("Connect a GitHub repo in Integrations before requesting code changes.");
      return;
    }

    setInput("");
    setError(undefined);
    setLoading(true);
    setRunMessageIndex(null);
    setActiveRun(null);

    const assistantIndex = messages.length + 1;
    setMessages((prev) => [
      ...prev,
      { role: "user", content: userMessage },
      { role: "assistant", content: "" },
    ]);

    try {
      let fullContent = "";
      for await (const chunk of api.streamChatEvents({
        message: userMessage,
        conversationId,
        presetId: selectedPresetId || undefined,
      })) {
        if (chunk.conversationId) setConversationId(chunk.conversationId);
        if (chunk.agentRunId) {
          const run = await api.getAgentRun(chunk.agentRunId);
          setActiveRun(run);
          setRunMessageIndex(assistantIndex);
        }
        if (chunk.content) {
          fullContent += chunk.content;
          setMessages((prev) => {
            const updated = [...prev];
            updated[assistantIndex] = {
              role: "assistant",
              content: fullContent,
            };
            return updated;
          });
        }
        if (chunk.usage) {
          setLastRequestTokens(chunk.usage.totalTokens);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to send message");
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setLoading(false);
    }
  }, [input, loading, conversationId, selectedPresetId, integrations?.repo, messages.length]);

  async function approveRun() {
    if (!activeRun) return;
    setActing(true);
    try {
      const updated = await api.approveAgentRun(activeRun.id);
      setActiveRun(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Approve failed");
    } finally {
      setActing(false);
    }
  }

  async function rejectRun() {
    if (!activeRun) return;
    setActing(true);
    try {
      const updated = await api.rejectAgentRun(activeRun.id);
      setActiveRun(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Reject failed");
    } finally {
      setActing(false);
    }
  }

  return (
    <div className="flex h-[calc(100vh-65px)] flex-col">
      <TokenUsageBar
        preset={selectedPreset}
        sessionTokens={sessionTokens}
        lastRequestTokens={lastRequestTokens}
      />
      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-64 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)] md:flex">
          <div className="border-b border-[var(--border)] p-4">
            <div className="mb-3 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent)] text-lg font-bold text-white">
                {user?.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.image} alt="" className="h-12 w-12 rounded-full" />
                ) : (
                  (user?.name?.[0] ?? user?.githubUsername?.[0] ?? "?").toUpperCase()
                )}
              </div>
              <div>
                <p className="font-medium">{user?.name ?? "User"}</p>
                <p className="text-xs text-[var(--muted)]">
                  @{user?.githubUsername ?? "github"}
                </p>
              </div>
            </div>
          </div>
          <div className="p-4 text-sm">
            <p className="mb-1 font-medium">Connected repo</p>
            {integrations?.repo ? (
              <p className="text-xs text-green-400">{integrations.repo.fullName}</p>
            ) : (
              <Link href="/integrations" className="text-xs text-amber-400 underline">
                Connect repo →
              </Link>
            )}
          </div>
        </aside>

        <div className="flex flex-1 flex-col px-4 py-4 md:px-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-semibold">Chat</h1>
            {presets.length > 0 && (
              <select
                value={selectedPresetId}
                onChange={(e) => setSelectedPresetId(e.target.value)}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
              >
                {presets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.provider}/{p.model})
                  </option>
                ))}
              </select>
            )}
          </div>

          {!integrations?.repo && (
            <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
              Ask questions freely. To change code via chat, connect a repo in{" "}
              <Link href="/integrations" className="underline">
                Integrations
              </Link>
              , then ask e.g. <em>&quot;add a home tab to the top bar&quot;</em>.
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              {error}
            </div>
          )}

          <div className="flex-1 space-y-4 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            {messages.length === 0 && (
              <p className="text-center text-[var(--muted)]">
                Ask anything here. For code changes, describe what to build — e.g.{" "}
                <em>&quot;create a sidebar with profile&quot;</em>. Progress and approval
                stay in this chat.
              </p>
            )}
            {messages.map((msg, i) => (
              <div key={i}>
                <div
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 text-sm whitespace-pre-wrap ${
                      msg.role === "user"
                        ? "bg-[var(--accent)] text-white"
                        : "bg-[var(--background)] border border-[var(--border)]"
                    }`}
                  >
                    {msg.content ||
                      (loading && i === messages.length - 1 ? "..." : "")}
                  </div>
                </div>
                {i === runMessageIndex &&
                  activeRun?.status === "awaiting_approval" && (
                    <div className="mt-2 flex gap-2 pl-1">
                      <button
                        onClick={approveRun}
                        disabled={acting}
                        className="rounded-lg bg-green-600 px-4 py-2 text-xs font-medium text-white hover:bg-green-500 disabled:opacity-50"
                      >
                        Approve & Push
                      </button>
                      <button
                        onClick={rejectRun}
                        disabled={acting}
                        className="rounded-lg border border-red-500/50 px-4 py-2 text-xs text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                {i === runMessageIndex && activeRun?.deployUrl && (
                  <a
                    href={activeRun.deployUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block pl-1 text-xs text-[var(--accent)] underline"
                  >
                    View deployment →
                  </a>
                )}
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          <form
            className="mt-4 flex gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                integrations?.repo
                  ? 'Ask a question or: "add a home tab to the top bar"'
                  : "Ask anything..."
              }
              disabled={loading || presets.length === 0}
              className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm outline-none focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim() || presets.length === 0}
              className="rounded-lg bg-[var(--accent)] px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {isDevRequest(input) ? "Build" : "Send"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
