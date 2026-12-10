import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import AccountMenu from "@/components/auth/AccountMenu";
import FieldRecords from "@/components/records/FieldRecords";
import { getField } from "@/db/records";
import { isUuid } from "@/lib/api";
import { requireAccount } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Field records · Farmers for the Future" };

export default function FieldPage(props: PageProps<"/fields/[id]">) {
  return (
    <div className="flex min-h-dvh flex-col bg-stone-100">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-[#1c2b22] px-5 py-3 text-stone-50">
        <Link href="/" className="font-semibold">
          Farmers for the Future
        </Link>
        <nav className="flex items-center gap-4 whitespace-nowrap text-sm text-stone-300">
          <Link href="/farm" className="hover:text-white">
            Farm profit
          </Link>
          <Link href="/map" className="hover:text-white">
            Field map
          </Link>
          <Link href="/planting" className="hover:text-white">
            Planting
          </Link>
          <AccountMenu next="/farm" />
        </nav>
      </header>
      {/* The field's records are read fresh on every request, so they stream in. */}
      <Suspense fallback={<p className="mx-auto w-full max-w-6xl px-6 py-6 text-stone-600">Loading field…</p>}>
        <FieldContent params={props.params} />
      </Suspense>
    </div>
  );
}

async function FieldContent({ params }: { params: PageProps<"/fields/[id]">["params"] }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const account = await requireAccount(`/fields/${id}`);
  const field = await getField(account.farmId, id);
  if (!field) notFound();
  return <FieldRecords initialField={field} />;
}
