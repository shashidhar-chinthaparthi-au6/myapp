import { connectDB, User } from "@myapp/db";
import { exchangeGitHubCode, getGitHubUser } from "@myapp/git";
import { NextResponse } from "next/server";
import { attachSessionCookie, createSessionToken } from "@/lib/auth";
import { encryptToken } from "@/lib/tokens";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  if (!code) {
    return NextResponse.redirect(`${appUrl}/login?error=missing_code`);
  }

  try {
    const { accessToken } = await exchangeGitHubCode(code);
    const ghUser = await getGitHubUser(accessToken);

    if (!ghUser.email) {
      return NextResponse.redirect(`${appUrl}/login?error=no_email`);
    }

    await connectDB();

    let user = await User.findOne({ githubId: String(ghUser.id) });
    if (!user) {
      user = await User.findOne({ email: ghUser.email.toLowerCase() });
    }

    const userData = {
      githubId: String(ghUser.id),
      githubUsername: ghUser.login,
      name: ghUser.name ?? ghUser.login,
      image: ghUser.avatarUrl,
      githubTokenEncrypted: encryptToken(accessToken),
    };

    if (user) {
      user = await User.findByIdAndUpdate(user._id, userData, { new: true });
    } else {
      user = await User.create({
        email: ghUser.email.toLowerCase(),
        ...userData,
      });
    }

    if (!user) {
      throw new Error("Failed to create user session");
    }

    const token = await createSessionToken(user._id.toString());
    const response = NextResponse.redirect(`${appUrl}/integrations`);
    return attachSessionCookie(response, token);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "auth_failed";
    return NextResponse.redirect(
      `${appUrl}/login?error=${encodeURIComponent(msg)}`
    );
  }
}
