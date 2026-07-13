import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { getUserUsageLimits } from "@/lib/usage-tracker";

export async function GET(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const limits = await getUserUsageLimits(user._id);
    return NextResponse.json({ limits });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to load limits",
      },
      { status: 500 }
    );
  }
}
