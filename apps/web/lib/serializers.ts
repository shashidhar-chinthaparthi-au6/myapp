import type {
  AIPresetDocument,
  CommentDocument,
  TodoDocument,
} from "@myapp/db";
import type { AgentConfig, Comment, Todo, TodoDetail } from "@myapp/shared";

export function toPresetResponse(doc: AIPresetDocument): AgentConfig {
  return {
    id: doc._id.toString(),
    name: doc.name,
    provider: doc.provider,
    model: doc.model,
    temperature: doc.temperature,
    maxTokens: doc.maxTokens ?? undefined,
    reasoningEffort: doc.reasoningEffort ?? undefined,
    category: doc.category ?? "personal",
    systemPrompt: doc.systemPrompt ?? undefined,
    isDefault: doc.isDefault,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function toTodoResponse(
  doc: TodoDocument,
  commentCount = 0
): Todo {
  return {
    id: doc._id.toString(),
    title: doc.title,
    description: doc.description ?? "",
    category: doc.category,
    status: doc.status,
    agentConfigId: doc.agentConfigId?.toString(),
    commentCount,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function toCommentResponse(doc: CommentDocument): Comment {
  return {
    id: doc._id.toString(),
    todoId: doc.todoId.toString(),
    content: doc.content,
    authorName: doc.authorName,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export function toTodoDetailResponse(
  doc: TodoDocument,
  comments: CommentDocument[]
): TodoDetail {
  return {
    ...toTodoResponse(doc, comments.length),
    comments: comments.map(toCommentResponse),
  };
}
