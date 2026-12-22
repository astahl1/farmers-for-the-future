import Link from "next/link";
import type { ReactNode } from "react";
import { BRAND } from "@/lib/brand";
import FieldsScene from "../FieldsScene";
import Logo from "../Logo";

export default function AuthShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid flex-1 grid-rows-[auto_1fr] lg:grid-cols-2 lg:grid-rows-1">
      <div className="relative overflow-hidden bg-forest px-4 py-3 sm:px-6 lg:p-10">
        <FieldsScene className="absolute inset-x-0 bottom-0 hidden h-1/2 w-full lg:block" />
        <Link href="/" className="relative inline-block">
          <Logo />
        </Link>
        <p className="relative mt-14 hidden max-w-md text-4xl leading-tight font-bold text-balance text-white lg:block">{BRAND.tagline}</p>
      </div>
      <main className="mx-auto w-full max-w-sm px-5 py-10 lg:self-center">
        <h1 className="mb-6 text-3xl font-bold text-forest">{title}</h1>
        {children}
      </main>
    </div>
  );
}
