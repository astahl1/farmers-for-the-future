import { and, eq } from "drizzle-orm";
import type { FarmType } from "@/lib/farmTypes";
import type { FarmSummary, Profile } from "@/lib/profile";
import { db } from "./index";
import { farms, userPhotos, users } from "./schema";
import { EmailTakenError, isUniqueViolation } from "./users";

const farmColumns = {
  farmId: farms.id,
  farmName: farms.name,
  farmType: farms.type,
  legalName: farms.legalName,
  phone: farms.phone,
  street: farms.street,
  street2: farms.street2,
  city: farms.city,
  county: farms.county,
  state: farms.state,
  zip: farms.zip,
};

export async function getProfile(userId: string, farmId: string): Promise<Profile | null> {
  const [row] = await db
    .select({ ownerName: users.name, email: users.email, ...farmColumns })
    .from(users)
    .innerJoin(farms, eq(farms.ownerId, users.id))
    .where(and(eq(users.id, userId), eq(farms.id, farmId)));
  return row ?? null;
}

/**
 * Save the owner and one farm together; false, with nothing saved, if the account
 * doesn't own the farm. Throws EmailTakenError if another account has the email.
 */
export async function saveProfile(userId: string, profile: Profile): Promise<boolean> {
  const { ownerName, email, farmId, farmName, farmType, legalName, phone, street, street2, city, county, state, zip } = profile;
  try {
    return await db.transaction(async (tx) => {
      const farm = await tx
        .update(farms)
        .set({ name: farmName, type: farmType, legalName, phone, street, street2, city, county, state, zip })
        .where(and(eq(farms.id, farmId), eq(farms.ownerId, userId)))
        .returning({ id: farms.id });
      if (!farm.length) return false;
      await tx.update(users).set({ name: ownerName, email }).where(eq(users.id, userId));
      return true;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new EmailTakenError();
    throw e;
  }
}

/** Every farm the account owns, oldest first. */
export async function listFarms(userId: string): Promise<FarmSummary[]> {
  return db
    .select({ id: farms.id, name: farms.name, type: farms.type })
    .from(farms)
    .where(eq(farms.ownerId, userId))
    .orderBy(farms.createdAt, farms.id);
}

export async function createFarm(userId: string, farm: { name: string; type: FarmType }): Promise<FarmSummary> {
  // New York, like the farm made at sign-up (createUserWithFarm).
  const [row] = await db.insert(farms).values({ ...farm, ownerId: userId, state: "NY" }).returning({ id: farms.id });
  return { id: row.id, ...farm };
}

export async function ownsFarm(userId: string, farmId: string): Promise<boolean> {
  const [row] = await db.select({ id: farms.id }).from(farms).where(and(eq(farms.id, farmId), eq(farms.ownerId, userId)));
  return !!row;
}

export async function passwordHashFor(userId: string): Promise<string | null> {
  const [row] = await db.select({ hash: users.passwordHash }).from(users).where(eq(users.id, userId));
  return row?.hash ?? null;
}

/** Changes whenever the picture does, so its address can be cached; null without a picture. */
export async function photoVersion(userId: string): Promise<string | null> {
  const [row] = await db.select({ updatedAt: userPhotos.updatedAt }).from(userPhotos).where(eq(userPhotos.userId, userId));
  return row ? String(row.updatedAt.getTime()) : null;
}

export async function getPhoto(userId: string): Promise<Buffer | null> {
  const [row] = await db.select({ image: userPhotos.image }).from(userPhotos).where(eq(userPhotos.userId, userId));
  return row?.image ?? null;
}

/** Saves or replaces the picture and returns its new version. */
export async function savePhoto(userId: string, image: Buffer): Promise<string> {
  const values = { image, updatedAt: new Date() };
  await db.insert(userPhotos).values({ userId, ...values }).onConflictDoUpdate({ target: userPhotos.userId, set: values });
  return String(values.updatedAt.getTime());
}

export async function deletePhoto(userId: string) {
  await db.delete(userPhotos).where(eq(userPhotos.userId, userId));
}
