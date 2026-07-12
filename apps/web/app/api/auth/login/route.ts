import { verifyPassword } from "@myapp/auth";
import { loginSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import {
  attachSessionCookie,
  createSessionToken,
  toAuthUser,
} from "@/lib/auth";
import { findUserByEmailWithPassword } from "@/lib/users";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 400 }
      );
    }

    const user = await findUserByEmailWithPassword(parsed.data.email);
    if (!user?.passwordHash) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const token = await createSessionToken(user._id.toString());
    const response = NextResponse.json({
      user: toAuthUser(user),
      token,
    });
    return attachSessionCookie(response, token);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Login failed" },
      { status: 500 }
    );
  }
}
