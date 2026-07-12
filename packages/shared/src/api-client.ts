import type {
  AgentConfig,
  AuthProviderInfo,
  AuthUser,
  Comment,
  OAuthProviderSetting,
  ProviderInfo,
  Todo,
  TodoCategory,
  TodoChatResponse,
  TodoDetail,
} from "./types";
import type {
  CreateCommentInput,
  CreatePresetInput,
  CreateTodoInput,
  LoginInput,
  MobileAuthInput,
  SignupInput,
  TodoChatRequestInput,
  UpdatePresetInput,
  UpdateTodoInput,
  UpsertOAuthProviderInput,
} from "./schemas";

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

  getAuthProviders() {
    return this.request<AuthProviderInfo[]>("/api/auth/providers");
  }

  getOAuthProviderSettings() {
    return this.request<OAuthProviderSetting[]>("/api/oauth-providers");
  }

  upsertOAuthProvider(input: UpsertOAuthProviderInput) {
    return this.request<OAuthProviderSetting>("/api/oauth-providers", {
      method: "PUT",
      body: JSON.stringify(input),
    });
  }

  signup(input: SignupInput) {
    return this.request<{ user: AuthUser; token: string }>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  login(input: LoginInput) {
    return this.request<{ user: AuthUser; token: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  getProviders() {
    return this.request<ProviderInfo[]>("/api/providers");
  }

  getAgentConfigs() {
    return this.request<AgentConfig[]>("/api/presets");
  }

  getPresets() {
    return this.getAgentConfigs();
  }

  createAgentConfig(input: CreatePresetInput) {
    return this.request<AgentConfig>("/api/presets", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  createPreset(input: CreatePresetInput) {
    return this.createAgentConfig(input);
  }

  updateAgentConfig(id: string, input: UpdatePresetInput) {
    return this.request<AgentConfig>(`/api/presets/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  }

  updatePreset(id: string, input: UpdatePresetInput) {
    return this.updateAgentConfig(id, input);
  }

  deleteAgentConfig(id: string) {
    return this.request<{ success: boolean }>(`/api/presets/${id}`, {
      method: "DELETE",
    });
  }

  deletePreset(id: string) {
    return this.deleteAgentConfig(id);
  }

  getTodos(category?: TodoCategory) {
    const q = category ? `?category=${category}` : "";
    return this.request<Todo[]>(`/api/todos${q}`);
  }

  getTodo(id: string) {
    return this.request<TodoDetail>(`/api/todos/${id}`);
  }

  createTodo(input: CreateTodoInput) {
    return this.request<Todo>("/api/todos", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  updateTodo(id: string, input: UpdateTodoInput) {
    return this.request<Todo>(`/api/todos/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  }

  deleteTodo(id: string) {
    return this.request<{ success: boolean }>(`/api/todos/${id}`, {
      method: "DELETE",
    });
  }

  addComment(todoId: string, input: CreateCommentInput) {
    return this.request<Comment>(`/api/todos/${todoId}/comments`, {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  deleteComment(todoId: string, commentId: string) {
    return this.request<{ success: boolean }>(
      `/api/todos/${todoId}/comments/${commentId}`,
      { method: "DELETE" }
    );
  }

  chatTodos(input: TodoChatRequestInput) {
    return this.request<TodoChatResponse>("/api/chat/todos", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }
}

export function createApiClient(baseUrl: string, token?: string) {
  return new ApiClient(baseUrl, token);
}
