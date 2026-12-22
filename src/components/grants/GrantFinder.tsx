"use client";

import { useState } from "react";
import {
  canApplyNow,
  deadlineLabel,
  fitNotes,
  grantDate,
  isStale,
  matchesSearch,
  programText,
  sortPrograms,
  TOPICS,
  topicLabel,
  windowLabel,
  type FarmFacts,
  type GrantProgram,
  type GrantsData,
  type Topic,
} from "@/lib/grants/programs";
import type { FederalGrants } from "@/lib/grants/federal";
import { card, inputClass, labelClass } from "../records/format";
import { useGet } from "../useGet";
import WindowBadge from "./WindowBadge";

const link = "inline-flex min-h-11 items-center font-semibold text-green-900 underline";
/** The Grants.gov list starts at this length. */
const FEDERAL_SHOWN = 10;

export default function GrantFinder() {
  const { data, error } = useGet<GrantsData>("/api/grants");
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState<Topic | "">("");

  if (error && !data) return <p className="mx-auto max-w-6xl px-6 py-6 text-red-800">{error}</p>;
  if (!data) return <p className="mx-auto max-w-6xl px-6 py-6 text-stone-600">Loading grants…</p>;

  const { today, farm } = data;
  const found = sortPrograms(data.programs, today).filter((p) => (!topic || p.topic === topic) && matchesSearch(programText(p), query.trim()));
  const open = found.filter((p) => canApplyNow(p, today));
  const later = found.filter((p) => !canApplyNow(p, today));
  const list = (programs: GrantProgram[]) => (
    <ul className="divide-y divide-stone-200">
      {programs.map((p) => (
        <Program key={p.id} program={p} farm={farm} today={today} />
      ))}
    </ul>
  );

  return (
    <main className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6 sm:px-6">
      <div>
        <h1 className="text-3xl font-bold text-forest">Grants</h1>
        <p className="text-stone-600">Grants, cost share and farm payments for New York field-crop farms. Confirm the details on the official page before you apply.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Search
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cover crops, solar, organic…" className={inputClass} />
        </label>
        <label className={labelClass}>
          Type
          <select value={topic} onChange={(e) => setTopic(e.target.value as Topic | "")} className={inputClass}>
            <option value="">All types</option>
            {TOPICS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <section className={card} aria-labelledby="open-heading">
        <Heading id="open-heading" title="Open now" count={open.length} />
        {open.length ? list(open) : <p className="mt-1 text-sm text-stone-600">No open programs match. Try another search or type.</p>}
      </section>

      {later.length > 0 && (
        <section className={card} aria-labelledby="later-heading">
          <Heading id="later-heading" title="Not open right now" count={later.length} />
          {list(later)}
        </section>
      )}

      {/* Grants.gov listings aren't sorted into the app's types, so a type filter hides them. */}
      {!topic && <Federal query={query.trim()} today={today} />}
    </main>
  );
}

function Heading({ id, title, count }: { id: string; title: string; count?: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 id={id} className="text-lg font-semibold">
        {title}
      </h2>
      {count !== undefined && <span className="shrink-0 text-sm text-stone-600">{count}</span>}
    </div>
  );
}

function Program({ program: p, farm, today }: { program: GrantProgram; farm: FarmFacts; today: string }) {
  const notes = fitNotes(p, farm);
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <h3 className="font-semibold">{p.name}</h3>
          <p className="text-sm text-stone-600">
            {p.agency} · {topicLabel(p.topic)}
          </p>
        </div>
        <WindowBadge {...windowLabel(p, today)} muted={!canApplyNow(p, today)} />
      </div>
      <p className="mt-2 max-w-prose">{p.summary}</p>
      {notes.map((n) => (
        <p key={n.text} className={`mt-2 w-fit rounded-md px-3 py-1.5 text-sm font-semibold ${n.ok ? "bg-green-50 text-green-900" : "bg-amber-50 text-amber-900"}`}>
          {n.text}
        </p>
      ))}
      <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm md:grid-cols-3">
        <Fact term="Amount">{p.amount}</Fact>
        <Fact term="Who can apply">{p.who}</Fact>
        <Fact term="How to apply">{p.how}</Fact>
      </dl>
      {(p.windowNote || p.confirm) && <p className="mt-2 max-w-prose text-sm text-stone-700">{[p.windowNote, p.confirm].filter(Boolean).join(" ")}</p>}
      <p className="mt-1 flex flex-wrap items-center gap-x-4 text-sm">
        <a href={p.url} target="_blank" rel="noopener noreferrer" className={link}>
          Official page<span className="sr-only"> for {p.name} (opens in a new tab)</span>
        </a>
        <span className={isStale(p.checkedOn, today) ? "font-semibold text-amber-800" : "text-stone-600"}>
          Checked {grantDate(p.checkedOn)}
          {isStale(p.checkedOn, today) && ". Details may have changed."}
        </span>
      </p>
    </li>
  );
}

const Fact = ({ term, children }: { term: string; children: string }) => (
  <div>
    <dt className="font-semibold text-stone-800">{term}</dt>
    <dd className="text-stone-700">{children}</dd>
  </div>
);

function Federal({ query, today }: { query: string; today: string }) {
  const { data, error } = useGet<FederalGrants>("/api/grants/federal");
  const [all, setAll] = useState(false);
  const found = data?.grants.filter((g) => matchesSearch(`${g.title} ${g.agency} ${g.number}`, query)) ?? [];
  const shown = all ? found : found.slice(0, FEDERAL_SHOWN);

  return (
    <section className={card} aria-labelledby="federal-heading">
      <Heading id="federal-heading" title="More from Grants.gov" count={data ? found.length : undefined} />
      <p className="mt-1 max-w-prose text-sm text-stone-600">
        Federal agriculture grants that list individuals or businesses as eligible. Many are for research or large projects, so read who can apply first.
      </p>
      {!data && <p className={`mt-3 text-sm ${error ? "text-red-800" : "text-stone-600"}`}>{error ?? "Checking Grants.gov…"}</p>}
      {data && found.length === 0 && <p className="mt-3 text-sm text-stone-600">{query ? "Nothing here matches your search." : "No grants listed right now."}</p>}
      {shown.length > 0 && (
        <ul className="mt-2 divide-y divide-stone-200">
          {shown.map((g) => (
            <li key={g.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-3">
              <div className="min-w-0 flex-1 basis-60">
                <a href={g.url} target="_blank" rel="noopener noreferrer" className="break-words font-semibold text-green-900 underline">
                  {g.title}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
                <p className="break-words text-sm text-stone-600">
                  {g.agency} · {g.number}
                </p>
              </div>
              {g.forecast ? (
                <WindowBadge text="Announced, not open yet" soon={false} muted />
              ) : g.closes ? (
                <WindowBadge {...deadlineLabel(g.closes, today)} />
              ) : (
                <WindowBadge text="See listing for deadline" soon={false} />
              )}
            </li>
          ))}
        </ul>
      )}
      {found.length > shown.length && (
        <button type="button" onClick={() => setAll(true)} className={`${link} text-sm`}>
          Show all {found.length}
        </button>
      )}
    </section>
  );
}
