import { isMissingTable, saveDashboardWidgets } from "@/db/dashboard";
import { parseBody, unauthorized } from "@/lib/api";
import { currentAccount } from "@/lib/auth/session";
import { dashboardUpdate } from "@/lib/dashboard";

/** PUT /api/dashboard { widgets } — save which widgets this person sees, in order. */
export async function PUT(request: Request) {
  const account = await currentAccount();
  if (!account) return unauthorized();
  const body = await parseBody(request, dashboardUpdate);
  if ("error" in body) return body.error;
  try {
    await saveDashboardWidgets(account.userId, body.data.widgets);
  } catch (e) {
    if (!isMissingTable(e)) throw e;
    return Response.json({ error: "Dashboards can't be saved on this preview. Saving starts once the change is live." }, { status: 503 });
  }
  return Response.json({ widgets: body.data.widgets });
}
