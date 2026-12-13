const battle = /^battles\/[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}(?:\/(actions|rematch))?$/i;
const maxBytes = 4096;

function error(status: number, code: string, message: string) {
  return Response.json({ code, message }, { status });
}

async function forward(request: Request, context: RouteContext<"/api/v1/[...path]">) {
  const { path } = await context.params;
  const route = path.join("/");
  const match = battle.exec(route);
  const read = ["health", "catalog"].includes(route) || (match && !match[1]);
  const write = ["characters", "battles"].includes(route) || match?.[1];
  if ((!read && !write) || path.some(part => part.includes("/"))) {
    return error(404, "NOT_FOUND", "Unknown arena endpoint.");
  }
  if (request.method !== (read ? "GET" : "POST")) {
    return error(405, "METHOD_NOT_ALLOWED", "Invalid method.");
  }
  const port = process.env.AETHER_API_PORT ?? "8080";
  if (!/^\d{1,5}$/.test(port) || Number(port) > 65535 || Number(port) === 0) {
    return error(503, "OFFLINE", "Arena port unavailable.");
  }

  const body = new Uint8Array(maxBytes);
  let size = 0;
  if (write) {
    const origin = request.headers.get("origin");
    if ((origin && origin !== "http://" + request.headers.get("host")) ||
        request.headers.get("sec-fetch-site") === "cross-site") {
      return error(403, "FORBIDDEN", "Same-origin requests only.");
    }
    if (request.body) {
      if (!/^application\/json(?:;|$)/i.test(request.headers.get("content-type") ?? "")) {
        return error(415, "UNSUPPORTED_MEDIA_TYPE", "Use JSON.");
      }
      // Preserve duplicate keys for Java's strict JSON parser, including chunked bodies.
      const reader = request.body.getReader();
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        if (size + chunk.value.length > maxBytes) {
          await reader.cancel();
          return error(413, "REQUEST_TOO_LARGE", "Request exceeds 4096 bytes.");
        }
        body.set(chunk.value, size);
        size += chunk.value.length;
      }
    }
  }

  const deadline = AbortSignal.timeout(5000);
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/v1/${route}`, {
      method: request.method,
      ...(write && { headers: { "Content-Type": "application/json" }, body: body.subarray(0, size) }),
      cache: "no-store", redirect: "error", signal: deadline,
    });
    if (!response.headers.get("content-type")?.startsWith("application/json")) {
      return error(502, "INVALID_RESPONSE", "Invalid arena response.");
    }
    const headers = new Headers({ "Cache-Control": "no-store", "Content-Type": "application/json" });
    const retry = response.headers.get("retry-after");
    if (retry) headers.set("Retry-After", retry);
    return new Response(await response.arrayBuffer(), { status: response.status, headers });
  } catch {
    return deadline.aborted
      ? error(504, "TIMEOUT", "Arena request timed out.")
      : error(503, "OFFLINE", "Arena server unavailable.");
  }
}

export { forward as GET, forward as POST };
