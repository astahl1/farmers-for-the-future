import { createTask, taskBoard, UnknownReferenceError } from "@/db/tasks";
import { parseBody, unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { taskCreate } from "@/lib/tasks";

/** GET /api/tasks — open and recently finished tasks, plus the farm's workers and fields. */
export async function GET() {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  return Response.json(await taskBoard(farmId));
}

export async function POST(request: Request) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const body = await parseBody(request, taskCreate);
  if ("error" in body) return body.error;
  try {
    return Response.json({ task: await createTask(farmId, body.data) }, { status: 201 });
  } catch (e) {
    if (e instanceof UnknownReferenceError) return Response.json({ error: e.message }, { status: 400 });
    throw e;
  }
}
