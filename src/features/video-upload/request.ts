import type { Guide } from "@/features/craft-guides/guide";
import { videoType } from "./limits";

export function requestGuide(file: File, duration: number, onProgress: (progress: number) => void, onUploaded: () => void) {
  return new Promise<Guide>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/analyze");
    xhr.responseType = "json";
    xhr.timeout = 125_000;
    xhr.setRequestHeader("content-type", videoType(file));
    xhr.setRequestHeader("x-video-duration", String(duration));
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round(100 * event.loaded / event.total));
    };
    xhr.upload.onload = onUploaded;
    xhr.onerror = () => reject(new Error("The upload lost its connection. Check your connection and try again."));
    xhr.ontimeout = () => reject(new Error("Analysis took too long. Try again with a shorter clip."));
    xhr.onload = () => {
      if (xhr.status === 200 && xhr.response?.guide) {
        resolve(xhr.response.guide);
        return;
      }
      const message = typeof xhr.response?.error === "string" ? xhr.response.error : null;
      if (xhr.status === 413) {
        reject(new Error(message ?? "This clip exceeds the upload limit. Choose a smaller file."));
      } else if (xhr.status === 429) {
        reject(new Error(message ?? "Too many analysis requests. Wait a minute and try again."));
      } else if (xhr.status === 504) {
        reject(new Error(message ?? "Analysis took too long. Try again with a shorter clip."));
      } else {
        reject(new Error(message ?? "Analysis failed. Try again in a moment."));
      }
    };
    xhr.send(file);
  });
}
