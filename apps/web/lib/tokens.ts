import { decrypt, encrypt } from "@myapp/crypto";
import type { UserDocument } from "@myapp/db";

export function encryptToken(token: string): string {
  return encrypt(token);
}

export function decryptToken(encrypted: string): string {
  return decrypt(encrypted);
}

export function getGitHubToken(user: UserDocument): string | null {
  if (!user.githubTokenEncrypted) return null;
  try {
    return decryptToken(user.githubTokenEncrypted);
  } catch {
    return null;
  }
}

export function getVercelToken(user: UserDocument): string | null {
  if (!user.vercelTokenEncrypted) return null;
  try {
    return decryptToken(user.vercelTokenEncrypted);
  } catch {
    return null;
  }
}
