const maxAttempts = 3;
const baseDelayMs = 250;
const maxDelayMs = 750;

type RetryOptions = {
  signal: AbortSignal;
  onFailure: (attempt: number, status: number | null) => void;
  wait?: (delayMs: number, signal: AbortSignal) => Promise<void>;
};

function statusFrom(error: unknown) {
  if (typeof error !== "object" || error === null || !("status" in error)) return null;
  return typeof error.status === "number" ? error.status : null;
}

function abortError(signal: AbortSignal) {
  return signal.reason ?? new Error("Gemini request was aborted.");
}

function waitForRetry(delayMs: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(abortError(signal));
      return;
    }

    const cleanup = () => signal.removeEventListener("abort", onAbort);
    const onAbort = () => {
      clearTimeout(timer);
      cleanup();
      reject(abortError(signal));
    };
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, delayMs);
    signal.addEventListener("abort", onAbort, { once: true });
    if (signal.aborted) onAbort();
  });
}

export async function retryGeminiRequest<T>(
  request: (attempt: number) => Promise<T>,
  { signal, onFailure, wait = waitForRetry }: RetryOptions,
) {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    if (signal.aborted) throw abortError(signal);

    try {
      return await request(attempt);
    } catch (error) {
      const status = statusFrom(error);
      onFailure(attempt, status);
      if (status !== 503 || attempt === maxAttempts || signal.aborted) throw error;

      const exponentialDelay = baseDelayMs * 2 ** (attempt - 1);
      const jitteredDelay = Math.round(exponentialDelay * (0.5 + Math.random()));
      await wait(Math.min(jitteredDelay, maxDelayMs), signal);
    }
  }

  throw new Error("Gemini request attempts ended unexpectedly.");
}
