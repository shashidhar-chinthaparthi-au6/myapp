import { providerRegistry } from "@myapp/ai";
import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(providerRegistry.listProviders());
}
