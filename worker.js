const MODEL = "@cf/moondream/moondream3.1-9B-A2B";
const MAX_BYTES = 8 * 1024 * 1024;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST,OPTIONS,GET",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store"
};
const reply = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8" }
});
function toBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, Math.min(i + 0x8000, bytes.length)));
  return btoa(binary);
}
function parseModelAnswer(value) {
  if (value && typeof value === "object" && !Array.isArray(value)) return value;
  if (typeof value !== "string" || !value.trim()) return null;
  const text = value.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  try { const p = JSON.parse(text); if (p && typeof p === "object" && !Array.isArray(p)) return p; } catch (_) {}
  const first = text.indexOf("{"); const last = text.lastIndexOf("}");
  if (first >= 0 && last > first) {
    try { const p = JSON.parse(text.slice(first, last + 1)); if (p && typeof p === "object" && !Array.isArray(p)) return p; } catch (_) {}
  }
  return { summary: text, response_format: "plain_text" };
}
function hasContent(report) {
  return !!report && typeof report === "object" && Object.values(report).some(v =>
    (typeof v === "string" && v.trim().length > 0) || (Array.isArray(v) && v.length > 0) ||
    (v && typeof v === "object" && Object.keys(v).length > 0) || (typeof v === "number" || typeof v === "boolean")
  );
}
function answerFrom(result, key) {
  const value = result?.[key];
  if (typeof value === "string" && value.trim()) return value.trim();
  if (value && typeof value === "object") return JSON.stringify(value);
  return "";
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (url.pathname === "/api/health") return reply({ ok: true, model: MODEL, api: "ALI SPECTRA vision analysis" });
    if (url.pathname === "/api/analyze" && request.method === "POST") {
      try {
        if (!env.AI) return reply({ ok: false, error: "Workers AI bağlantısı bulunamadı. Cloudflare AI binding ayarını kontrol edin." }, 503);
        const form = await request.formData();
        const file = form.get("image");
        if (!file || typeof file.arrayBuffer !== "function") return reply({ ok: false, error: "Fotoğraf sunucuya ulaşmadı." }, 400);
        if (!file.size) return reply({ ok: false, error: "Fotoğraf dosyası boş." }, 400);
        if (file.size > MAX_BYTES) return reply({ ok: false, error: "Dosya 8 MB sınırını aşıyor." }, 413);
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return reply({ ok: false, error: "JPG, PNG veya WebP formatı gerekli." }, 415);

        const bytes = new Uint8Array(await file.arrayBuffer());
        const image = `data:${file.type};base64,${toBase64(bytes)}`;
        const question = "Describe this image in Turkish. Report only clearly visible facts: scene, objects, vehicles, readable text if any, and important visual limitations. Do not identify people, infer identity, estimate weight, or invent details. If a license plate or text is not clearly readable, say so. Give a concise but useful paragraph.";

        // Primary: open-ended visual query. Fallback: caption task if query returns no usable text.
        const queryResult = await env.AI.run(MODEL, { task: "query", image, question, reasoning: true, temperature: 0.2, max_tokens: 1200 });
        let rawAnswer = answerFrom(queryResult, "answer") || answerFrom(queryResult, "response");
        let usedTask = "query";
        let captionResult = null;
        if (!rawAnswer) {
          captionResult = await env.AI.run(MODEL, { task: "caption", image, caption_length: "long" });
          rawAnswer = answerFrom(captionResult, "caption");
          usedTask = "caption_fallback";
        }
        const analysis = parseModelAnswer(rawAnswer);
        if (!hasContent(analysis)) {
          return reply({
            ok: false,
            error: "Yapay zekâ modeli fotoğraf için kullanılabilir bir yanıt üretmedi. Analiz tamamlanmadı.",
            diagnostic: {
              model: MODEL,
              queryResultKeys: queryResult && typeof queryResult === "object" ? Object.keys(queryResult) : [],
              queryFinishReason: queryResult?.finish_reason ?? null,
              captionResultKeys: captionResult && typeof captionResult === "object" ? Object.keys(captionResult) : [],
              captionFinishReason: captionResult?.finish_reason ?? null
            }
          }, 502);
        }
        if (typeof analysis === "object" && !analysis.summary && rawAnswer) analysis.summary = rawAnswer;
        return reply({
          ok: true, model: MODEL, task: usedTask, analysis,
          source_file: { name: file.name, type: file.type, size: file.size },
          retention: "Uygulama fotoğrafı kalıcı depolamaya kaydetmez."
        });
      } catch (error) {
        return reply({ ok: false, error: "Analiz servisi hata verdi: " + (error?.message || "Bilinmeyen hata") }, 502);
      }
    }
    if (url.pathname.startsWith("/api/")) return reply({ ok: false, error: "API yolu bulunamadı." }, 404);
    return env.ASSETS ? env.ASSETS.fetch(request) : new Response("ALI SPECTRA");
  }
};
