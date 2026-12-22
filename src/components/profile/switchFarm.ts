import { NAV } from "../NavTabs";
import { send } from "../records/format";

const CHANNEL = "farm-switched";

/** Tell other tabs, then load `path` afresh, since the open page still holds the old farm's data. */
export function openAfterSwitch(path: string) {
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage(null);
  channel.close();
  window.location.assign(path);
}

/** The page to show after a switch: the same section, unless the new farm may not have it. */
function sectionPath() {
  const { pathname } = window.location;
  const section = NAV.find((n) => n.match.some((m) => pathname === m || pathname.startsWith(`${m}/`)));
  // A single field's page belongs to the old farm, and some sections to certain types of farm.
  return pathname.startsWith("/fields/") || section?.farmTypes ? "/dashboard" : pathname;
}

/** Show another farm. */
export async function switchFarm(farmId: string) {
  await send("/api/farms", "PUT", { farmId });
  openAfterSwitch(sectionPath());
}

/**
 * Reload when another tab switches farms: the choice is shared by the whole
 * browser, so this tab would otherwise save new entries to the wrong farm.
 */
export function onFarmSwitched(): () => void {
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = () => window.location.assign(sectionPath());
  return () => channel.close();
}
