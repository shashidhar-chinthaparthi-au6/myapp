import { connectDB } from "@myapp/db";
import { NextResponse } from "next/server";
import "@/lib/ai-credentials";
import { getAuthUser } from "@/lib/auth";
import { runFinanceRevisionFromChat } from "@/lib/finance-assistant";
import { toFinanceAnalysisReportResponse } from "@/lib/serializers";
import { usageLimitResponse } from "@/lib/usage-errors";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    await connectDB();
    const saved = await runFinanceRevisionFromChat({
      user,
      parentReportId: id,
    });

    return NextResponse.json(toFinanceAnalysisReportResponse(saved));
  } catch (error) {
    const limited = usageLimitResponse(error);
    if (limited) return limited;
    const message =
      error instanceof Error ? error.message : "Failed to generate report";
    const status = message.includes("Chat with the report first") ? 422 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
