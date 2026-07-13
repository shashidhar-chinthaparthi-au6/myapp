import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { loadDietHistory } from "@/lib/diet-context";

export async function GET(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const limitRaw = searchParams.get("limit");
    const limit = limitRaw ? Number(limitRaw) : undefined;

    const history = await loadDietHistory(
      user._id,
      limit && Number.isFinite(limit) ? limit : 365
    );
    return NextResponse.json(history);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to load diet history",
      },
      { status: 500 }
    );
  }
}
