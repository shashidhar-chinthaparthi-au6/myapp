import { FinanceAnalysisReport } from "@myapp/db";
import { connectDB } from "@myapp/db";
import { NextResponse } from "next/server";
import "@/lib/ai-credentials";
import { getAuthUser } from "@/lib/auth";
import { loadFinanceContext } from "@/lib/finance-context";
import { runFinanceAnalysis } from "@/lib/finance-assistant";
import { toFinanceAnalysisReportResponse } from "@/lib/serializers";
import { usageLimitResponse } from "@/lib/usage-errors";

export async function POST(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { profile } = await loadFinanceContext(user._id);
    const result = await runFinanceAnalysis({ user });

    if (result.type !== "analysis" && result.type !== "advice") {
      return NextResponse.json(
        { error: result.message || "Analysis could not be completed." },
        { status: 422 }
      );
    }

    await connectDB();
    const saved = await FinanceAnalysisReport.create({
      userId: user._id,
      currency: profile.currency,
      healthScore: result.healthScore,
      summary: result.summary ?? result.message.slice(0, 500),
      version: 1,
      report: result,
    });
    saved.rootReportId = saved._id;
    await saved.save();

    return NextResponse.json(toFinanceAnalysisReportResponse(saved));
  } catch (error) {
    const limited = usageLimitResponse(error);
    if (limited) return limited;
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Analysis failed" },
      { status: 500 }
    );
  }
}
