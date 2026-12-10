import Link from "next/link";
import type { ReactNode } from "react";

export default function AuthShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-stone-100">
      <header className="bg-[#1c2b22] px-5 py-3 text-stone-50">
        <Link href="/" className="font-semibold">
          Farmers for the Future
        </Link>
      </header>
      <main className="mx-auto w-full max-w-sm flex-1 px-5 py-10">
        <h1 className="mb-6 text-2xl font-bold text-[#1c2b22]">{title}</h1>
        {children}
      </main>
    </div>
  );
}
