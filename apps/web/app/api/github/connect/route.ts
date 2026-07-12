import { User } from "@myapp/db";
import { connectRepoSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";

export async function POST(request: Request) {
  const user = await getAuthUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = connectRepoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  user.connectedRepo = {
    id: parsed.data.repoId,
    owner: parsed.data.owner,
    name: parsed.data.name,
    fullName: parsed.data.fullName,
    defaultBranch: parsed.data.defaultBranch,
    url: parsed.data.url,
  };
  await User.findByIdAndUpdate(user._id, {
    connectedRepo: user.connectedRepo,
  });

  return NextResponse.json({ success: true, repo: parsed.data });
}
