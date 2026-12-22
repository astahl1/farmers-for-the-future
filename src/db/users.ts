import { createHash, randomBytes } from "node:crypto";
import { and, desc, eq, gt, lt, sql } from "drizzle-orm";
import type { FarmType } from "@/lib/farmTypes";
import { db } from "./index";
import { farms, sessions, users } from "./schema";

export const SESSION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export class EmailTakenError extends Error {
  constructor() {
    super("An account with that email already exists. Sign in instead.");
  }
}

/** Whether Postgres refused a write because the value is already taken. */
export function isUniqueViolation(e: unknown): boolean {
  const err = e as { code?: string; cause?: { code?: string } };
  return (err.code ?? err.cause?.code) === "23505";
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
    if (isUniqueViolation(e)) throw new EmailTakenError();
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
  farmType: FarmType;
}

/**
 * The account and the farm it is looking at, or null if the token is unknown or
 * expired. Only farms the account owns are considered, whatever the session says.
 */
export async function accountForToken(token: string): Promise<Account | null> {
  const [row] = await db
    .select({ userId: users.id, name: users.name, email: users.email, farmId: farms.id, farmName: farms.name, farmType: farms.type })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .innerJoin(farms, eq(farms.ownerId, users.id))
    .where(and(eq(sessions.id, tokenId(token)), gt(sessions.expiresAt, new Date())))
    .orderBy(desc(sql`coalesce(${farms.id} = ${sessions.farmId}, false)`), farms.createdAt, farms.id)
    .limit(1);
  return row ?? null;
}

/** Point a session at another farm. The caller checks that the account owns it. */
export async function setSessionFarm(token: string, farmId: string) {
  await db.update(sessions).set({ farmId }).where(eq(sessions.id, tokenId(token)));
}

export async function deleteSession(token: string) {
  await db.delete(sessions).where(eq(sessions.id, tokenId(token)));
}
