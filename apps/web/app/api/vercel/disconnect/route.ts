import { User } from "@myapp/db";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";

export async function POST(request: Request) {
  const user = await getAuthUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await User.findByIdAndUpdate(user._id, {
    $unset: { vercelTokenEncrypted: 1, vercelProjectName: 1 },
  });

  return NextResponse.json({ success: true });
}
