export function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status });
}

export function notImplemented(): Response {
  return jsonResponse({ error: "Not implemented" }, 501);
}
