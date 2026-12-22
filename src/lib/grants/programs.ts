/** Grant programs: what is open, what closes when, and what suits this farm. The list itself is in catalog.ts. */

export const TOPICS = [
  { value: "conservation", label: "Soil and conservation" },
  { value: "energy", label: "Energy" },
  { value: "farm-payment", label: "Crop safety net" },
  { value: "organic", label: "Organic" },
  { value: "new-farmer", label: "New farmers" },
  { value: "small-farm", label: "Small farms" },
  { value: "research", label: "On-farm research" },
  { value: "value-added", label: "Value-added products" },
] as const;
export type Topic = (typeof TOPICS)[number]["value"];
export const topicLabel = (t: Topic) => TOPICS.find((x) => x.value === t)!.label;

export interface GrantProgram {
  id: string;
  name: string;
  agency: string;
  topic: Topic;
  amount: string;
  summary: string;
  who: string;
  how: string;
  /** Dates are YYYY-MM-DD and inclusive. "rolling" takes applications all year. */
  window: { opens?: string; closes: string } | "rolling" | "closed";
  /** Anything to know about the dates. */
  windowNote?: string;
  /** Something the official page leaves unclear, for the farmer to confirm. */
  confirm?: string;
  /** Farms larger than this can't apply. */
  maxAcres?: number;
  /** Crops the program covers, as named in src/lib/records.ts. Leave out when any crop will do. */
  crops?: string[];
  /** Follows the "covers your crops" note. */
  cropNote?: string;
  /** The official page. */
  url: string;
  checkedOn: string;
}

export interface FarmFacts {
  acres: number;
  /** Every crop in the farm's records and plans. */
  crops: string[];
}

export interface GrantsData {
  /** Today in New York, YYYY-MM-DD. */
  today: string;
  farm: FarmFacts;
  programs: GrantProgram[];
}

export type GrantStatus = "open" | "rolling" | "upcoming" | "closed";

export function grantStatus({ window: w }: Pick<GrantProgram, "window">, today: string): GrantStatus {
  if (w === "rolling" || w === "closed") return w;
  if (today > w.closes) return "closed";
  return w.opens && today < w.opens ? "upcoming" : "open";
}

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** "Jan 31, 2027" */
export const grantDate = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });

/** Deadlines this close are highlighted. */
const SOON_DAYS = 45;

/** "Closes Jan 31, 2027 (40 days left)" */
export function deadlineLabel(closes: string, today: string): { text: string; soon: boolean } {
  const days = daysBetween(today, closes);
  if (days < 0) return { text: `Closed ${grantDate(closes)}`, soon: false };
  const left = days === 0 ? "today" : days === 1 ? "tomorrow" : `${days} days left`;
  return { text: `Closes ${grantDate(closes)} (${left})`, soon: days <= SOON_DAYS };
}

export function windowLabel(p: Pick<GrantProgram, "window">, today: string): { text: string; soon: boolean } {
  const w = p.window;
  if (w === "rolling") return { text: "Apply any time", soon: false };
  if (w === "closed") return { text: "Not taking applications", soon: false };
  if (grantStatus(p, today) === "upcoming") return { text: `Opens ${grantDate(w.opens!)}`, soon: false };
  return deadlineLabel(w.closes, today);
}

const RANK: Record<GrantStatus, number> = { open: 0, rolling: 1, upcoming: 2, closed: 3 };
const closes = (p: GrantProgram) => (typeof p.window === "string" ? "9999" : p.window.closes);

/** The nearest deadline first, then programs open all year, then what opens later, then closed ones. */
export const sortPrograms = (programs: GrantProgram[], today: string): GrantProgram[] =>
  [...programs].sort(
    (a, b) =>
      RANK[grantStatus(a, today)] - RANK[grantStatus(b, today)] || closes(a).localeCompare(closes(b)) || a.name.localeCompare(b.name),
  );

export const canApplyNow = (p: GrantProgram, today: string) => ["open", "rolling"].includes(grantStatus(p, today));

export interface FitNote {
  ok: boolean;
  text: string;
}

const listOf = (xs: string[]) => new Intl.ListFormat("en-US").format(xs);

/**
 * What the farm's own records say about a program. Only facts the app holds:
 * silence means nothing was checked, not that the farm qualifies.
 */
export function fitNotes(p: GrantProgram, farm: FarmFacts): FitNote[] {
  const notes: FitNote[] = [];
  if (p.maxAcres && farm.acres > 0) {
    const acres = `Your mapped fields total ${Math.round(farm.acres).toLocaleString("en-US")} acres`;
    notes.push(
      farm.acres > p.maxAcres
        ? { ok: false, text: `${acres}, over the ${p.maxAcres}-acre limit.` }
        : { ok: true, text: `${acres}, within the ${p.maxAcres}-acre limit if that is your whole farm.` },
    );
  }
  const grown = p.crops?.filter((c) => farm.crops.includes(c)) ?? [];
  if (grown.length) {
    const crops = listOf(grown.map((c) => c.toLowerCase()));
    notes.push({ ok: true, text: `Covers your ${crops}.${p.cropNote ? ` ${p.cropNote}` : ""}` });
  }
  return notes;
}

export const ruledOut = (p: GrantProgram, farm: FarmFacts) => fitNotes(p, farm).some((n) => !n.ok);

/** Details older than this may have changed. */
const STALE_DAYS = 60;
export const isStale = (checkedOn: string, today: string) => daysBetween(checkedOn, today) > STALE_DAYS;

/** Every word typed must appear somewhere in the program. */
export function matchesSearch(text: string, query: string): boolean {
  const haystack = text.toLowerCase();
  return query.toLowerCase().split(/\s+/).every((word) => haystack.includes(word));
}

export const programText = (p: GrantProgram) => [p.name, p.agency, topicLabel(p.topic), p.summary, p.who, p.amount].join(" ");

/** Today where the farms are (the pilot is New York only), YYYY-MM-DD. */
export const newYorkToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
