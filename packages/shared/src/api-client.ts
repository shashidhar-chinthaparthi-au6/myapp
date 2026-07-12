import type {
  AgentRun,
  AIPreset,
  AuthUser,
  ChatRequest,
  Conversation,
  ConversationSummary,
  GitHubRepo,
  IntegrationStatus,
  ProviderInfo,
  VercelProject,
} from "./types";
import type {
  ConnectRepoInput,
  CreateAgentRunInput,
  CreateConversationInput,
  CreatePresetInput,
  MobileAuthInput,
  UpdatePresetInput,
  VercelConnectInput,
} from "./schemas";

export interface ChatStreamChunk {
  content?: string;
  agentRunId?: string;
  conversationId?: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export class ApiClient {
  constructor(
    private baseUrl: string,
    private token?: string
  ) {}

  setToken(token: string) {
    this.token = token;
  }

  private headers(): Record<string, string> {
    const h: Record<string, string> = { "Content-Type": "application/json" };
    if (this.token) h.Authorization = `Bearer ${this.token}`;
    return h;
  }

  private async request<T>(
    path: string,
    options?: RequestInit
  ): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      ...options,
      credentials: "include",
      headers: { ...this.headers(), ...options?.headers },
    });

    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      throw new Error(body.error ?? `Request failed: ${response.status}`);
    }

    return response.json() as Promise<T>;
  }

  getMe() {
    return this.request<{ user: AuthUser | null }>("/api/auth/me");
  }

  logout() {
    return this.request<{ success: boolean }>("/api/auth/logout", {
      method: "POST",
    });
  }

  mobileAuth(input: MobileAuthInput) {
    return this.request<{ token: string; user: AuthUser }>("/api/auth/mobile", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  getIntegrations() {
    return this.request<IntegrationStatus>("/api/integrations");
  }

  getProviders() {
    return this.request<ProviderInfo[]>("/api/providers");
  }

  getPresets() {
    return this.request<AIPreset[]>("/api/presets");
  }

  createPreset(input: CreatePresetInput) {
    return this.request<AIPreset>("/api/presets", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  updatePreset(id: string, input: UpdatePresetInput) {
    return this.request<AIPreset>(`/api/presets/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  }

  deletePreset(id: string) {
    return this.request<{ success: boolean }>(`/api/presets/${id}`, {
      method: "DELETE",
    });
  }

  getConversations() {
    return this.request<ConversationSummary[]>("/api/conversations");
  }

  getConversation(id: string) {
    return this.request<Conversation>(`/api/conversations/${id}`);
  }

  createConversation(input?: CreateConversationInput) {
    return this.request<Conversation>("/api/conversations", {
      method: "POST",
      body: JSON.stringify(input ?? {}),
    });
  }

  getGitHubRepos() {
    return this.request<GitHubRepo[]>("/api/github/repos");
  }

  connectRepo(input: ConnectRepoInput) {
    return this.request<{ success: boolean }>("/api/github/connect", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  disconnectRepo() {
    return this.request<{ success: boolean }>("/api/github/disconnect", {
      method: "POST",
    });
  }

  connectVercel(input: VercelConnectInput) {
    return this.request<{ success: boolean }>("/api/vercel/connect", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  getVercelProjects() {
    return this.request<VercelProject[]>("/api/vercel/connect");
  }

  disconnectVercel() {
    return this.request<{ success: boolean }>("/api/vercel/disconnect", {
      method: "POST",
    });
  }

  getAgentRuns() {
    return this.request<AgentRun[]>("/api/agent/runs");
  }

  getAgentRun(id: string) {
    return this.request<AgentRun>(`/api/agent/runs/${id}`);
  }

  createAgentRun(input: CreateAgentRunInput) {
    return this.request<AgentRun>("/api/agent/runs", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  approveAgentRun(id: string) {
    return this.request<AgentRun>(`/api/agent/runs/${id}/approve`, {
      method: "POST",
    });
  }

  rejectAgentRun(id: string) {
    return this.request<AgentRun>(`/api/agent/runs/${id}/reject`, {
      method: "POST",
    });
  }

  async *streamChatEvents(
    input: ChatRequest
  ): AsyncGenerator<ChatStreamChunk> {
    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: "POST",
      credentials: "include",
      headers: this.headers(),
      body: JSON.stringify(input),
    });

    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      throw new Error(body.error ?? `Chat failed: ${response.status}`);
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error("No response stream");

    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const data = line.slice(6);
        if (data === "[DONE]") return;
        try {
          const parsed = JSON.parse(data) as ChatStreamChunk & { error?: string };
          if (parsed.error) throw new Error(parsed.error);
          yield parsed;
        } catch (e) {
          if (e instanceof SyntaxError) continue;
          throw e;
        }
      }
    }
  }

  async *streamChat(input: ChatRequest): AsyncGenerator<string> {
    for await (const chunk of this.streamChatEvents(input)) {
      if (chunk.content) yield chunk.content;
    }
  }
}

export function createApiClient(baseUrl: string, token?: string) {
  return new ApiClient(baseUrl, token);
}
