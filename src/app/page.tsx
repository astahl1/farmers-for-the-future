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

const button = "inline-flex min-h-11 flex-1 items-center justify-center rounded-lg px-4 font-semibold whitespace-nowrap";

export default function Home() {
  return (
    <>
      <div className="relative overflow-hidden bg-forest">
        {/* The photo fills the lower part and fades into the green behind the text. */}
        <div className="absolute inset-x-0 bottom-0 h-88 sm:h-[34rem] lg:h-[44rem]">
          <HarvestPhoto sizes="(width < 40rem) 160vw, 100vw" className="object-[78%_100%] sm:object-[50%_30%]" />
          <div className="absolute inset-0 bg-linear-to-b from-forest to-transparent to-45% sm:via-forest/75 sm:via-35% sm:to-62%" />
        </div>
        <header className="relative mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Logo />
          <div className="flex w-full gap-3 sm:w-auto">
            <Link href="/signup" className={`${button} bg-wheat text-stone-900 hover:bg-amber-300`}>
              Create your farm account
            </Link>
            <Link href="/login" className={`${button} border border-white/50 text-white hover:bg-white/10`}>
              Sign in
            </Link>
          </div>
        </header>
        <div className="relative mx-auto w-full max-w-5xl px-4 pt-8 pb-80 text-center sm:px-6 sm:pb-96 lg:pt-12 lg:pb-[26rem]">
          <h1 className="text-4xl leading-[1.08] font-bold text-balance text-white sm:text-5xl lg:text-6xl">{BRAND.tagline}</h1>
          <ul className="mx-auto mt-8 max-w-4xl list-disc space-y-4 pl-6 text-left text-xl text-white marker:text-wheat sm:text-2xl">
            {BRAND.benefits.map((b) => (
              <li key={b.text} className="pl-1 text-pretty">
                {b.text}
                {b.emphasis && <strong className="text-[1.25em] leading-none font-bold text-wheat"> {b.emphasis}</strong>}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <main className="bg-stone-50">
        <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
          <p className="mx-auto max-w-4xl text-center text-xl text-balance text-forest sm:text-2xl">{BRAND.description}</p>
          <ul className="mt-12 grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:mt-16">
            {FEATURES.map((f) => (
              <li key={f.title}>
                <h2 className="text-2xl font-bold text-forest">{f.title}</h2>
                <p className="mt-2 max-w-md text-stone-700">{f.text}</p>
              </li>
            ))}
          </ul>
        </div>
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
