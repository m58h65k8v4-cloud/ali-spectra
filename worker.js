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
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, Math.min(i + 0x8000, bytes.length)));
  }
  return btoa(binary);
}
function parseModelAnswer(value) {
  if (value && typeof value === "object") return value;
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text) return null;
  const unfenced = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  try {
    const parsed = JSON.parse(unfenced);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
  } catch (_) {}
  // Some vision responses add a short explanation before/after the JSON.
  const first = unfenced.indexOf("{");
  const last = unfenced.lastIndexOf("}");
  if (first >= 0 && last > first) {
    try {
      const parsed = JSON.parse(unfenced.slice(first, last + 1));
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
    } catch (_) {}
  }
  // A non-JSON answer is still a valid visual description; preserve it as prose.
  return { summary: text, response_format: "plain_text" };
}
function hasContent(report) {
  if (!report || typeof report !== "object") return false;
  return Object.values(report).some(value => {
    if (typeof value === "string") return value.trim().length > 0;
    if (Array.isArray(value)) return value.length > 0;
    if (value && typeof value === "object") return Object.keys(value).length > 0;
    return value !== null && value !== undefined;
  });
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
        if (file.size <= 0) return reply({ ok: false, error: "Fotoğraf dosyası boş." }, 400);
        if (file.size > MAX_BYTES) return reply({ ok: false, error: "Dosya 8 MB sınırını aşıyor." }, 413);
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return reply({ ok: false, error: "JPG, PNG veya WebP formatı gerekli." }, 415);

        const dataUri = `data:${file.type};base64,${toBase64(new Uint8Array(await file.arrayBuffer()))}`;
        const question = `Fotoğrafı dikkatle incele ve Türkçe, somut bir görsel analiz yaz. Yalnızca görüntüde gerçekten seçilebilen bilgileri aktar; tahminleri gerçek gibi sunma. Şu başlıklarla JSON nesnesi döndür: {"summary":"Genel değerlendirme", "scene":"Sahne ve ortam", "objects":["Görülen nesneler"], "vehicles":["Görülen araçlar"], "plates_and_text":["Yalnızca net okunabilen plaka ve yazılar; okunmuyorsa belirt"], "visible_human_attributes":["Yalnızca görünür kıyafet, duruş ve genel özellikler; kimlik belirleme yok"], "limitations":["Görüntüden çıkarılamayan hususlar"]}. Her alanı doldurmak zorunda değilsin; kanıt yoksa boş dizi veya kısa açıklama kullan. Görüntüde olmayan ayrıntı uydurma. Kişi kimliği tanıma, kilo tahmini ve gürültü azaltma yapma. Boy/mesafe ölçümü için güvenilir ölçek referansı yoksa ölçü tahmini yapma.`;
        const modelResult = await env.AI.run(MODEL, {
          task: "query", image: dataUri, question,
          reasoning: true, temperature: 0.1, max_tokens: 1800
        });
        const answer = modelResult?.answer ?? modelResult?.response ?? null;
        const analysis = parseModelAnswer(answer);
        if (!hasContent(analysis)) {
          return reply({
            ok: false,
            error: "Yapay zekâ servisi boş yanıt döndürdü. Bu nedenle analiz tamamlandı olarak işaretlenmedi.",
            diagnostic: { model: MODEL, receivedAnswer: answer !== null, resultKeys: modelResult && typeof modelResult === "object" ? Object.keys(modelResult) : [] }
          }, 502);
        }
        return reply({
          ok: true, model: MODEL, analysis,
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
