import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lt } from "drizzle-orm";
import { db } from "./index";
import { farms, sessions, users } from "./schema";

export const SESSION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export class EmailTakenError extends Error {
  constructor() {
    super("An account with that email already exists. Sign in instead.");
  }
}

const tokenId = (token: string) => createHash("sha256").update(token).digest("hex");

export async function findUserByEmail(email: string) {
  const [row] = await db.select().from(users).where(eq(users.email, email));
  return row ?? null;
}

/** Create the account and its farm together. */
export async function createUserWithFarm(input: { email: string; name: string; passwordHash: string; farmName: string }) {
  try {
    return await db.transaction(async (tx) => {
      const [user] = await tx
        .insert(users)
        .values({ email: input.email, name: input.name, passwordHash: input.passwordHash })
        .returning({ id: users.id });
      await tx.insert(farms).values({ name: input.farmName, ownerId: user.id, state: "NY" });
      return user;
    });
  } catch (e) {
    const code = (e as { code?: string; cause?: { code?: string } }).code ?? (e as { cause?: { code?: string } }).cause?.code;
    if (code === "23505") throw new EmailTakenError();
    throw e;
  }
}

/** Store a new session and return the random token for the cookie. */
export async function createSession(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * DAY_MS);
  await db.insert(sessions).values({ id: tokenId(token), userId, expiresAt });
  // Opportunistic cleanup of this user's expired sessions.
  await db.delete(sessions).where(and(eq(sessions.userId, userId), lt(sessions.expiresAt, new Date())));
  return { token, expiresAt };
}

export interface Account {
  userId: string;
  name: string;
  email: string;
  farmId: string;
  farmName: string;
}

/** The account and farm behind a session token, or null if it is unknown or expired. */
export async function accountForToken(token: string): Promise<Account | null> {
  const [row] = await db
    .select({ userId: users.id, name: users.name, email: users.email, farmId: farms.id, farmName: farms.name })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .innerJoin(farms, eq(farms.ownerId, users.id))
    .where(and(eq(sessions.id, tokenId(token)), gt(sessions.expiresAt, new Date())));
  return row ?? null;
}

export async function deleteSession(token: string) {
  await db.delete(sessions).where(eq(sessions.id, tokenId(token)));
}
