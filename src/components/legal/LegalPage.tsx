import Link from "next/link";
import type { ReactNode } from "react";
import { LEGAL } from "@/lib/legal";
import Logo from "../Logo";
import LegalLinks from "./LegalLinks";

/** The frame around the Privacy and Terms pages, which anyone can read without signing in. */
export default function LegalPage({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <>
      <header className="bg-forest py-4">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <Link href="/" className="inline-block">
            <Logo className="w-60 sm:w-72" />
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-4xl font-bold text-forest">{title}</h1>
        <p className="mt-2 text-stone-600">Last updated {LEGAL.updated}</p>
        <div className="mt-6 text-lg text-stone-800">{intro}</div>
        {children}
      </main>
      <footer className="bg-forest py-4 text-sage">
        <LegalLinks className="mx-auto max-w-3xl px-4 font-semibold sm:px-6" />
      </footer>
    </>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-9">
      <h2 className="text-2xl font-bold text-forest">{title}</h2>
      <div className="mt-3 space-y-3 leading-relaxed text-stone-800 [&_a]:font-semibold [&_a]:text-green-900 [&_a]:underline [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6">
        {children}
      </div>
    </section>
  );
}

const Blank = ({ children }: { children: ReactNode }) => (
  <mark className="rounded bg-amber-300 px-1 text-stone-900">[{children}]</mark>
);

export const BusinessName = () => LEGAL.businessName ?? <Blank>legal business name</Blank>;

export const ContactEmail = () =>
  LEGAL.contactEmail ? <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a> : <Blank>contact email</Blank>;
