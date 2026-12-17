// Nguồn AI: Gemini (Google AI Studio), OpenAI, Claude (Anthropic), và Giải pháp AI riêng, AI nội bộ (Local AI,
// máy chủ tương thích OpenAI như LocalAI, Ollama, LM Studio, vLLM).
import Anthropic from "@anthropic-ai/sdk";
import { getConfig } from "./config.js";

const GEMINI = "https://generativelanguage.googleapis.com/v1beta";
export const EMBED_DIM = 768;

// Claude: các model nhận tham số fallbacks phía máy chủ (khi model từ chối vì an toàn, API tự chuyển model khác)
const CLAUDE_FALLBACK_MODELS = new Set(["claude-opus-5-5", "claude-opus-5", "claude-fable-5-2", "claude-fable-5-1", "claude-sonnet-5-5"]);

const trimSlash = (u) => String(u || "").replace(/\/+$/, "");

async function readSSE(body, onData, signal) {
  const dec = new TextDecoder();
  let buf = "";
  for await (const part of body) {
    if (signal?.aborted) break;
    buf += dec.decode(part, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") return;
      try {
        onData(JSON.parse(data));
      } catch {}
    }
  }
}

async function httpError(r, who) {
  let t = "";
  try {
    t = await r.text();
  } catch {}
  let msg = t.slice(0, 300);
  try {
    const j = JSON.parse(t);
    msg = j.error?.message || j.message || msg;
  } catch {}
  const e = new Error(`${who} báo lỗi ${r.status}: ${msg}`);
  e.status = r.status;
  if (r.status === 429) {
    // Gemini ghi thời gian chờ trong details.retryDelay; "PerDay" = hết lượt trong ngày
    e.daily = /PerDay/i.test(t);
    const m = t.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/);
    e.retryAfter = m ? Number(m[1]) : Number(r.headers.get("retry-after")) || 0;
  }
  return e;
}

/** Ẩn phần <think>…</think> mà một số model nội bộ (Qwen3…) trả kèm. */
function thinkFilter(onText) {
  let inThink = false;
  let pending = "";
  let started = false;
  return (t) => {
    pending += t;
    let out = "";
    for (;;) {
      if (inThink) {
        const j = pending.indexOf("</think>");
        if (j < 0) {
          pending = pending.slice(-8);
          break;
        }
        pending = pending.slice(j + 8);
        inThink = false;
      } else {
        const j = pending.indexOf("<think>");
        if (j < 0) {
          const keep = pending.lastIndexOf("<");
          if (keep >= 0 && pending.length - keep < 7) {
            out += pending.slice(0, keep);
            pending = pending.slice(keep);
          } else {
            out += pending;
            pending = "";
          }
          break;
        }
        out += pending.slice(0, j);
        pending = pending.slice(j + 7);
        inThink = true;
      }
    }
    if (!started) out = out.replace(/^\s+/, "");
    if (out) {
      started = true;
      onText(out);
    }
  };
}

// ---------------- CHAT ----------------
/**
 * stream({ system: {stable, dynamic}, messages: [{role, content}], onText, signal })
 * → { text, usage: { in, out }, provider, model }
 */
export async function chatStream({ system, messages, onText, signal }) {
  const cfg = getConfig().ai;
  const p = cfg.chatProvider;
  if (p === "gemini") return geminiChat(cfg.gemini, system, messages, onText, signal);
  if (p === "anthropic") return claudeChat(cfg.anthropic, system, messages, onText, signal);
  if (p === "openai") return openaiChat({ ...cfg.openai, who: "OpenAI" }, system, messages, onText, signal);
  if (p === "local") return openaiChat({ ...cfg.local, who: "Local AI" }, system, messages, onText, signal);
  throw new Error("Chưa chọn nguồn AI");
}

