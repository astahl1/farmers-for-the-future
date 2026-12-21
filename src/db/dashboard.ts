import { eq } from "drizzle-orm";
import { db } from "./index";
import { dashboardLayouts } from "./schema";
import { DEFAULT_WIDGETS, knownWidgets, type WidgetId } from "@/lib/dashboard";

/**
 * Preview deployments share the live database but don't migrate it, so the
 * table can be missing there until the change is merged.
 */
export function isMissingTable(e: unknown): boolean {
  const { code, cause } = e as { code?: string; cause?: { code?: string } };
  return (code ?? cause?.code) === "42P01";
}

/** The widgets this person chose, in order, or the defaults if they haven't chosen yet. */
export async function getDashboardWidgets(userId: string): Promise<WidgetId[]> {
  try {
    const [row] = await db
      .select({ widgets: dashboardLayouts.widgets })
      .from(dashboardLayouts)
      .where(eq(dashboardLayouts.userId, userId));
    return row ? knownWidgets(row.widgets) : DEFAULT_WIDGETS;
  } catch (e) {
    if (isMissingTable(e)) return DEFAULT_WIDGETS;
    throw e;
  }
}

export async function saveDashboardWidgets(userId: string, widgets: WidgetId[]) {
  await db
    .insert(dashboardLayouts)
    .values({ userId, widgets })
    .onConflictDoUpdate({ target: dashboardLayouts.userId, set: { widgets, updatedAt: new Date() } });
}
