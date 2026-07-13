import { HealthAnalysisReport } from "@myapp/db";
import { connectDB } from "@myapp/db";
import { NextResponse } from "next/server";
import "@/lib/ai-credentials";
import { getAuthUser } from "@/lib/auth";
import { runHealthAnalysis } from "@/lib/health-assistant";
import { toHealthAnalysisReportResponse } from "@/lib/serializers";
import { usageLimitResponse } from "@/lib/usage-errors";

export async function POST(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const result = await runHealthAnalysis({ user });

    if (result.type !== "analysis" && result.type !== "advice") {
      return NextResponse.json(
        { error: result.message || "Analysis could not be completed." },
        { status: 422 }
      );
    }

    await connectDB();
    const saved = await HealthAnalysisReport.create({
      userId: user._id,
      wellnessScore: result.wellnessScore,
      summary: result.summary ?? result.message.slice(0, 500),
      report: result,
    });

    return NextResponse.json(toHealthAnalysisReportResponse(saved));
  } catch (error) {
    const limited = usageLimitResponse(error);
    if (limited) return limited;
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Analysis failed" },
      { status: 500 }
    );
  }
}
