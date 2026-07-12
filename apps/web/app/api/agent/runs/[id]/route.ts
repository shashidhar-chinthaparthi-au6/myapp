import { AgentRun } from "@myapp/db";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { toAgentRunResponse } from "@/lib/serializers";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const user = await getAuthUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const run = await AgentRun.findOne({ _id: id, userId: user._id });
  if (!run) {
    return NextResponse.json({ error: "Run not found" }, { status: 404 });
  }

  return NextResponse.json(toAgentRunResponse(run));
}
