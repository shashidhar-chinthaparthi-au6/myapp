import { connectDB, User } from "@myapp/db";
import { exchangeGitHubCode, getGitHubUser } from "@myapp/git";
import { mobileAuthSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import { createSessionToken, toAuthUser } from "@/lib/auth";
import { encryptToken } from "@/lib/tokens";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = mobileAuthSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }

    const { accessToken } = await exchangeGitHubCode(parsed.data.code);
    const ghUser = await getGitHubUser(accessToken);

    if (!ghUser.email) {
      return NextResponse.json(
        { error: "GitHub account has no email" },
        { status: 400 }
      );
    }

    await connectDB();

    let user = await User.findOne({ githubId: String(ghUser.id) });
    if (!user) {
      user = await User.findOne({ email: ghUser.email.toLowerCase() });
    }

    if (user) {
      user.githubId = String(ghUser.id);
      user.githubUsername = ghUser.login;
      user.name = ghUser.name ?? ghUser.login;
      user.image = ghUser.avatarUrl;
      user.githubTokenEncrypted = encryptToken(accessToken);
      await user.save();
    } else {
      user = await User.create({
        email: ghUser.email.toLowerCase(),
        name: ghUser.name ?? ghUser.login,
        image: ghUser.avatarUrl,
        githubId: String(ghUser.id),
        githubUsername: ghUser.login,
        githubTokenEncrypted: encryptToken(accessToken),
      });
    }

    const token = await createSessionToken(user._id.toString());

    return NextResponse.json({
      token,
      user: toAuthUser(user),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Auth failed" },
      { status: 500 }
    );
  }
}
