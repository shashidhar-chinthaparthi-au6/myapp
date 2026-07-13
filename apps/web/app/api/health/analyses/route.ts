import { HealthAnalysisReport } from "@myapp/db";
import { connectDB } from "@myapp/db";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { toHealthAnalysisReportSummary } from "@/lib/serializers";

export async function GET(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();
    const reports = await HealthAnalysisReport.find({ userId: user._id })
      .sort({ createdAt: -1 })
      .limit(100);

    return NextResponse.json(reports.map(toHealthAnalysisReportSummary));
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
