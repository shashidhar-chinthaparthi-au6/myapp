import { NextResponse } from "next/server";
import { isUsageLimitError } from "@/lib/usage-tracker";

export function usageLimitResponse(error: unknown) {
  if (isUsageLimitError(error)) {
    return NextResponse.json(
      {
        error: error.message,
        code: error.code,
        details: error.details,
      },
      { status: 429 }
    );
  }
  return null;
}
