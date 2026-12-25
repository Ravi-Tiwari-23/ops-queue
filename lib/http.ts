export function serverError(error: unknown) {
  console.error("Database operation failed", error);
  return Response.json({ error: "Unable to save or load data. Try again" }, { status: 500 });
}
