import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { loadDietOverview } from "@/lib/diet-context";

export async function GET(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date") ?? undefined;

    const overview = await loadDietOverview(user._id, date ?? undefined);
    return NextResponse.json(overview);
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to load diet",
      },
      { status: 500 }
    );
  }
}
