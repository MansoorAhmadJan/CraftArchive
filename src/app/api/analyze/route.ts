import { maxVideoBytes, maxVideoSeconds, videoTypes } from "@/features/video-upload/limits";
import { analyzeVideo } from "@/server/gemini/analyze";

export const runtime = "nodejs";
export const maxDuration = 120;

function failure(error: string, status: number) {
  return Response.json({ error }, { status });
}

export async function POST(request: Request) {
  const mimeType = videoTypes.find((type) => type === request.headers.get("content-type"));
  if (!mimeType) return failure("Choose an MP4 or WebM video.", 415);

  const duration = Number(request.headers.get("x-video-duration"));
  if (!Number.isFinite(duration) || duration <= 0 || duration > maxVideoSeconds) {
    return failure("Choose a video that runs for 60 seconds or less.", 400);
  }
  const sizeError = "This clip exceeds 4 MB. Trim or compress it and try again.";
  if (Number(request.headers.get("content-length")) > maxVideoBytes) return failure(sizeError, 413);
  if (!request.body) return failure("The video upload was empty.", 400);

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return failure("Gemini is unavailable. Set GEMINI_API_KEY on the server and try again.", 503);

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxVideoBytes) {
        await reader.cancel().catch(() => {});
        return failure(sizeError, 413);
      }
      chunks.push(value);
    }
  } catch {
    return failure("The video upload was interrupted. Try uploading it again.", 400);
  } finally {
    reader.releaseLock();
  }
  if (!total) return failure("The video upload was empty.", 400);

  const timeout = AbortSignal.timeout(100_000);
  try {
    const guide = await analyzeVideo(Buffer.concat(chunks, total), mimeType, duration, apiKey, AbortSignal.any([request.signal, timeout]));
    if (!guide) return failure("Gemini could not identify a craft process in this clip. Try a clip that shows the technique clearly.", 422);
    return Response.json({ guide });
  } catch (error) {
    if (timeout.aborted) return failure("Analysis timed out. Try again with a shorter clip.", 504);
    const status = error instanceof Error && "status" in error ? error.status : undefined;
    if (status === 429) return failure("Gemini’s usage limit was reached. Wait a moment and try again.", 429);
    if (status === 503) return failure("Gemini is temporarily overloaded. Wait a moment and try again.", 503);
    if (status === 401 || status === 403 || status === 404 || status === 400) {
      return failure("Gemini rejected the request. Check the server’s API key, model access, and video format.", 502);
    }
    return failure("Gemini could not return a complete, valid guide. Try again or select a different clip.", 502);
  }
}
