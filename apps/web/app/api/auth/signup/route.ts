import { hashPassword, verifyPassword } from "@myapp/auth";
import { signupSchema, loginSchema } from "@myapp/shared";
import { NextResponse } from "next/server";
import {
  attachSessionCookie,
  createSessionToken,
  toAuthUser,
} from "@/lib/auth";
import { createEmailUser, findUserByEmailWithPassword } from "@/lib/users";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { email, password, name } = parsed.data;
    const passwordHash = await hashPassword(password);
    const user = await createEmailUser({ email, passwordHash, name });
    const token = await createSessionToken(user._id.toString());

    const response = NextResponse.json({
      user: toAuthUser(user),
      token,
    });
    return attachSessionCookie(response, token);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Signup failed";
    const status = msg.includes("already exists") ? 409 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
