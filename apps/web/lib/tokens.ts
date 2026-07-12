import { decrypt, encrypt } from "@myapp/crypto";

export function encryptToken(token: string): string {
  return encrypt(token);
}

export function decryptToken(encrypted: string): string {
  return decrypt(encrypted);
}
