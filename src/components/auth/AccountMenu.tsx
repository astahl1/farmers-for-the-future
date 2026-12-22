import { Suspense } from "react";
import { signOut } from "@/app/actions/auth";
import { requireAccount } from "@/lib/auth/session";

/**
 * The signed-in farm's name and a sign-out button. It checks the session on
 * every request and sends anyone signed out to the sign-in page.
 */
export default function AccountMenu({ next }: { next: string }) {
  return (
    <Suspense fallback={<span className="text-sm text-sage">…</span>}>
      <Account next={next} />
    </Suspense>
  );
}

async function Account({ next }: { next: string }) {
  const account = await requireAccount(next);
  return (
    <form action={signOut} className="flex items-center gap-3 text-sm">
      <span className="hidden max-w-40 truncate text-sage sm:inline lg:hidden xl:inline" title={account.email}>
        {account.farmName}
      </span>
      <button type="submit" className="min-h-11 whitespace-nowrap rounded-lg border border-white/30 px-3 font-semibold text-white hover:bg-white/10">
        Sign out
      </button>
    </form>
  );
}
