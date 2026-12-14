import "server-only";
import { cookies } from "next/headers";
import { getAuthConfig, SESSION_COOKIE, type AuthScope } from "./config";
import { verifySessionToken } from "./session";

export async function getAuthState(): Promise<{ enabled: boolean; authenticated: boolean; scope: AuthScope }> {
  const cfg = getAuthConfig();
  if (!cfg.enabled) return { enabled: false, authenticated: true, scope: cfg.scope };
  if (cfg.error) return { enabled: true, authenticated: false, scope: cfg.scope };
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return { enabled: true, authenticated: await verifySessionToken(token, cfg.secret), scope: cfg.scope };
}