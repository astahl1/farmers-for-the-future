import Link from "next/link";
import FarmPhoto from "@/components/FarmPhoto";
import LegalLinks from "@/components/legal/LegalLinks";
import { Icon, ICONS } from "@/components/icons";
import Logo from "@/components/Logo";
import { BRAND } from "@/lib/brand";

const FEATURES = [
  { icon: ICONS.property, title: "Map every field", text: "Look up land by tax map ID or trace it on aerial photos. Acres and wet spots are worked out for you." },
  { icon: ICONS.finances, title: "See what each acre earns", text: "Log seed, fertilizer, spray and hours. Get profit per acre and break-even for each field." },
  { icon: ICONS.planting, title: "Plant at the right time", text: "Soil temperature and the forecast for each field, checked against the crop you plan to plant." },
  { icon: ICONS.workforce, title: "Keep the work moving", text: "List the jobs, set what comes first, and assign them to the people on your farm." },
  { icon: ICONS.crops, title: "Plan every crop", text: "Set the crop, seed, sprays and dates for each field, and see what it should cost before you plant." },
  { icon: ICONS.grants, title: "Find grants for your farm", text: "Grants and cost share for New York field-crop farms, nearest deadline first, plus open USDA listings." },
];

const button = "inline-flex min-h-11 flex-1 items-center justify-center rounded-lg px-4 font-semibold whitespace-nowrap";

export default function Home() {
  return (
    <>
      <div className="relative overflow-hidden bg-forest">
        {/* The photo fills the lower part and fades into the green behind the text. */}
        <div className="absolute inset-x-0 bottom-0 h-[68vw] lg:h-[max(44rem,50vw)]">
          <FarmPhoto sizes="(width < 64rem) 135vw, 100vw" className="object-[57%_60%]" />
          <div className="absolute inset-0 bg-linear-to-b from-forest via-forest/65 via-16% to-transparent to-34%" />
        </div>
        <header className="relative mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Logo className="w-72 sm:w-80 lg:w-96" />
          <div className="flex w-full gap-3 sm:w-auto">
            <Link href="/signup" className={`${button} bg-wheat text-stone-900 hover:bg-amber-300`}>
              Create your farm account
            </Link>
            <Link href="/login" className={`${button} border border-white/50 text-white hover:bg-white/10`}>
              Sign in
            </Link>
          </div>
        </header>
        <div className="relative mx-auto w-full max-w-5xl px-4 pt-8 pb-[56vw] text-center sm:px-6 lg:pt-12 lg:pb-[max(36rem,42vw)]">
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
          {/* Sized to stay on one line from lg up. */}
          <p className="text-center text-2xl font-bold text-balance text-forest lg:text-[min(2vw,1.4rem)] lg:whitespace-nowrap">{BRAND.platform}</p>
          <ul className="mt-12 grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:mt-16">
            {FEATURES.map((f) => (
              <li key={f.title}>
                <h2 className="flex items-center gap-3 text-2xl font-bold text-forest">
                  <Icon d={f.icon} className="h-8 w-8" />
                  {f.title}
                </h2>
                <p className="mt-2 max-w-md text-stone-700">{f.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </main>

      <footer className="mt-auto bg-forest">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-5 px-4 py-8 sm:px-6">
          <Logo className="w-48 sm:w-55" />
          <div className="flex flex-wrap items-center gap-6 font-semibold text-sage">
            <Link href="/signup" className="hover:text-white hover:underline">
              Create an account
            </Link>
            <Link href="/login" className="hover:text-white hover:underline">
              Sign in
            </Link>
          </div>
          <div className="flex w-full flex-wrap items-center justify-between gap-x-6 text-sm text-sage">
            <p>Farm picture made with AI.</p>
            <LegalLinks className="[&_a:hover]:text-white" />
          </div>
        </div>
      </footer>
    </>
  );
}
