import { and, eq } from "drizzle-orm";
import { db } from "./index";
import { dashboardLayouts } from "./schema";
import { defaultWidgets, knownWidgets, type WidgetId } from "@/lib/dashboard";
import type { Account } from "./users";

/**
 * Preview deployments share the live database but don't migrate it, so the
 * table can be missing there until the change is merged.
 */
export function isMissingTable(e: unknown): boolean {
  const { code, cause } = e as { code?: string; cause?: { code?: string } };
  return (code ?? cause?.code) === "42P01";
}

/** The widgets this person chose for the farm being shown, in order, or the defaults if they haven't chosen yet. */
export async function getDashboardWidgets({ userId, farmId, farmType }: Account): Promise<WidgetId[]> {
  try {
    const [row] = await db
      .select({ widgets: dashboardLayouts.widgets })
      .from(dashboardLayouts)
      .where(and(eq(dashboardLayouts.userId, userId), eq(dashboardLayouts.farmId, farmId)));
    return row ? knownWidgets(row.widgets, farmType) : defaultWidgets(farmType);
  } catch (e) {
    if (isMissingTable(e)) return defaultWidgets(farmType);
    throw e;
  }
}

export async function saveDashboardWidgets({ userId, farmId }: Account, widgets: WidgetId[]) {
  await db
    .insert(dashboardLayouts)
    .values({ userId, farmId, widgets })
    .onConflictDoUpdate({ target: [dashboardLayouts.userId, dashboardLayouts.farmId], set: { widgets, updatedAt: new Date() } });
}
