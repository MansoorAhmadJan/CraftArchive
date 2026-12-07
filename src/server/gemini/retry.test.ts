import { afterEach, describe, expect, it, vi } from "vitest";
import { retryGeminiRequest } from "./retry";

function apiError(status: number) {
  return Object.assign(new Error(`Upstream returned ${status}`), { status });
}

afterEach(() => vi.restoreAllMocks());

describe("retryGeminiRequest", () => {
  it("retries a transient 503 and returns the successful response", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const waits: number[] = [];
    const failures: Array<[number, number | null]> = [];
    const responses = [apiError(503), "guide"];
    const request = vi.fn(async () => {
      const response = responses.shift();
      if (response instanceof Error) throw response;
      return response;
    });

    const result = await retryGeminiRequest(request, {
      signal: new AbortController().signal,
      onFailure: (attempt, status) => failures.push([attempt, status]),
      wait: async (delayMs) => { waits.push(delayMs); },
    });

    expect(result).toBe("guide");
    expect(request).toHaveBeenCalledTimes(2);
    expect(failures).toEqual([[1, 503]]);
    expect(waits).toEqual([125]);
  });

  it("stops after three total attempts when every response is 503", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const waits: number[] = [];
    const failures: Array<[number, number | null]> = [];
    const error = apiError(503);
    const request = vi.fn(async () => { throw error; });

    await expect(retryGeminiRequest(request, {
      signal: new AbortController().signal,
      onFailure: (attempt, status) => failures.push([attempt, status]),
      wait: async (delayMs) => { waits.push(delayMs); },
    })).rejects.toBe(error);

    expect(request).toHaveBeenCalledTimes(3);
    expect(failures).toEqual([[1, 503], [2, 503], [3, 503]]);
    expect(waits).toEqual([125, 250]);
  });

  it.each([400, 401, 403, 429, 500])("does not retry non-retryable status %i", async (status) => {
    const failures: Array<[number, number | null]> = [];
    const error = apiError(status);
    const request = vi.fn(async () => { throw error; });

    await expect(retryGeminiRequest(request, {
      signal: new AbortController().signal,
      onFailure: (attempt, receivedStatus) => failures.push([attempt, receivedStatus]),
      wait: async () => { throw new Error("Unexpected retry delay"); },
    })).rejects.toBe(error);

    expect(request).toHaveBeenCalledTimes(1);
    expect(failures).toEqual([[1, status]]);
  });

  it("does not start another attempt after the request signal aborts during backoff", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const controller = new AbortController();
    const request = vi.fn(async () => { throw apiError(503); });
    const pending = retryGeminiRequest(request, {
      signal: controller.signal,
      onFailure: () => {},
    });
    setTimeout(() => controller.abort(new Error("request deadline")), 10);

    await expect(pending).rejects.toThrow("request deadline");
    expect(request).toHaveBeenCalledTimes(1);
  });
});
