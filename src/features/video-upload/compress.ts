import { maxVideoBytes } from "./limits";

const recordingFormats = [
  "video/webm;codecs=vp8,opus",
  "video/webm;codecs=vp9,opus",
  "video/mp4;codecs=avc1,mp4a.40.2",
  "video/mp4",
];

const audioBitrate = 64_000;

async function withTimeout<T>(work: Promise<T>, milliseconds: number, message: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), milliseconds);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function loadVideo(video: HTMLVideoElement, url: string) {
  return new Promise<void>((resolve, reject) => {
    video.onloadeddata = () => resolve();
    video.onerror = () => reject(new Error("The browser could not decode this video for compression."));
    video.src = url;
  });
}

async function recordVideo(
  url: string, duration: number, mimeType: string, audio: AudioContext,
  smaller: boolean, onProgress: (percent: number) => void,
) {
  const video = document.createElement("video");
  video.playsInline = true;
  video.preload = "auto";
  const canvas = document.createElement("canvas");
  let source: MediaElementAudioSourceNode | undefined;
  let audioOutput: MediaStreamAudioDestinationNode | undefined;
  let stream: MediaStream | undefined;
  let recorder: MediaRecorder | undefined;
  let frameRequest = 0;
  let onVisibilityChange: (() => void) | undefined;

  try {
    await withTimeout(loadVideo(video, url), 12_000, "The video took too long to open for compression.");
    const longEdge = smaller ? 540 : duration > 40 ? 720 : 960;
    const scale = Math.min(1, longEdge / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.max(2, Math.floor(video.videoWidth * scale / 2) * 2);
    canvas.height = Math.max(2, Math.floor(video.videoHeight * scale / 2) * 2);
    const drawing = canvas.getContext("2d", { alpha: false });
    if (!drawing || !video.videoWidth) throw new Error("The browser could not read the video frames.");

    // Route narration to the recorder without playing it through the speakers.
    source = audio.createMediaElementSource(video);
    audioOutput = audio.createMediaStreamDestination();
    source.connect(audioOutput);
    const frameRate = smaller || duration > 40 ? 15 : 20;
    stream = canvas.captureStream(frameRate);
    for (const track of audioOutput.stream.getAudioTracks()) stream.addTrack(track);

    const byteBudget = smaller ? 2_500_000 : 3_450_000;
    const videoBitsPerSecond = Math.min(3_000_000, Math.floor(byteBudget * 8 / duration) - audioBitrate);
    const encoding = new MediaRecorder(stream, { mimeType, videoBitsPerSecond, audioBitsPerSecond: audioBitrate });
    recorder = encoding;
    const chunks: Blob[] = [];
    let totalBytes = 0;

    const recording = new Promise<Blob | null>((resolve, reject) => {
      onVisibilityChange = () => {
        if (document.hidden) reject(new Error("Keep this tab visible while the video is being compressed, then try again."));
      };
      document.addEventListener("visibilitychange", onVisibilityChange);
      if (document.hidden) {
        onVisibilityChange();
        return;
      }
      encoding.ondataavailable = ({ data }) => {
        if (!data.size) return;
        chunks.push(data);
        totalBytes += data.size;
        if (totalBytes >= maxVideoBytes && encoding.state !== "inactive") encoding.stop();
      };
      encoding.onerror = () => reject(new Error("The browser’s video encoder stopped unexpectedly."));
      encoding.onstop = () => {
        if (totalBytes >= maxVideoBytes) resolve(null);
        else if (video.ended && totalBytes) resolve(new Blob(chunks, { type: mimeType.split(";")[0] }));
        else reject(new Error("The browser could not finish encoding the full video."));
      };
      video.onended = () => {
        if (encoding.state !== "inactive") encoding.stop();
      };
      video.onerror = () => reject(new Error("The video could not be played through to the end."));
      video.ontimeupdate = () => onProgress(Math.min(99, Math.floor(video.currentTime / duration * 100)));

      function draw() {
        if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
          drawing?.drawImage(video, 0, 0, canvas.width, canvas.height);
        }
        frameRequest = requestAnimationFrame(draw);
      }
      draw();
      encoding.start(500);
      video.play().catch(() => reject(new Error("This browser blocked playback during compression.")));
    });
    return await withTimeout(recording, (duration + 15) * 1000, "Compression took too long. Try a shorter clip or a lower-resolution export.");
  } finally {
    if (onVisibilityChange) document.removeEventListener("visibilitychange", onVisibilityChange);
    cancelAnimationFrame(frameRequest);
    if (recorder && recorder.state !== "inactive") recorder.stop();
    stream?.getTracks().forEach((track) => track.stop());
    audioOutput?.stream.getTracks().forEach((track) => track.stop());
    source?.disconnect();
    video.pause();
    video.onloadeddata = null;
    video.ontimeupdate = null;
    video.onended = null;
    video.onerror = null;
    video.removeAttribute("src");
    video.load();
  }
}

export async function compressVideo(file: File, url: string, duration: number, onProgress: (percent: number) => void, onRetry: () => void) {
  const mimeType = typeof MediaRecorder !== "undefined" && recordingFormats.find((type) => MediaRecorder.isTypeSupported(type));
  if (!mimeType || typeof AudioContext === "undefined" || !HTMLCanvasElement.prototype.captureStream) {
    throw new Error("This browser can’t compress videos. Try an up-to-date browser or choose a video under 4 MB.");
  }

  const audio = new AudioContext();
  try {
    await withTimeout(audio.resume(), 5_000, "The browser could not start audio processing. Try again with this tab visible.");
    let compressed = await recordVideo(url, duration, mimeType, audio, false, onProgress);
    if (!compressed) {
      onRetry();
      compressed = await recordVideo(url, duration, mimeType, audio, true, onProgress);
    }
    if (!compressed) throw new Error("The compressed video is still over 4 MB. Try a shorter clip or a lower-resolution export.");
    onProgress(100);
    const extension = compressed.type === "video/mp4" ? "mp4" : "webm";
    return new File([compressed], `analysis-${file.name.replace(/\.[^.]+$/, "")}.${extension}`, { type: compressed.type });
  } finally {
    void audio.close().catch(() => {});
  }
}
