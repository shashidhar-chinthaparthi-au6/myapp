import "@/lib/ai-credentials";
import { verifyAIProviderSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { verifyAIProviderSetting } from "@/lib/ai-credentials";

export async function POST(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = verifyAIProviderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await verifyAIProviderSetting({
      provider: parsed.data.provider,
      apiKey: parsed.data.apiKey,
      baseUrl: parsed.data.baseUrl,
      useStoredKey: parsed.data.useStoredKey,
      changedBy: user._id.toString(),
      persist: true,
    });

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        valid: false,
        error: error instanceof Error ? error.message : "Verification failed",
      },
      { status: 400 }
    );
  }
}
