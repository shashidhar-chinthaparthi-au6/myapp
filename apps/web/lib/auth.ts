import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { connectDB, User, type UserDocument } from "@myapp/db";
import type { AuthUser } from "@myapp/shared";

const COOKIE_NAME = "myapp_session";
const EXPIRY = "7d";

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 60 * 24 * 7,
};

function getSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET must be at least 32 characters");
  }
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(userId: string): Promise<string> {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime(EXPIRY)
    .sign(getSecret());
}

export async function verifySessionToken(
  token: string
): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

export function toAuthUser(doc: UserDocument): AuthUser {
  return {
    id: doc._id.toString(),
    email: doc.email,
    name: doc.name ?? undefined,
    image: doc.image ?? undefined,
    githubUsername: doc.githubUsername ?? undefined,
  };
}

export async function getUserById(id: string): Promise<UserDocument | null> {
  await connectDB();
  return User.findById(id);
}

export async function getAuthUser(
  request?: Request
): Promise<UserDocument | null> {
  await connectDB();

  let token: string | undefined;

  if (request) {
    const authHeader = request.headers.get("Authorization");
    if (authHeader?.startsWith("Bearer ")) {
      token = authHeader.slice(7);
    }
  }

  if (!token) {
    const cookieStore = await cookies();
    token = cookieStore.get(COOKIE_NAME)?.value;
  }

  if (!token) return null;

  const userId = await verifySessionToken(token);
  if (!userId) return null;

  return User.findById(userId);
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, cookieOptions);
}

export function attachSessionCookie(
  response: NextResponse,
  token: string
): NextResponse {
  response.cookies.set(COOKIE_NAME, token, cookieOptions);
  return response;
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export function requireAuth(user: UserDocument | null): UserDocument {
  if (!user) throw new AuthError("Unauthorized");
  return user;
}

export class AuthError extends Error {
  status = 401;
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}
