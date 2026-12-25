import { getStore } from "@/lib/db";
import { serverError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(await getStore().getAgents());
  } catch (error) {
    return serverError(error);
  }
}
