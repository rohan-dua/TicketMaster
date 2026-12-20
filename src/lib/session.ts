import type { AstroCookies } from "astro";

export function getSessionId(cookies: AstroCookies): string | undefined {
  return cookies.get("tm_session")?.value;
}

export function setSessionId(cookies: AstroCookies, sessionId: string): void {
  cookies.set("tm_session", sessionId, {
    httpOnly: true,
    sameSite: "lax",
    secure: import.meta.env.PROD,
    path: "/",
    maxAge: 60 * 60 * 24,
  });
}
