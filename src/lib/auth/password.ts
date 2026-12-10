import { verify } from "@node-rs/argon2";

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  if (!password || password.length > 256) return false;
  try {
    return await verify(hash, password);
  } catch {
    return false;
  }
}