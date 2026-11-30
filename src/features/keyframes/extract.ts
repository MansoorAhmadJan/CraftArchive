function waitForVideo(video: HTMLVideoElement, event: string, start?: () => void) {
  return new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(onError, 7000);
    function cleanup() {
      clearTimeout(timeout);
      video.removeEventListener(event, onReady);
      video.removeEventListener("error", onError);
    }
    function onReady() {
      cleanup();
      resolve();
    }
    function onError() {
      cleanup();
      reject(new Error("The browser could not decode this frame."));
    }
    video.addEventListener(event, onReady, { once: true });
    video.addEventListener("error", onError, { once: true });
    start?.();
  });
}

export async function extractKeyframes(source: string, timestamps: number[]) {
  const video = document.createElement("video");
  video.preload = "auto";
  video.muted = true;
  video.playsInline = true;
  const canvas = document.createElement("canvas");
  const frames: (string | null)[] = timestamps.map(() => null);

  try {
    await waitForVideo(video, "loadeddata", () => { video.src = source; });
    const scale = Math.min(1, 760 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = canvas.getContext("2d");
    if (!context || !video.videoWidth) return frames;

    for (const [index, seconds] of timestamps.entries()) {
      try {
        if (video.currentTime !== seconds) {
          await waitForVideo(video, "seeked", () => { video.currentTime = seconds; });
        }
        if (video.seeking || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) continue;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        frames[index] = canvas.toDataURL("image/jpeg", 0.82);
      } catch {
        if (video.error) break;
      }
    }
  } catch {
    return frames;
  } finally {
    video.removeAttribute("src");
    video.load();
  }
  return frames;
}
