"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createUserWithFarm, EmailTakenError, findUserByEmail } from "@/db/users";
import { dummyHash, hashPassword, verifyPassword } from "@/lib/auth/password";
import { FailureLimiter } from "@/lib/auth/rateLimit";
import { safeNext, signInInput, signUpInput } from "@/lib/auth/schemas";
import { endSession, startSession } from "@/lib/auth/session";

export interface AuthFormState {
  error?: string;
  /** Echo back what was typed (never the password) so the form keeps it. */
  values?: Record<string, string>;
}

// 10 failed sign-ins per email, or 50 per address, in 15 minutes.
const byEmail = new FailureLimiter(10, 15 * 60 * 1000);
const byIp = new FailureLimiter(50, 15 * 60 * 1000);
const TOO_MANY = "Too many tries. Wait 15 minutes and try again.";

async function clientIp() {
  return (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

export async function signUp(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const values = { name: text(form, "name"), farmName: text(form, "farmName"), email: text(form, "email") };
  const parsed = signUpInput.safeParse({ ...values, password: text(form, "password") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message, values };

  const ip = await clientIp();
  if (byIp.blocked(ip)) return { error: TOO_MANY, values };

  let userId: string;
  try {
    const user = await createUserWithFarm({
      email: parsed.data.email,
      name: parsed.data.name,
      farmName: parsed.data.farmName,
      passwordHash: await hashPassword(parsed.data.password),
    });
    userId = user.id;
  } catch (e) {
    if (e instanceof EmailTakenError) {
      byIp.fail(ip);
      return { error: e.message, values };
    }
    throw e;
  }
  await startSession(userId);
  redirect("/dashboard");
}

export async function signIn(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const values = { email: text(form, "email") };
  const parsed = signInInput.safeParse({ ...values, password: text(form, "password") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message, values };
  const { email, password } = parsed.data;

  const ip = await clientIp();
  if (byEmail.blocked(email) || byIp.blocked(ip)) return { error: TOO_MANY, values };

  const user = await findUserByEmail(email);
  // Check a dummy hash when the email is unknown so both failures take the same time.
  const ok = await verifyPassword(password, user?.passwordHash ?? (await dummyHash()));
  if (!user || !ok) {
    byEmail.fail(email);
    byIp.fail(ip);
    return { error: "That email and password don't match.", values };
  }
  byEmail.reset(email);
  await startSession(user.id);
  redirect(safeNext(form.get("next")));
}

export async function signOut() {
  await endSession();
  redirect("/login");
}
