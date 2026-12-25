import { getStore } from "@/lib/db";
import { serverError } from "@/lib/http";
import { validateRequest } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(await getStore().getRequests());
  } catch (error) {
    return serverError(error);
  }
}

export async function POST(request: Request) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return Response.json({ errors: { form: "Send a valid JSON request" } }, { status: 400 });
  }
  const result = validateRequest(input);
  if (result.errors) return Response.json({ errors: result.errors }, { status: 400 });
  try {
    return Response.json(await getStore().createRequest(result.data), { status: 201 });
  } catch (error) {
    return serverError(error);
  }
}
