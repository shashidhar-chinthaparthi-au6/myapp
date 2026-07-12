import { connectDB, User } from "@myapp/db";
import { exchangeGitHubCode, getGitHubUser } from "@myapp/git";
import { NextResponse } from "next/server";
import {
  createSessionToken,
  setSessionCookie,
} from "@/lib/auth";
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
    await setSessionCookie(token);

    return NextResponse.redirect(`${appUrl}/integrations`);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "auth_failed";
    return NextResponse.redirect(
      `${appUrl}/login?error=${encodeURIComponent(msg)}`
    );
  }
}
