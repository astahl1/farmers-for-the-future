import { z, type ZodType } from "zod";

export const unauthorized = () => Response.json({ error: "Sign in to continue." }, { status: 401 });
export const notFound = () => Response.json({ error: "Not found." }, { status: 404 });
export const isUuid = (id: string) => z.uuid().safeParse(id).success;

/** Parse a JSON body with a zod schema; returns the data or a 400 response. */
export async function parseBody<T>(request: Request, schema: ZodType<T>): Promise<{ data: T } | { error: Response }> {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return { error: Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid request." }, { status: 400 }) };
  }
  return { data: parsed.data };
}