async function geminiChat(c, system, messages, onText, signal) {
  if (!c.apiKey) throw new Error("Chưa nhập khóa API Gemini");
  const model = c.model || "gemini-3-flash-preview";
  // Mức "suy nghĩ" thấp: phần suy nghĩ tính vào giới hạn token đầu ra, để mặc định (cao) thì câu trả lời
  // có thể bị cụt và chữ đầu tiên hiện chậm. Gemini 3: thinkingLevel; Gemini 2.5: thinkingBudget.
  const think = /gemini-3/i.test(model) ? { thinkingLevel: "low" } : /gemini-2\.5-pro/i.test(model) ? { thinkingBudget: 1024 } : /gemini-2\.5/i.test(model) ? { thinkingBudget: 0 } : null;
  const post = (withThink) =>
    fetch(`${GEMINI}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": c.apiKey },
      signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system.stable + "\n\n" + system.dynamic }] },
        contents: messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
        generationConfig: { maxOutputTokens: 8192, ...(withThink && think ? { thinkingConfig: think } : {}) },
      }),
    });
  let r = await post(true);
  if (r.status === 400 && think) r = await post(false); // model không nhận tham số suy nghĩ
  if (!r.ok || !r.body) throw await httpError(r, "Gemini");
  let text = "";
  let finish = "";
  const usage = { in: 0, out: 0 };
  await readSSE(
    r.body,
    (d) => {
      if (d.candidates?.[0]?.finishReason) finish = d.candidates[0].finishReason;
      if (d.usageMetadata) {
        usage.in = d.usageMetadata.promptTokenCount || usage.in;
        usage.out = (d.usageMetadata.candidatesTokenCount || 0) + (d.usageMetadata.thoughtsTokenCount || 0) || usage.out;
      }
      for (const part of d.candidates?.[0]?.content?.parts || []) {
        if (part.thought || typeof part.text !== "string") continue;
        text += part.text;
        onText(part.text);
      }
    },
    signal
  );
  const stop = finish === "MAX_TOKENS" ? "length" : finish && finish !== "STOP" && finish !== "FINISH_REASON_UNSPECIFIED" ? "blocked" : null;
  return { text, usage, provider: "gemini", model, stop };
}

async function openaiChat(c, system, messages, onText, signal) {
  const base = trimSlash(c.baseUrl);
  if (!base) throw new Error(`Chưa nhập địa chỉ máy chủ ${c.who}`);
  if (!c.model) throw new Error(`Chưa chọn model ${c.who}`);
  // Local AI: tắt phần "suy nghĩ" của model (Qwen3…) để trả lời nhanh hơn nhiều
  const noThink = c.who === "Local AI" && c.thinking !== true;
  const post = (extra) =>
    fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(c.apiKey ? { Authorization: `Bearer ${c.apiKey}` } : {}) },
      signal,
      body: JSON.stringify({
        model: c.model,
        stream: true,
        stream_options: { include_usage: true },
        messages: [{ role: "system", content: system.stable + "\n\n" + system.dynamic }, ...messages],
        ...extra,
      }),
    });
  let r = await post(noThink ? { reasoning_effort: "none" } : {});
  if (noThink && r.status === 400) r = await post({}); // máy chủ không nhận tham số này
  if (!r.ok || !r.body) throw await httpError(r, c.who);
  let text = "";
  let finish = "";
  const usage = { in: 0, out: 0 };
  const emit = thinkFilter((t) => {
    text += t;
    onText(t);
  });
  await readSSE(
    r.body,
    (d) => {
      if (d.usage) {
        usage.in = d.usage.prompt_tokens || usage.in;
        usage.out = d.usage.completion_tokens || usage.out;
      }
      if (d.choices?.[0]?.finish_reason) finish = d.choices[0].finish_reason;
      const t = d.choices?.[0]?.delta?.content;
      if (typeof t === "string" && t) emit(t);
    },
    signal
  );
  const stop = finish === "length" ? "length" : finish === "content_filter" ? "blocked" : null;
  return { text, usage, provider: c.who === "Local AI" ? "local" : "openai", model: c.model, stop };
}

async function claudeChat(c, system, messages, onText, signal) {
  if (!c.apiKey) throw new Error("Chưa nhập khóa API Claude");
  const model = c.model || "claude-opus-5-5";
  const client = new Anthropic({ apiKey: c.apiKey });
  const params = {
    model,
    max_tokens: 8000,
    // phần quy tắc cố định được lưu đệm (prompt caching); phần tài liệu thay đổi theo câu hỏi
    system: [
      { type: "text", text: system.stable, cache_control: { type: "ephemeral" } },
      { type: "text", text: system.dynamic },
    ],
    messages: messages.map((m) => ({ role: m.role, content: m.content })),
    output_config: { effort: "low" },
  };
  const useFallback = CLAUDE_FALLBACK_MODELS.has(model);
  const stream = useFallback
    ? client.beta.messages.stream({ ...params, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" }, { signal })
    : client.messages.stream(params, { signal });
  let text = "";
  for await (const ev of stream) {
    if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
      text += ev.delta.text;
      onText(ev.delta.text);
    }
  }
  const final = await stream.finalMessage();
  if (final.stop_reason === "refusal" && !text.trim()) {
    const msg = "Xin lỗi, tôi không thể trả lời câu hỏi này.";
    text = msg;
    onText(msg);
  }
  const u = final.usage || {};
  return {
    text,
    usage: { in: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + Math.round((u.cache_read_input_tokens || 0) * 0.1), out: u.output_tokens || 0 },
    provider: "anthropic",
    model: final.model || model,
    stop: final.stop_reason === "max_tokens" ? "length" : final.stop_reason === "refusal" && text !== "Xin lỗi, tôi không thể trả lời câu hỏi này." ? "blocked" : null,
  };
}

// ---------------- NHÚNG VECTOR (để tìm đoạn liên quan) ----------------
/** Nguồn nhúng đang dùng: { provider, model } hoặc null (chỉ tìm theo từ khóa). */
export function embedTarget() {
  const ai = getConfig().ai;
  let p = ai.embedProvider;
  if (p === "auto") {
    if (ai.chatProvider === "gemini" && ai.gemini.apiKey) p = "gemini";
    else if (ai.chatProvider === "openai" && ai.openai.apiKey) p = "openai";
    else if (ai.chatProvider === "local") p = ai.embedModel ? "local" : "none";
    else if (ai.gemini.apiKey) p = "gemini";
    else p = "none";
  }
  if (p === "none") return null;
  if (p === "gemini") return ai.gemini.apiKey ? { provider: "gemini", model: ai.embedModel || "gemini-embedding-001" } : null;
  if (p === "openai") return ai.openai.apiKey ? { provider: "openai", model: ai.embedModel || "text-embedding-3-small" } : null;
  if (p === "local") return ai.embedModel ? { provider: "local", model: ai.embedModel } : null;
  return null;
}

export const embedKey = (t) => (t ? `${t.provider}:${t.model}` : "");

const norm = (v) => {
  const n = Math.hypot(...v) || 1;
  return Float32Array.from(v, (x) => x / n);
};

/** Nhúng nhiều đoạn. Trả về { vecs: Float32Array[], tokens }. */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Gọi lại khi nguồn AI báo 429 (quá số lượt/phút), chờ theo gợi ý của máy chủ; hết lượt trong ngày thì dừng ngay. */
async function withRetry(fn, tries = 4) {
  for (let n = 1; ; n++) {
    try {
      return await fn();
    } catch (e) {
      if (e.status !== 429 || e.daily || n >= tries) throw e;
      await sleep(Math.min(Math.max(e.retryAfter || 15 * n, 5), 65) * 1000);
    }
  }
}

/**
 * Tạo vector cho nhiều đoạn văn. opts.onBatch(start, vecs) được gọi sau mỗi lô để lưu dần
 * (khóa miễn phí hay bị giới hạn lượt: phần đã làm không bị mất, lần sau làm tiếp).
 */
export async function embedTexts(texts, task = "doc", target = embedTarget(), opts = {}) {
  if (!target) return { vecs: texts.map(() => null), tokens: 0 };
  const ai = getConfig().ai;
  if (target.provider === "gemini") {
    const vecs = [];
    let tokens = 0;
    for (let i = 0; i < texts.length; i += 50) {
      const batch = texts.slice(i, i + 50);
      const out = await withRetry(async () => {
      const r = await fetch(`${GEMINI}/models/${target.model}:batchEmbedContents`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": ai.gemini.apiKey },
        body: JSON.stringify({
          requests: batch.map((t) => ({
            model: `models/${target.model}`,
            content: { parts: [{ text: t.slice(0, 8000) }] },
            taskType: task === "doc" ? "RETRIEVAL_DOCUMENT" : "RETRIEVAL_QUERY",
            outputDimensionality: EMBED_DIM,
          })),
        }),
      });
      if (!r.ok) throw await httpError(r, "Gemini (nhúng)");
      return (await r.json()).embeddings.map((e) => norm(e.values));
      });
      vecs.push(...out);
      tokens += batch.reduce((s, t) => s + Math.ceil(t.length / 3), 0);
      opts.onBatch?.(i, out);
    }
    return { vecs, tokens };
  }
  const c = target.provider === "openai" ? ai.openai : ai.local;
  const base = trimSlash(c.baseUrl);
  const vecs = [];
  let tokens = 0;
  for (let i = 0; i < texts.length; i += 32) {
    const batch = texts.slice(i, i + 32).map((t) => t.slice(0, 6000));
    const r = await fetch(`${base}/embeddings`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(c.apiKey ? { Authorization: `Bearer ${c.apiKey}` } : {}) },
      body: JSON.stringify({ model: target.model, input: batch }),
    });
    if (!r.ok) throw await httpError(r, target.provider === "openai" ? "OpenAI (nhúng)" : "Local AI (nhúng)");
    const d = await r.json();
    const sorted = (d.data || []).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
    const out = sorted.map((e) => norm(e.embedding));
    vecs.push(...out);
    tokens += d.usage?.prompt_tokens || batch.reduce((s, t) => s + Math.ceil(t.length / 3), 0);
    opts.onBatch?.(i, out);
  }
  return { vecs, tokens };
}

// ---------------- KIỂM TRA KẾT NỐI / DANH SÁCH MODEL ----------------
export async function listModels(provider, override = {}) {
  const ai = getConfig().ai;
  const c = { ...ai[provider], ...Object.fromEntries(Object.entries(override).filter(([, v]) => v && !/^•+/.test(v))) };
  if (provider === "gemini") {
    if (!c.apiKey) throw new Error("Chưa nhập khóa API Gemini");
    const r = await fetch(`${GEMINI}/models?pageSize=200`, { headers: { "x-goog-api-key": c.apiKey } });
    if (!r.ok) throw await httpError(r, "Gemini");
    const d = await r.json();
    return d.models.map((m) => ({ id: m.name.replace(/^models\//, ""), kind: (m.supportedGenerationMethods || []).includes("embedContent") ? "embed" : "chat" }));
  }
  if (provider === "anthropic") {
    if (!c.apiKey) throw new Error("Chưa nhập khóa API Claude");
    const client = new Anthropic({ apiKey: c.apiKey });
    const out = [];
    for await (const m of client.models.list()) out.push({ id: m.id, kind: "chat" });
    return out;
  }
  const base = trimSlash(c.baseUrl);
  if (!base) throw new Error("Chưa nhập địa chỉ máy chủ");
  const r = await fetch(`${base}/models`, { headers: c.apiKey ? { Authorization: `Bearer ${c.apiKey}` } : {} });
  if (!r.ok) throw await httpError(r, provider === "local" ? "Local AI" : "OpenAI");
  const d = await r.json();
  // phân loại: model nhúng, model khác (giọng nói, OCR, xếp hạng) không dùng để trả lời
  const kindOf = (id) => (/embed/i.test(id) ? "embed" : /whisper|wav2vec|vits|piper|tts|speech|ocr|rerank|\.tar|\.bz2|dall-e|image|moderation|audio|transcribe/i.test(id) ? "other" : "chat");
  return (d.data || []).map((m) => ({ id: m.id, kind: kindOf(m.id) }));
}

/** Gửi 1 câu ngắn để thử nguồn AI đang chọn. */
export async function testChat() {
  const t0 = Date.now();
  let out = "";
  const r = await chatStream({
    system: { stable: "Trả lời đúng một từ.", dynamic: "" },
    messages: [{ role: "user", content: "Thủ đô của Việt Nam là gì?" }],
    onText: (t) => (out += t),
  });
  return { ok: true, answer: out.trim().slice(0, 200), ms: Date.now() - t0, model: r.model, usage: r.usage };
}
