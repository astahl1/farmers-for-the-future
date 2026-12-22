import Link from "next/link";
import HarvestPhoto from "@/components/HarvestPhoto";
import Logo from "@/components/Logo";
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
      <div className="relative overflow-hidden bg-forest">
        {/* Phones show the photo below the text; wide screens put it behind, darkened on the text's side. */}
        <div className="absolute inset-x-0 bottom-0 h-88 lg:h-full">
          <HarvestPhoto sizes="(width < 64rem) 160vw, 100vw" className="object-[78%_100%] lg:object-[50%_60%]" />
          <div className="absolute inset-0 bg-linear-to-b from-forest to-transparent to-45% lg:bg-linear-to-r lg:from-forest lg:via-forest/85 lg:via-45% lg:to-transparent lg:to-75%" />
        </div>
        <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Logo />
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center rounded-lg border border-white/50 bg-forest/70 px-4 font-semibold text-white hover:bg-forest"
          >
            Sign in
          </Link>
        </header>
        <div className="relative mx-auto w-full max-w-6xl px-4 pt-8 pb-80 sm:px-6 lg:pt-12 lg:pb-20">
          <div className="max-w-xl">
            <h1 className="text-4xl leading-[1.08] font-bold text-balance text-white sm:text-5xl">{BRAND.tagline}</h1>
            <p className="mt-6 text-lg text-white">{BRAND.description}</p>
            <Link href="/signup" className={`${button} mt-6 bg-wheat text-stone-900 hover:bg-amber-300`}>
              Create your farm account
            </Link>
            <div className="mt-8 space-y-4 text-white/90">
              {BRAND.more.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </div>
        </div>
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
          <p className="w-full text-sm text-sage">Harvest picture made with AI.</p>
        </div>
      </footer>
    </>
  );
}
