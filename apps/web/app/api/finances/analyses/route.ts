import { FinanceAnalysisReport, FinanceConversation } from "@myapp/db";
import { connectDB } from "@myapp/db";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { toFinanceAnalysisReportSummary } from "@/lib/serializers";

export async function GET(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();
    const reports = await FinanceAnalysisReport.find({ userId: user._id })
      .sort({ createdAt: -1 })
      .limit(200);

    const families = new Map<string, typeof reports>();
    for (const report of reports) {
      const rootId = report.rootReportId?.toString() ?? report._id.toString();
      const family = families.get(rootId) ?? [];
      family.push(report);
      families.set(rootId, family);
    }

    const latestByFamily = [...families.values()]
      .map((family) =>
        family.sort((a, b) => (b.version ?? 1) - (a.version ?? 1))[0]
      )
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, 100);

    const rootIds = latestByFamily.map(
      (report) => report.rootReportId?.toString() ?? report._id.toString()
    );
    const conversations = rootIds.length
      ? await FinanceConversation.find({
          userId: user._id,
          reportId: { $in: rootIds },
        })
      : [];

    const chatCounts = new Map(
      conversations.map((conversation) => [
        conversation.reportId.toString(),
        conversation.messages?.length ?? 0,
      ])
    );

    return NextResponse.json(
      latestByFamily.map((report) => {
        const rootId = report.rootReportId?.toString() ?? report._id.toString();
        const versionCount = families.get(rootId)?.length ?? 1;
        return toFinanceAnalysisReportSummary(report, {
          chatMessageCount: chatCounts.get(rootId) ?? 0,
          versionCount,
          latestVersionId: report._id.toString(),
        });
      })
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to load reports",
      },
      { status: 500 }
    );
  }
}
