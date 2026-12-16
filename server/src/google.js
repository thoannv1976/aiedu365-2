// Gọi Vertex AI (Gemini + embedding) bằng REST, không cần SDK.
// - Trên Cloud Run: lấy token từ metadata server (tài khoản dịch vụ của service).
// - Chạy trên máy: đặt biến môi trường VERTEX_ACCESS_TOKEN=$(gcloud auth print-access-token)

export const PROJECT = process.env.GCP_PROJECT || "aiedu365ferris";
export const CHAT_MODEL = process.env.GEMINI_MODEL || "gemini-3-flash-preview";
export const CHAT_LOCATION = process.env.GEMINI_LOCATION || "global";
export const EMBED_MODEL = process.env.EMBED_MODEL || "gemini-embedding-001";
const EMBED_REGION = process.env.EMBED_REGION || "us-central1";
export const EMBED_DIM = 768;

let cached = { token: null, exp: 0 };

export async function accessToken() {
  if (process.env.VERTEX_ACCESS_TOKEN) return process.env.VERTEX_ACCESS_TOKEN;
  if (cached.token && Date.now() < cached.exp) return cached.token;
  const r = await fetch(
    "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token",
    { headers: { "Metadata-Flavor": "Google" } }
  );
  if (!r.ok) throw new Error(`metadata token ${r.status}`);
  const d = await r.json();
  cached = { token: d.access_token, exp: Date.now() + (d.expires_in - 120) * 1000 };
  return cached.token;
}

/** Nhúng 1 đoạn văn. Trả về { vec, tokens } (vec đã chuẩn hóa độ dài 1). */
export async function embed(text, taskType = "RETRIEVAL_QUERY") {
  const url = `https://${EMBED_REGION}-aiplatform.googleapis.com/v1/projects/${PROJECT}/locations/${EMBED_REGION}/publishers/google/models/${EMBED_MODEL}:predict`;
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        instances: [{ content: text.slice(0, 7000), task_type: taskType }],
        parameters: { outputDimensionality: EMBED_DIM },
      }),
    });
    if (r.ok) {
      const e = (await r.json()).predictions[0].embeddings;
      const n = Math.hypot(...e.values);
      return { vec: e.values.map((x) => x / n), tokens: e.statistics?.token_count || Math.ceil(text.length / 3) };
    }
    if (attempt >= 4 || (r.status < 429 && r.status !== 408)) throw new Error(`embed ${r.status}: ${(await r.text()).slice(0, 300)}`);
    await new Promise((s) => setTimeout(s, 1500 * (attempt + 1)));
  }
}

export async function embedQuery(text) {
  return embed(text.slice(0, 4000), "RETRIEVAL_QUERY");
}

/**
 * Gọi Gemini dạng stream. onText(chunk) được gọi mỗi khi có chữ mới.
 * Trả về { text, usage: { in, out, thought } }.
 */
export async function streamChat({ system, contents, onText, signal }) {
  const host = CHAT_LOCATION === "global" ? "aiplatform.googleapis.com" : `${CHAT_LOCATION}-aiplatform.googleapis.com`;
  const url = `https://${host}/v1/projects/${PROJECT}/locations/${CHAT_LOCATION}/publishers/google/models/${CHAT_MODEL}:streamGenerateContent?alt=sse`;
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents,
    generationConfig: {
      maxOutputTokens: 2048,
      thinkingConfig: { thinkingLevel: "low" },
    },
    safetySettings: [
      { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
      { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
      { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
      { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
    ],
  };
  const r = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!r.ok || !r.body) throw new Error(`gemini ${r.status}: ${(await r.text()).slice(0, 400)}`);

  const decoder = new TextDecoder();
  let buf = "";
  let full = "";
  const usage = { in: 0, out: 0, thought: 0 };
  for await (const part of r.body) {
    buf += decoder.decode(part, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      let d;
      try {
        d = JSON.parse(line.slice(5));
      } catch {
        continue;
      }
      if (d.usageMetadata) {
        usage.in = d.usageMetadata.promptTokenCount || usage.in;
        usage.out = d.usageMetadata.candidatesTokenCount || usage.out;
        usage.thought = d.usageMetadata.thoughtsTokenCount || usage.thought;
      }
      const parts = d.candidates?.[0]?.content?.parts || [];
      for (const p of parts) {
        if (p.thought || typeof p.text !== "string") continue;
        full += p.text;
        onText(p.text);
      }
    }
  }
  return { text: full, usage };
}
