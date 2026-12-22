import { getProfile, passwordHashFor, saveProfile } from "@/db/profile";
import { EmailTakenError } from "@/db/users";
import { notFound, parseBody, unauthorized } from "@/lib/api";
import { verifyPassword } from "@/lib/auth/password";
import { FailureLimiter } from "@/lib/auth/rateLimit";
import { currentAccount } from "@/lib/auth/session";
import { profileSave } from "@/lib/profile";

// 10 wrong passwords per account in 15 minutes.
const wrongPasswords = new FailureLimiter(10, 15 * 60 * 1000);
const refuse = (error: string, status: number) => Response.json({ error }, { status });

/** Saves the whole profile form: the owner and one farm. */
export async function PUT(request: Request) {
  const account = await currentAccount();
  if (!account) return unauthorized();
  const body = await parseBody(request, profileSave);
  if ("error" in body) return body.error;
  const { currentPassword, ...profile } = body.data;

  // The email is the sign-in name, so an unattended browser alone can't change it.
  if (profile.email !== account.email) {
    if (!currentPassword) return refuse("Enter your current password to change your email.", 400);
    if (wrongPasswords.blocked(account.userId)) return refuse("Too many tries. Wait 15 minutes and try again.", 429);
    const hash = await passwordHashFor(account.userId);
    if (!hash || !(await verifyPassword(currentPassword, hash))) {
      wrongPasswords.fail(account.userId);
      return refuse("That password isn't right, so nothing was saved.", 403);
    }
    wrongPasswords.reset(account.userId);
  }

  try {
    if (!(await saveProfile(account.userId, profile))) return notFound();
  } catch (e) {
    if (e instanceof EmailTakenError) return refuse("Another account already uses that email.", 409);
    throw e;
  }
  return Response.json({ profile: await getProfile(account.userId, profile.farmId) });
}
