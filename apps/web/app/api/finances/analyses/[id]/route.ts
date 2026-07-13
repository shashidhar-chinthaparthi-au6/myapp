import { FinanceAnalysisReport, FinanceConversation } from "@myapp/db";
import { connectDB } from "@myapp/db";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { toFinanceAnalysisReportResponse } from "@/lib/serializers";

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
    const report = await FinanceAnalysisReport.findOne({
      _id: id,
      userId: user._id,
    });

    if (!report) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json(toFinanceAnalysisReportResponse(report));
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to load report",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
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
    const report = await FinanceAnalysisReport.findOne({
      _id: id,
      userId: user._id,
    });

    if (!report) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const rootReportId = report.rootReportId?.toString() ?? report._id.toString();
    const isRoot = rootReportId === report._id.toString();

    if (isRoot) {
      await FinanceAnalysisReport.deleteMany({
        userId: user._id,
        rootReportId,
      });
      await FinanceConversation.deleteOne({
        userId: user._id,
        reportId: rootReportId,
      });
    } else {
      await FinanceAnalysisReport.deleteOne({ _id: report._id, userId: user._id });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to delete report",
      },
      { status: 500 }
    );
  }
}
