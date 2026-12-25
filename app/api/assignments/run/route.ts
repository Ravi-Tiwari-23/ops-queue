import { getStore } from "@/lib/db";
import { serverError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  try {
    return Response.json(await getStore().runAssignments());
  } catch (error) {
    return serverError(error);
  }
}
