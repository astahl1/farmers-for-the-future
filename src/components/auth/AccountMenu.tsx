import { Suspense } from "react";
import { signOut } from "@/app/actions/auth";
import { requireAccount } from "@/lib/auth/session";

/**
 * The signed-in farm's name and a sign-out button. It checks the session on
 * every request and sends anyone signed out to the sign-in page.
 */
export default function AccountMenu({ next }: { next: string }) {
  return (
    <Suspense fallback={<span className="text-sm text-stone-400">…</span>}>
      <Account next={next} />
    </Suspense>
  );
}

async function Account({ next }: { next: string }) {
  const account = await requireAccount(next);
  return (
    <form action={signOut} className="flex items-center gap-3 text-sm">
      <span className="hidden max-w-40 truncate text-stone-300 sm:inline" title={account.email}>
        {account.farmName}
      </span>
      <button type="submit" className="min-h-9 rounded-md border border-stone-500 px-3 text-stone-100 hover:bg-white/10">
        Sign out
      </button>
    </form>
  );
}
