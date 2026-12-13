import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "../src/lib/api/client.ts";

test("invalid health values and non-JSON responses fail closed", async () => {
  for (const response of [Response.json({ status: "ok" }), new Response("<html>"),
    new Response("{", { headers: { "Content-Type": "application/json" } })]) {
    await assert.rejects(createClient(async () => response).health(), { code: "INVALID_RESPONSE" });
  }
});

test("invalid catalogs cannot populate the menu", async () => {
  for (const species of [[], [{ id: "UNLISTED" }], null]) {
    await assert.rejects(createClient(async () => Response.json({ species })).catalog(), { code: "INVALID_RESPONSE" });
  }
});

test("network and gateway errors are recoverable", async () => {
  await assert.rejects(createClient(async () => { throw TypeError("network"); }).health(), { code: "OFFLINE" });
  await assert.rejects(createClient(async () => new Response("", { status: 504 })).catalog(), { code: "TIMEOUT" });
});

test("a slow transport is aborted at the deadline", async () => {
  const client = createClient((_, init) => new Promise((_, reject) => {
    const timer = setTimeout(() => reject(Error("missing deadline")), 300);
    init?.signal?.addEventListener("abort", () => { clearTimeout(timer); reject(init.signal?.reason); });
  }), 15);
  await assert.rejects(client.health(), { code: "TIMEOUT" });
});

test("action failures preserve the receipt key and retry delay without resubmitting", async () => {
  const command = { actionId: crypto.randomUUID(), expectedRevision: 2, attackId: "SWIFT_STRIKE" } as const;
  const id = crypto.randomUUID();
  let calls = 0;
  const client = createClient(async (url, init) => {
    calls++;
    assert.equal(url, "/api/v1/battles/" + id + "/actions");
    assert.equal(init?.method, "POST");
    assert.deepEqual(JSON.parse(String(init.body)), command);
    return Response.json({ code: "RATE_LIMITED", message: "Try later." },
      { status: 429, headers: { "Retry-After": "23" } });
  });
  await assert.rejects(client.act(id, command), { code: "RATE_LIMITED", retryAfter: 23 });
  assert.equal(calls, 1);
});

test("malformed conflict snapshots are never exposed", async () => {
  const client = createClient(async () => Response.json({
    code: "STALE_REVISION", message: "Changed", battle: { revision: 3 },
  }, { status: 409 }));
  await assert.rejects(client.rematch(crypto.randomUUID()), { code: "INVALID_RESPONSE" });
});
