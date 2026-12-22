import { z } from "zod";

/**
 * Open USDA grants from Grants.gov's public search (no key).
 * https://grants.gov/api/common/search2
 */
const SEARCH_URL = "https://api.grants.gov/v1/api/search2";

/**
 * The USDA agencies that fund farms. The site's own "Agriculture" category is
 * mostly drug research, and NIFA's grants go to universities. The parent code
 * "USDA" matches nothing, so each agency is named.
 */
const AGENCIES = "USDA-AMS|USDA-FSA|USDA-NRCS|USDA-RBCS|USDA-RMA";

/**
 * Who may apply, in Grants.gov's codes: individuals, for-profits, small
 * businesses, others, anyone. Farmer programs often use only "others".
 */
const ELIGIBILITIES = "21|22|23|25|99";
const ROWS = 100;

/** Listings with no deadline are often left up for years, so older ones are dropped. */
const UNDATED_DAYS = 365;

export interface FederalGrant {
  id: string;
  number: string;
  title: string;
  agency: string;
  /** YYYY-MM-DD, or null when Grants.gov gives none. */
  closes: string | null;
  /** Announced but not open yet. */
  forecast: boolean;
  url: string;
}

export interface FederalGrants {
  grants: FederalGrant[];
  /** When Grants.gov was asked, ISO time. */
  fetchedAt: string;
}

export class GrantsGovError extends Error {}

const response = z.object({
  errorcode: z.number().optional(),
  data: z.object({
    oppHits: z.array(
      z.object({
        id: z.coerce.string().regex(/^\d+$/),
        number: z.string().default(""),
        title: z.string(),
        agency: z.string().nullish(),
        agencyCode: z.string().nullish(),
        openDate: z.string().nullish(),
        closeDate: z.string().nullish(),
        oppStatus: z.string(),
      }),
    ),
  }),
});

const ENTITIES: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ", ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”" };

/** Titles arrive with HTML entities in them, such as "Food &amp; Agriculture". */
export const decodeEntities = (s: string) =>
  s.replace(/&(?:#(\d{1,6})|(\w+));/g, (all, code, name) => (code ? String.fromCodePoint(Number(code)) : (ENTITIES[name] ?? all)));

/** "01/31/2027" to "2027-01-31". */
const isoFromUs = (d: string | null | undefined) => {
  const m = d?.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[1]}-${m[2]}` : null;
};

/** Grants still open on `today`, the nearest deadline first and undated ones last. */
export function federalFromGrantsGov(json: unknown, today: string): FederalGrant[] {
  const parsed = response.safeParse(json);
  if (!parsed.success || parsed.data.errorcode) throw new GrantsGovError("Grants.gov sent an answer the app couldn't read.");
  const oldest = new Date(Date.parse(today) - UNDATED_DAYS * 86_400_000).toISOString().slice(0, 10);
  return parsed.data.data.oppHits
    .filter((h) => h.closeDate || (isoFromUs(h.openDate) ?? "") >= oldest)
    .map((h) => ({
      id: h.id,
      number: h.number,
      title: decodeEntities(h.title).trim(),
      agency: decodeEntities(h.agency || h.agencyCode || "Federal agency"),
      closes: isoFromUs(h.closeDate),
      forecast: h.oppStatus === "forecasted",
      url: `https://www.grants.gov/search-results-detail/${h.id}`,
    }))
    .filter((g) => !g.closes || g.closes >= today)
    .sort((a, b) => (a.closes ?? "9999").localeCompare(b.closes ?? "9999") || a.title.localeCompare(b.title));
}

async function search(today: string): Promise<FederalGrants> {
  const res = await fetch(SEARCH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rows: ROWS, oppStatuses: "forecasted|posted", agencies: AGENCIES, eligibilities: ELIGIBILITIES }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!res?.ok) throw new GrantsGovError("Grants.gov couldn't be reached. Try again in a few minutes.");
  return { grants: federalFromGrantsGov(await res.json().catch(() => null), today), fetchedAt: new Date().toISOString() };
}

const TTL_MS = 6 * 60 * 60 * 1000;
let cached: { today: string; at: number; value: Promise<FederalGrants> } | null = null;

/** The same for every farm, so one answer is kept for six hours. */
export function federalGrants(today: string): Promise<FederalGrants> {
  if (cached && cached.today === today && Date.now() - cached.at < TTL_MS) return cached.value;
  const entry = { today, at: Date.now(), value: search(today) };
  cached = entry;
  entry.value.catch(() => {
    if (cached === entry) cached = null;
  });
  return entry.value;
}
