import type {
  AgentConfig,
  AIUsageLimitsConfig,
  AIUsageSummary,
  AIProviderSetting,
  AIProviderVerifyResponse,
  AIProviderConfigHistoryEntry,
  AuthProviderInfo,
  AuthUser,
  Comment,
  FinanceAdviceResponse,
  FinanceAnalysisReport,
  FinanceAnalysisReportSummary,
  FinanceConversation,
  FinanceGoal,
  FinanceItem,
  FinanceItemType,
  FinanceOverview,
  FinanceProfile,
  DietAdviceResponse,
  DietConversation,
  DietFood,
  DietMealLog,
  DietOverview,
  DietHistoryResponse,
  ExerciseItem,
  ExerciseLog,
  ExerciseOverview,
  FoodScanResult,
  HealthAdviceResponse,
  HealthAnalysisReport,
  HealthAnalysisReportSummary,
  HealthItem,
  HealthItemType,
  HealthOverview,
  HealthProfile,
  OAuthProviderSetting,
  ProviderInfo,
  Todo,
  TodoCategory,
  TodoChatResponse,
  TodoDetail,
  ChatAttachmentRef,
  ChatAttachmentUploadResponse,
  ChatFeature,
  UploadableChatFile,
} from "./types";
import type { AIProviderId } from "./types";
import type {
  CreateCommentInput,
  CreateFinanceGoalInput,
  CreateFinanceItemInput,
  CreateDietFoodInput,
  CreateDietMealLogInput,
  CreateExerciseItemInput,
  CreateExerciseLogInput,
  CreateHealthItemInput,
  CreatePresetInput,
  CreateTodoInput,
  FinanceChatRequestInput,
  DietChatRequestInput,
  HealthChatRequestInput,
  LoginInput,
  MobileAuthInput,
  RecordFinanceGoalProgressInput,
  SignupInput,
  TodoChatRequestInput,
  UpdateAIUsageLimitsInput,
  UpdateFinanceGoalInput,
  UpdateFinanceItemInput,
  ScanFoodImageInput,
  UpdateDietFoodInput,
  UpdateDietMealLogInput,
  UpdateExerciseItemInput,
  UpdateHealthItemInput,
  RecordDebtPaymentInput,
  UpsertHealthProfileInput,
  UpsertAIProviderInput,
  DeleteAIProviderInput,
  VerifyAIProviderInput,
  UpdatePresetInput,
  UpdateTodoInput,
  UpsertFinanceProfileInput,
  UpsertOAuthProviderInput,
} from "./schemas";
import { parseUsageLimitFromResponse } from "./usage-errors";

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
        code?: string;
        details?: unknown;
      };
      const usageError = parseUsageLimitFromResponse(body);
      if (usageError) throw usageError;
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

  uploadChatAttachment(
    file: UploadableChatFile,
    feature: ChatFeature = "todos"
  ) {
    const formData = new FormData();
    if ("uri" in file) {
      formData.append(
        "file",
        {
          uri: file.uri,
          name: file.name,
          type: file.type,
        } as unknown as Blob
      );
    } else {
      formData.append("file", file);
    }
    formData.append("feature", feature);

    const headers: Record<string, string> = {};
    if (this.token) headers.Authorization = `Bearer ${this.token}`;

    return fetch(`${this.baseUrl}/api/chat/attachments`, {
      method: "POST",
      credentials: "include",
      headers,
      body: formData as unknown as NonNullable<RequestInit["body"]>,
    }).then(async (response) => {
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(body.error ?? `Upload failed: ${response.status}`);
      }
      return response.json() as Promise<ChatAttachmentUploadResponse>;
    });
  }

  getChatAttachmentUrl(attachmentId: string) {
    return `${this.baseUrl}/api/chat/attachments/${attachmentId}`;
  }

  getFinanceOverview() {
    return this.request<FinanceOverview>("/api/finances/items?overview=1");
  }

  getFinanceProfile() {
    return this.request<FinanceProfile>("/api/finances/profile");
  }

  upsertFinanceProfile(input: UpsertFinanceProfileInput) {
    return this.request<FinanceProfile>("/api/finances/profile", {
      method: "PUT",
      body: JSON.stringify(input),
    });
  }

  getFinanceItems(type?: FinanceItemType) {
    const q = type ? `?type=${type}` : "";
    return this.request<FinanceItem[]>(`/api/finances/items${q}`);
  }

  createFinanceItem(input: CreateFinanceItemInput) {
    return this.request<FinanceItem>("/api/finances/items", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  updateFinanceItem(id: string, input: UpdateFinanceItemInput) {
    return this.request<FinanceItem>(`/api/finances/items/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  }

  deleteFinanceItem(id: string) {
    return this.request<{ success: boolean }>(`/api/finances/items/${id}`, {
      method: "DELETE",
    });
  }

  recordDebtPayment(id: string, input: RecordDebtPaymentInput) {
    return this.request<FinanceItem>(`/api/finances/items/${id}/payments`, {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  chatFinances(input: FinanceChatRequestInput) {
    return this.request<FinanceAdviceResponse>("/api/chat/finances", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  analyzeFinances() {
    return this.request<FinanceAnalysisReport>("/api/finances/analyze", {
      method: "POST",
      body: JSON.stringify({}),
    });
  }

  getFinanceAnalysisReports() {
    return this.request<FinanceAnalysisReportSummary[]>("/api/finances/analyses");
  }

  getFinanceAnalysisReport(id: string) {
    return this.request<FinanceAnalysisReport>(`/api/finances/analyses/${id}`);
  }

  deleteFinanceAnalysisReport(id: string) {
    return this.request<{ success: boolean }>(`/api/finances/analyses/${id}`, {
      method: "DELETE",
    });
  }

  reviseFinanceAnalysisReport(id: string) {
    return this.request<FinanceAnalysisReport>(
      `/api/finances/analyses/${id}/revise`,
      { method: "POST", body: JSON.stringify({}) }
    );
  }

  getFinanceAnalysisReportVersions(id: string) {
    return this.request<FinanceAnalysisReportSummary[]>(
      `/api/finances/analyses/${id}/versions`
    );
  }

  getFinanceGoals(status?: FinanceGoal["status"]) {
    const q = status ? `?status=${status}` : "";
    return this.request<FinanceGoal[]>(`/api/finances/goals${q}`);
  }

  createFinanceGoal(input: CreateFinanceGoalInput) {
    return this.request<FinanceGoal>("/api/finances/goals", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  updateFinanceGoal(id: string, input: UpdateFinanceGoalInput) {
    return this.request<FinanceGoal>(`/api/finances/goals/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  }

  deleteFinanceGoal(id: string) {
    return this.request<{ success: boolean }>(`/api/finances/goals/${id}`, {
      method: "DELETE",
    });
  }

  recordFinanceGoalProgress(id: string, input: RecordFinanceGoalProgressInput) {
    return this.request<FinanceGoal>(`/api/finances/goals/${id}/progress`, {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  getFinanceConversation(reportId: string) {
    return this.request<FinanceConversation>(
      `/api/finances/conversations?reportId=${encodeURIComponent(reportId)}`
    );
  }

  getHealthOverview() {
    return this.request<HealthOverview>("/api/health/items?overview=1");
  }

  getHealthProfile() {
    return this.request<HealthProfile>("/api/health/profile");
  }

  upsertHealthProfile(input: UpsertHealthProfileInput) {
    return this.request<HealthProfile>("/api/health/profile", {
      method: "PUT",
      body: JSON.stringify(input),
    });
  }

  getHealthItems(type?: HealthItemType) {
    const q = type ? `?type=${type}` : "";
    return this.request<HealthItem[]>(`/api/health/items${q}`);
  }

  createHealthItem(input: CreateHealthItemInput) {
    return this.request<HealthItem>("/api/health/items", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  updateHealthItem(id: string, input: UpdateHealthItemInput) {
    return this.request<HealthItem>(`/api/health/items/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  }

  deleteHealthItem(id: string) {
    return this.request<{ success: boolean }>(`/api/health/items/${id}`, {
      method: "DELETE",
    });
  }

  chatHealth(input: HealthChatRequestInput) {
    return this.request<HealthAdviceResponse>("/api/chat/health", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  analyzeHealth() {
    return this.request<HealthAnalysisReport>("/api/health/analyze", {
      method: "POST",
      body: JSON.stringify({}),
    });
  }

  getHealthAnalysisReports() {
    return this.request<HealthAnalysisReportSummary[]>("/api/health/analyses");
  }

  getHealthAnalysisReport(id: string) {
    return this.request<HealthAnalysisReport>(`/api/health/analyses/${id}`);
  }

  deleteHealthAnalysisReport(id: string) {
    return this.request<{ success: boolean }>(`/api/health/analyses/${id}`, {
      method: "DELETE",
    });
  }

  getDietOverview(date?: string) {
    const q = date ? `?date=${encodeURIComponent(date)}` : "";
    return this.request<DietOverview>(`/api/health/diet/overview${q}`);
  }

  getDietHistory(limit?: number) {
    const q = limit ? `?limit=${limit}` : "";
    return this.request<DietHistoryResponse>(`/api/health/diet/history${q}`);
  }

  getDietFoods() {
    return this.request<DietFood[]>("/api/health/diet/foods");
  }

  createDietFood(input: CreateDietFoodInput) {
    return this.request<DietFood>("/api/health/diet/foods", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  updateDietFood(id: string, input: UpdateDietFoodInput) {
    return this.request<DietFood>(`/api/health/diet/foods/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  }

  deleteDietFood(id: string) {
    return this.request<{ success: boolean }>(`/api/health/diet/foods/${id}`, {
      method: "DELETE",
    });
  }

  createDietMealLog(input: CreateDietMealLogInput) {
    return this.request<DietMealLog>("/api/health/diet/meals", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  deleteDietMealLog(id: string) {
    return this.request<{ success: boolean }>(`/api/health/diet/meals/${id}`, {
      method: "DELETE",
    });
  }

  scanFoodImage(input: ScanFoodImageInput) {
    return this.request<FoodScanResult>("/api/health/diet/meals/scan", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  getDietConversation() {
    return this.request<DietConversation>("/api/health/diet/conversation");
  }

  chatDiet(input: DietChatRequestInput) {
    return this.request<DietAdviceResponse>("/api/chat/health/diet", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  getExerciseOverview() {
    return this.request<ExerciseOverview>("/api/health/exercise/overview");
  }

  createExerciseItem(input: CreateExerciseItemInput) {
    return this.request<ExerciseItem>("/api/health/exercise/items", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  deleteExerciseItem(id: string) {
    return this.request<{ success: boolean }>(
      `/api/health/exercise/items/${id}`,
      { method: "DELETE" }
    );
  }

  createExerciseLog(input: CreateExerciseLogInput) {
    return this.request<ExerciseLog>("/api/health/exercise/logs", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  deleteExerciseLog(id: string) {
    return this.request<{ success: boolean }>(
      `/api/health/exercise/logs/${id}`,
      { method: "DELETE" }
    );
  }

  getAIUsage() {
    return this.request<AIUsageSummary>("/api/usage");
  }

  getAIUsageLimits() {
    return this.request<{ limits: AIUsageLimitsConfig }>("/api/usage/limits");
  }

  updateAIUsageLimits(input: UpdateAIUsageLimitsInput) {
    return this.request<{ limits: AIUsageLimitsConfig }>("/api/usage", {
      method: "PUT",
      body: JSON.stringify(input),
    });
  }

  getAIProviderSettings() {
    return this.request<AIProviderSetting[]>("/api/ai-providers");
  }

  upsertAIProviderSetting(input: UpsertAIProviderInput) {
    return this.request<AIProviderSetting>("/api/ai-providers", {
      method: "PUT",
      body: JSON.stringify(input),
    });
  }

  deleteAIProviderSetting(input: DeleteAIProviderInput) {
    return this.request<{ success: boolean }>("/api/ai-providers", {
      method: "DELETE",
      body: JSON.stringify(input),
    });
  }

  verifyAIProvider(input: VerifyAIProviderInput) {
    return this.request<AIProviderVerifyResponse>("/api/ai-providers/verify", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  getAIProviderHistory(provider?: AIProviderId) {
    const q = provider ? `?provider=${provider}` : "";
    return this.request<AIProviderConfigHistoryEntry[]>(
      `/api/ai-providers/history${q}`
    );
  }
}

export function createApiClient(baseUrl: string, token?: string) {
  return new ApiClient(baseUrl, token);
}
