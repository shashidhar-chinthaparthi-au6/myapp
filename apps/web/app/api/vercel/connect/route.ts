import { User } from "@myapp/db";
import { listVercelProjects } from "@myapp/git";
import { vercelConnectSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { encryptToken } from "@/lib/tokens";

export async function POST(request: Request) {
  const user = await getAuthUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = vercelConnectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  try {
    await listVercelProjects(parsed.data.token);
    await User.findByIdAndUpdate(user._id, {
      vercelTokenEncrypted: encryptToken(parsed.data.token),
      ...(parsed.data.projectName
        ? { vercelProjectName: parsed.data.projectName }
        : {}),
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid Vercel token" },
      { status: 400 }
    );
  }
}

export async function GET(request: Request) {
  const user = await getAuthUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { getVercelToken } = await import("@/lib/tokens");
  const token = getVercelToken(user);
  if (!token) {
    return NextResponse.json({ error: "Vercel not connected" }, { status: 400 });
  }

  try {
    const projects = await listVercelProjects(token);
    return NextResponse.json(projects);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to list projects" },
      { status: 500 }
    );
  }
}
