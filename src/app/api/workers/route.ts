import { createWorker } from "@/db/tasks";
import { parseBody, unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { workerSave } from "@/lib/tasks";

export async function POST(request: Request) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const body = await parseBody(request, workerSave);
  if ("error" in body) return body.error;
  return Response.json({ worker: await createWorker(farmId, body.data) }, { status: 201 });
}
