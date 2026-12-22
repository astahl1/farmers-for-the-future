import Link from "next/link";
import type { ReactNode } from "react";
import { BRAND } from "@/lib/brand";
import FarmPhoto from "../FarmPhoto";
import LegalLinks from "../legal/LegalLinks";
import Logo from "../Logo";

export default function AuthShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid flex-1 grid-rows-[auto_1fr] lg:grid-cols-2 lg:grid-rows-1">
      <div className="relative overflow-hidden bg-forest px-4 py-3 sm:px-6 lg:p-10">
        <div className="absolute inset-0 hidden lg:block">
          <FarmPhoto sizes="(width < 64rem) 1px, 90vw" className="object-[50%_50%]" />
          <div className="absolute inset-0 bg-linear-to-b from-forest via-forest/75 via-30% to-transparent to-60%" />
        </div>
        <Link href="/" className="relative inline-block">
          <Logo className="w-72 lg:w-96" />
        </Link>
        <p className="relative mt-14 hidden max-w-md text-4xl leading-tight font-bold text-balance text-white lg:block">{BRAND.tagline}</p>
      </div>
      <main className="mx-auto w-full max-w-sm px-5 py-10 lg:self-center">
        <h1 className="mb-6 text-3xl font-bold text-forest">{title}</h1>
        {children}
        <LegalLinks className="mt-6 justify-center text-sm text-stone-600" />
      </main>
    </div>
  );
}
