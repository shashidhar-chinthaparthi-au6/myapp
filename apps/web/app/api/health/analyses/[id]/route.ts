import { HealthAnalysisReport } from "@myapp/db";
import { connectDB } from "@myapp/db";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { toHealthAnalysisReportResponse } from "@/lib/serializers";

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
    const report = await HealthAnalysisReport.findOne({
      _id: id,
      userId: user._id,
    });

    if (!report) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json(toHealthAnalysisReportResponse(report));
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
    const report = await HealthAnalysisReport.findOneAndDelete({
      _id: id,
      userId: user._id,
    });

    if (!report) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to delete report",
      },
      { status: 500 }
    );
  }
}
