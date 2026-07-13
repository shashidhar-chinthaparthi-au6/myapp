import { financeChatRequestSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import "@/lib/ai-credentials";
import { getAuthUser } from "@/lib/auth";
import { runFinanceAssistant } from "@/lib/finance-assistant";
import { usageLimitResponse } from "@/lib/usage-errors";

export async function POST(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = financeChatRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await runFinanceAssistant({
      user,
      message: parsed.data.message,
      history: parsed.data.history,
      attachmentIds: parsed.data.attachmentIds,
      reportId: parsed.data.reportId,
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
