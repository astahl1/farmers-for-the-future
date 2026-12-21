import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import AppHeader from "@/components/AppHeader";
import FieldRecords from "@/components/records/FieldRecords";
import { getField } from "@/db/records";
import { isUuid } from "@/lib/api";
import { requireAccount } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Field records · Farmers for the Future" };

export default function FieldPage(props: PageProps<"/fields/[id]">) {
  return (
    <div className="flex min-h-dvh flex-col bg-stone-100">
      <AppHeader next="/farm" />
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
