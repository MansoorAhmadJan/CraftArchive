import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

function narrationRequest(language: string, text: string) {
  return new Request("http://localhost/api/narration", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ language, text }),
  });
}

describe("online step narration", () => {
  afterEach(() => vi.unstubAllEnvs());
  afterEach(() => vi.unstubAllGlobals());

  it("is unavailable without server configuration", async () => {
    vi.stubEnv("ELEVENLABS_API_KEY", "");
    vi.stubEnv("ELEVENLABS_VOICE_ID", "");
    expect((await POST(narrationRequest("ur", "چاک کو گھمائیں۔"))).status).toBe(503);
  });

  it.each([
    ["ur", "چاک کو گھمائیں۔"],
    ["ps", "څرخ وڅرخوئ."],
  ])("relays only the %s step text and returns audio", async (language, text) => {
    vi.stubEnv("ELEVENLABS_API_KEY", "fixture-key");
    vi.stubEnv("ELEVENLABS_VOICE_ID", "fixture-voice");
    const fetchAudio = vi.fn().mockResolvedValue(new Response("fixture audio", {
      headers: { "Content-Type": "audio/mpeg" },
    }));
    vi.stubGlobal("fetch", fetchAudio);
    const response = await POST(narrationRequest(language, text));
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("audio/mpeg");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(fetchAudio).toHaveBeenCalledWith(
      "https://api.elevenlabs.io/v1/text-to-speech/fixture-voice?output_format=mp3_44100_128",
      expect.objectContaining({ body: JSON.stringify({ text, model_id: "eleven_v3", language_code: language }) }),
    );
  });

  it("rejects unsupported languages and oversized instructions before calling the provider", async () => {
    vi.stubEnv("ELEVENLABS_API_KEY", "fixture-key");
    vi.stubEnv("ELEVENLABS_VOICE_ID", "fixture-voice");
    const fetchAudio = vi.fn();
    vi.stubGlobal("fetch", fetchAudio);
    expect((await POST(narrationRequest("en", "Center the clay."))).status).toBe(400);
    expect((await POST(narrationRequest("ur", "خ".repeat(3_001)))).status).toBe(400);
    expect(fetchAudio).not.toHaveBeenCalled();
  });
});
