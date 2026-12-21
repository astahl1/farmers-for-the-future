import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex max-w-2xl flex-1 flex-col justify-center gap-6 px-6 py-16">
      <h1 className="text-4xl font-bold text-[#1c2b22]">Farmers for the Future</h1>
      <p className="text-lg text-stone-700">
        Know your profit per field, and plant at the right time. Map your fields, log your crops and inputs, and see
        what each acre earns.
      </p>
      <Link
        href="/dashboard"
        className="inline-flex min-h-11 w-fit items-center rounded-lg bg-green-800 px-5 font-semibold text-white"
      >
        Open your dashboard
      </Link>
      <div className="flex flex-wrap items-center gap-4">
        <Link href="/map" className="font-semibold text-green-900 underline">
          Map your fields
        </Link>
        <Link href="/farm" className="font-semibold text-green-900 underline">
          See farm profit
        </Link>
        <Link href="/planting" className="font-semibold text-green-900 underline">
          When to plant
        </Link>
        <span className="text-stone-500">·</span>
        <Link href="/signup" className="font-semibold text-green-900 underline">
          Create an account
        </Link>
        <Link href="/login" className="font-semibold text-green-900 underline">
          Sign in
        </Link>
      </div>
    </main>
  );
}
