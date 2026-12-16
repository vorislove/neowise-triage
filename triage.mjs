export const MODEL_TIMEOUT_MS = 300;

const TOPICS = new Set(["delivery", "pricing", "other"]);

function manualReview() {
  return { status: "manual_review", topic: null, draft: null };
}

export function parseTriageRequest(rawBody) {
  let data;
  try {
    data = JSON.parse(rawBody);
  } catch {
    return null;
  }
  if (!data || typeof data.text !== "string" || data.text.trim() === "") return null;
  return data.text;
}

export function parseModelOutput(raw) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object") return null;
  const { topic, draft } = data;
  if (!TOPICS.has(topic)) return null;
  if (typeof draft !== "string" || draft.trim() === "") return null;
  return { status: "ready", topic, draft: draft.trim() };
}

async function callModel(classify, text, timeoutMs) {
  const controller = new AbortController();
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error("model timeout"));
    }, timeoutMs);
  });
  try {
    return await Promise.race([classify(text, { signal: controller.signal }), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export async function triage(text, classify, { timeoutMs = MODEL_TIMEOUT_MS } = {}) {
  try {
    const raw = await callModel(classify, text, timeoutMs);
    return parseModelOutput(raw) ?? manualReview();
  } catch {
    return manualReview();
  }
}
