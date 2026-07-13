import { todoChatRequestSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import "@/lib/ai-credentials";
import { getAuthUser } from "@/lib/auth";
import { runTodoAssistant } from "@/lib/todo-assistant";
import { usageLimitResponse } from "@/lib/usage-errors";

export async function POST(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = todoChatRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await runTodoAssistant({
      user,
      message: parsed.data.message,
      category: parsed.data.category,
      history: parsed.data.history,
      attachmentIds: parsed.data.attachmentIds,
      mcqAnswer: parsed.data.mcqAnswer,
    });

    return NextResponse.json(result);
  } catch (error) {
    const limited = usageLimitResponse(error);
    if (limited) return limited;
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Chat failed" },
      { status: 500 }
    );
  }
}
