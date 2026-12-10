import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { accountForToken, createSession, deleteSession, type Account } from "@/db/users";

/** Also read by src/proxy.ts, which only checks that the cookie is present. */
export const SESSION_COOKIE = "fff_session";

export async function startSession(userId: string) {
  const { token, expiresAt } = await createSession(userId);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(token);
  jar.delete(SESSION_COOKIE);
}

/** The signed-in account, or null. */
export async function currentAccount(): Promise<Account | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? accountForToken(token) : null;
}

/** For pages: the signed-in account, or a redirect to the sign-in page. */
export async function requireAccount(next?: string): Promise<Account> {
  const account = await currentAccount();
  if (!account) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  return account;
}

/** For API routes: the signed-in farm's id, or null (answer with `unauthorized()`). */
export async function sessionFarmId(): Promise<string | null> {
  return (await currentAccount())?.farmId ?? null;
}
