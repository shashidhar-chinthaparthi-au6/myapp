import "@/lib/ai-credentials";
import { providerRegistry } from "@myapp/ai";
import { NextResponse } from "next/server";
import { listAIProviderSettings } from "@/lib/ai-credentials";

export async function GET() {
  const [providers, settings] = await Promise.all([
    providerRegistry.listProvidersAsync(),
    listAIProviderSettings(),
  ]);

  const merged = providers.map((p) => {
    const setting = settings.find((s) => s.provider === p.id);
    return {
      ...p,
      models: setting?.models?.length ? setting.models : p.models,
      lastVerifiedAt: setting?.lastVerifiedAt,
    };
  });

  return NextResponse.json(merged);
}
