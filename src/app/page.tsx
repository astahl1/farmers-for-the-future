import Link from "next/link";
import FieldsScene from "@/components/FieldsScene";
import Logo, { Tagline } from "@/components/Logo";
import { BRAND } from "@/lib/brand";

const FEATURES = [
  { title: "Map every field", text: "Look up land by tax map ID or trace it on aerial photos. Acres and wet spots are worked out for you." },
  { title: "See what each acre earns", text: "Log seed, fertilizer, spray and hours. Get profit per acre and break-even for each field." },
  { title: "Plant at the right time", text: "Soil temperature and the forecast for each field, checked against the crop you plan to plant." },
  { title: "Keep the work moving", text: "List the jobs, set what comes first, and assign them to the people on your farm." },
];

const button = "inline-flex min-h-12 items-center rounded-lg px-6 font-semibold";

export default function Home() {
  return (
    <>
      <div className="bg-forest">
        <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Logo />
          <Link href="/login" className="inline-flex min-h-11 items-center rounded-lg border border-white/30 px-4 font-semibold text-white hover:bg-white/10">
            Sign in
          </Link>
        </header>
        <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6 lg:pt-12">
          <h1 className="text-4xl leading-[1.08] font-bold text-white sm:text-6xl">
            <Tagline />
          </h1>
          <p className="mt-4 max-w-xl text-lg text-sage">{BRAND.description}</p>
          <Link href="/signup" className={`${button} mt-6 bg-wheat text-stone-900 hover:bg-amber-300`}>
            Create your farm account
          </Link>
        </div>
        <FieldsScene className="mt-4 h-72 w-full sm:-mt-[4vw] sm:aspect-[3/1] sm:h-auto" />
      </div>

      <main className="bg-stone-50">
        <ul className="mx-auto grid w-full max-w-6xl gap-x-12 gap-y-10 px-4 py-14 sm:grid-cols-2 sm:px-6 lg:py-20">
          {FEATURES.map((f) => (
            <li key={f.title}>
              <h2 className="text-2xl font-bold text-forest">{f.title}</h2>
              <p className="mt-2 max-w-md text-stone-700">{f.text}</p>
            </li>
          ))}
        </ul>
      </main>

      <footer className="mt-auto bg-forest">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-5 px-4 py-8 sm:px-6">
          <Logo />
          <div className="flex flex-wrap items-center gap-6 font-semibold text-sage">
            <Link href="/signup" className="hover:text-white hover:underline">
              Create an account
            </Link>
            <Link href="/login" className="hover:text-white hover:underline">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </>
  );
}
