import { FinanceAnalysisReport } from "@myapp/db";
import { connectDB } from "@myapp/db";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { resolveReportRootId } from "@/lib/finance-context";
import { toFinanceAnalysisReportSummary } from "@/lib/serializers";

export async function GET(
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
    const rootReportId = await resolveReportRootId(user._id, id);
    if (!rootReportId) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const versions = await FinanceAnalysisReport.find({
      userId: user._id,
      $or: [{ rootReportId: rootReportId }, { _id: rootReportId }],
    }).sort({ version: 1 });

    const versionCount = versions.length;
    const latestVersionId = versions[versions.length - 1]?._id.toString();

    return NextResponse.json(
      versions.map((doc) =>
        toFinanceAnalysisReportSummary(doc, {
          versionCount,
          latestVersionId,
        })
      )
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to load versions",
      },
      { status: 500 }
    );
  }
}
