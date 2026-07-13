import { FinanceConversation } from "@myapp/db";
import { connectDB } from "@myapp/db";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { resolveReportRootId } from "@/lib/finance-context";
import { toFinanceConversationResponse } from "@/lib/serializers";

export async function GET(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const reportId = searchParams.get("reportId");
    if (!reportId) {
      return NextResponse.json(
        { error: "reportId is required" },
        { status: 400 }
      );
    }

    await connectDB();
    const rootReportId = await resolveReportRootId(user._id, reportId);
    if (!rootReportId) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    const conversation = await FinanceConversation.findOne({
      userId: user._id,
      reportId: rootReportId,
    });

    if (!conversation) {
      return NextResponse.json({
        id: "",
        reportId: rootReportId,
        messages: [],
        createdAt: new Date(0).toISOString(),
        updatedAt: new Date(0).toISOString(),
      });
    }

    return NextResponse.json(toFinanceConversationResponse(conversation));
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to load conversation",
      },
      { status: 500 }
    );
  }
}
