import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../app.mjs";
import { classify as mockClassify } from "../mock-ai.mjs";

async function withServer(options, run) {
  const server = createApp(options);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await run(base);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}

async function post(base, body) {
  const reply = await fetch(`${base}/api/triage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  return { status: reply.status, body: await reply.json() };
}

const MANUAL = { status: "manual_review", topic: null, draft: null };

test("invalid input gives 400", async () => {
  await withServer({}, async (base) => {
    for (const body of [{}, { text: "" }, { text: "   " }, { text: 5 }, { text: null }, "{broken", "null", "[]"]) {
      const reply = await post(base, body);
      assert.equal(reply.status, 400, JSON.stringify(body));
      assert.deepEqual(reply.body, { status: "invalid_input" });
    }
  });
});

test("valid answer gives ready", async () => {
  await withServer({}, async (base) => {
    const reply = await post(base, { text: "Когда приедет заказ?" });
    assert.equal(reply.status, 200);
    assert.equal(reply.body.status, "ready");
    assert.ok(["delivery", "pricing", "other"].includes(reply.body.topic));
    assert.ok(reply.body.draft.length > 0);
  });
});

for (const marker of ["[timeout]", "[error]", "[bad-json]", "[bad-topic]", "[empty-draft]"]) {
  test(`${marker} gives manual_review`, async () => {
    await withServer({}, async (base) => {
      const started = Date.now();
      const reply = await post(base, { text: `Вопрос ${marker}` });
      assert.equal(reply.status, 200);
      assert.deepEqual(reply.body, MANUAL);
      assert.ok(Date.now() - started < 1000);
    });
  });
}

test("model that ignores abort signal is still cut at the limit", async () => {
  const hanging = () => new Promise(() => {});
  await withServer({ classify: hanging, timeoutMs: 50 }, async (base) => {
    const reply = await post(base, { text: "привет" });
    assert.deepEqual(reply.body, MANUAL);
  });
});

test("non-object and wrong-typed model answers give manual_review", async () => {
  for (const raw of ["null", "[]", "42", '"x"', '{"topic":"delivery"}', '{"topic":"delivery","draft":5}', '{"topic":"refund","draft":"ok"}']) {
    await withServer({ classify: async () => raw }, async (base) => {
      const reply = await post(base, { text: "привет" });
      assert.deepEqual(reply.body, MANUAL, raw);
    });
  }
});

test("simulator is unchanged for a normal message", async () => {
  const raw = await mockClassify("Сколько стоит доставка?", {});
  assert.equal(typeof raw, "string");
});

test("unknown route gives 404", async () => {
  await withServer({}, async (base) => {
    const reply = await fetch(`${base}/nope`);
    assert.equal(reply.status, 404);
  });
});
