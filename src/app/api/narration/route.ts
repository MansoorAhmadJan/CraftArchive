export const runtime = "nodejs";
export const maxDuration = 45;

const maxStepCharacters = 3_000;
const maxRequestsPerMinute = 24;
let windowEndsAt = 0;
let requestCount = 0;

export async function POST(request: Request) {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim();
  if (!apiKey || !voiceId) return new Response(null, { status: 503 });
  if (!request.headers.get("content-type")?.startsWith("application/json")) return new Response(null, { status: 415 });
  if (request.headers.get("sec-fetch-site") === "cross-site") return new Response(null, { status: 403 });

  const body = await request.json().catch(() => null);
  const language = body?.language;
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if ((language !== "ur" && language !== "ps") || !text || text.length > maxStepCharacters) {
    return new Response(null, { status: 400 });
  }

  const now = Date.now();
  if (now >= windowEndsAt) {
    windowEndsAt = now + 60_000;
    requestCount = 0;
  }
  if (requestCount >= maxRequestsPerMinute) return new Response(null, { status: 429 });
  requestCount += 1;

  try {
    const upstream = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": apiKey, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({ text, model_id: "eleven_v3", language_code: language }),
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(35_000)]),
    });
    if (upstream.status === 429) return new Response(null, { status: 429 });
    if (!upstream.ok || !upstream.body || !upstream.headers.get("content-type")?.startsWith("audio/")) {
      return new Response(null, { status: 502 });
    }
    return new Response(upstream.body, {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
