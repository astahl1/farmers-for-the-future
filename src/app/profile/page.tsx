import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import AppHeader from "@/components/AppHeader";
import LegalLinks from "@/components/legal/LegalLinks";
import FarmList from "@/components/profile/FarmList";
import ProfileForm from "@/components/profile/ProfileForm";
import { getProfile, listFarms, photoVersion } from "@/db/profile";
import { requireAccount } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Farm profile" };

export default function ProfilePage() {
  return (
    <div className="flex min-h-dvh flex-col bg-stone-100">
      <AppHeader next="/profile" />
      <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
        <h1 className="text-3xl font-bold text-forest">Farm profile</h1>
        <p className="mb-5 text-stone-600">Your details and your farm&apos;s. Only you can see them.</p>
        <Suspense fallback={<p className="text-stone-600">Loading your profile…</p>}>
          <ProfileDetails />
        </Suspense>
        <LegalLinks className="mt-6 text-stone-600" />
      </main>
    </div>
  );
}

async function ProfileDetails() {
  const { userId, farmId } = await requireAccount("/profile");
  const [profile, photo, farms] = await Promise.all([getProfile(userId, farmId), photoVersion(userId), listFarms(userId)]);
  if (!profile) notFound();
  return (
    <div className="space-y-4">
      <FarmList farms={farms} current={farmId} />
      {/* Keyed by farm, so the form starts over after switching. */}
      <ProfileForm key={farmId} profile={profile} photo={photo} />
    </div>
  );
}
