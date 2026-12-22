import { isMissingTable } from "@/db/dashboard";
import { getCommodities, saveCommodities } from "@/db/prices";
import { parseBody, unauthorized } from "@/lib/api";
import { currentAccount } from "@/lib/auth/session";
import { commoditiesUpdate, type PricesData } from "@/lib/prices/prices";
import { marketPrices } from "@/lib/prices/usda";

/** GET /api/prices — the latest commodity prices from USDA, each with its report and date, and which ones this person picked. */
export async function GET() {
  const account = await currentAccount();
  if (!account) return unauthorized();
  const [prices, chosen] = await Promise.all([marketPrices(), getCommodities(account)]);
  return Response.json({ ...prices, chosen } satisfies PricesData);
}

/** PUT /api/prices { commodities } — save which commodities this person sees on this farm. */
export async function PUT(request: Request) {
  const account = await currentAccount();
  if (!account) return unauthorized();
  const body = await parseBody(request, commoditiesUpdate);
  if ("error" in body) return body.error;
  try {
    await saveCommodities(account, body.data.commodities);
  } catch (e) {
    if (!isMissingTable(e)) throw e;
    return Response.json({ error: "Choices can't be saved on this preview. Saving starts once the change is live." }, { status: 503 });
  }
  return Response.json({ commodities: body.data.commodities });
}
