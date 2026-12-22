import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/app/actions/auth";
import { listFarms, photoVersion } from "@/db/profile";
import { requireAccount } from "@/lib/auth/session";
import Avatar from "../profile/Avatar";
import FarmMenu from "../profile/FarmMenu";
import FollowFarm from "../profile/FollowFarm";

/**
 * The signed-in person's picture and farm, and a sign-out button. It checks the
 * session on every request and sends anyone signed out to the sign-in page.
 */
export default function AccountMenu({ next }: { next: string }) {
  return (
    <Suspense fallback={<span className="text-sm text-sage">…</span>}>
      <Account next={next} />
    </Suspense>
  );
}

/** With one farm the picture links to the profile; with several it opens a menu to switch. */
async function Account({ next }: { next: string }) {
  const account = await requireAccount(next);
  const [photo, farms] = await Promise.all([photoVersion(account.userId), listFarms(account.userId)]);
  const several = farms.length > 1;
  const avatar = <Avatar name={account.name} photo={photo} className="h-9 w-9 text-sm" />;
  return (
    <div className="flex min-w-0 items-center gap-2 text-sm">
      <FollowFarm />
      {several ? (
        <FarmMenu farms={farms} current={account.farmId} avatar={avatar} />
      ) : (
        <Link
          href="/profile"
          aria-label={`Farm profile for ${account.farmName}`}
          title="Farm profile"
          className="flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-lg px-1 text-sage hover:bg-white/10 hover:text-white"
        >
          {avatar}
          <span className="hidden max-w-40 truncate sm:inline lg:hidden xl:inline">{account.farmName}</span>
        </Link>
      )}
      <form action={signOut} className={`shrink-0 ${several ? "max-sm:hidden" : ""}`}>
        <button type="submit" className="min-h-11 whitespace-nowrap rounded-lg border border-white/30 px-3 font-semibold text-white hover:bg-white/10">
          Sign out
        </button>
      </form>
    </div>
  );
}
