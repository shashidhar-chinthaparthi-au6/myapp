import "@/lib/ai-credentials";
import { aiProviderIdSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { listAIProviderHistory } from "@/lib/ai-credentials";

export async function GET(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const providerParam = searchParams.get("provider");
    let provider = undefined;
    if (providerParam) {
      const parsed = aiProviderIdSchema.safeParse(providerParam);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid provider" }, { status: 400 });
      }
      provider = parsed.data;
    }

    const history = await listAIProviderHistory(provider);
    return NextResponse.json(history);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load history" },
      { status: 500 }
    );
  }
}
