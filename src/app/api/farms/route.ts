import { createFarm, ownsFarm } from "@/db/profile";
import { notFound, parseBody, unauthorized } from "@/lib/api";
import { currentAccount, selectFarm } from "@/lib/auth/session";
import { farmCreate, farmSelect } from "@/lib/profile";

/** Adds a farm to the account and switches to it. */
export async function POST(request: Request) {
  const account = await currentAccount();
  if (!account) return unauthorized();
  const body = await parseBody(request, farmCreate);
  if ("error" in body) return body.error;
  const farm = await createFarm(account.userId, body.data);
  await selectFarm(farm.id);
  return Response.json({ farm }, { status: 201 });
}

/** Switches to another of the account's farms. */
export async function PUT(request: Request) {
  const account = await currentAccount();
  if (!account) return unauthorized();
  const body = await parseBody(request, farmSelect);
  if ("error" in body) return body.error;
  if (!(await ownsFarm(account.userId, body.data.farmId))) return notFound();
  await selectFarm(body.data.farmId);
  return new Response(null, { status: 204 });
}
