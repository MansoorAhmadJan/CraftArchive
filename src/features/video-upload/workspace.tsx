"use client";

import { AlertCircle, Clapperboard, CloudUpload, Film, LoaderCircle, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatTimestamp, type Guide, type Language } from "@/features/craft-guides/guide";
import { GuideEditor } from "@/features/instruction-editor/editor";
import { extractKeyframes } from "@/features/keyframes/extract";
import { compressVideo } from "./compress";
import { maxVideoBytes, maxVideoSeconds, videoType, videoTypes } from "./limits";
import { requestGuide } from "./request";

type Clip = { file: File; url: string };
type Stage = "idle" | "compressing" | "recompressing" | "uploading" | "analyzing" | "frames";

export function Workspace() {
  const [clip, setClip] = useState<Clip | null>(null);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState("");
  const [previewError, setPreviewError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [stage, setStage] = useState<Stage>("idle");
  const [progress, setProgress] = useState(0);
  const [guide, setGuide] = useState<Guide | null>(null);
  const [frames, setFrames] = useState<(string | null)[]>([]);
  const [language, setLanguage] = useState<Language>("en");
  const [editing, setEditing] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const compressedUpload = useRef<File | null>(null);
  const busy = stage !== "idle";
  const compressing = stage === "compressing" || stage === "recompressing";

  useEffect(() => {
    if (clip) return () => URL.revokeObjectURL(clip.url);
  }, [clip]);

  function choose(file?: File) {
    if (!file || busy) return;
    if (!videoTypes.some((type) => type === videoType(file))) {
      setError("Choose an MP4 or WebM video.");
      return;
    }
    if (!file.size) {
      setError("This video file is empty.");
      return;
    }
    compressedUpload.current = null;
    setError("");
    setPreviewError("");
    setDuration(0);
    setClip({ file, url: URL.createObjectURL(file) });
  }

  function clear() {
    compressedUpload.current = null;
    setClip(null);
    setDuration(0);
    setError("");
    setPreviewError("");
    setGuide(null);
    setFrames([]);
    setLanguage("en");
    setEditing(false);
  }

  async function generate() {
    if (!clip || !duration || busy || previewError) return;
    setError("");
    setProgress(0);
    try {
      if (clip.file.size > maxVideoBytes && !compressedUpload.current) {
        setStage("compressing");
        try {
          compressedUpload.current = await compressVideo(clip.file, clip.url, duration, setProgress, () => {
            setProgress(0);
            setStage("recompressing");
          });
        } catch (cause) {
          const detail = cause instanceof Error ? cause.message : "Try a shorter clip or a lower-resolution export.";
          setError(`Compression failed. ${detail}`);
          return;
        }
      }
      setProgress(0);
      setStage("uploading");
      const generated = await requestGuide(compressedUpload.current ?? clip.file, duration, setProgress, () => setStage("analyzing"));
      setStage("frames");
      setFrames(await extractKeyframes(clip.url, generated.steps.map((step) => step.timestampSeconds)));
      setGuide(generated);
      requestAnimationFrame(() => result.current?.focus());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Analysis failed. Try again.");
    } finally {
      setStage("idle");
    }
  }

  function seek(seconds: number) {
    const video = player.current;
    if (!video || video.readyState < HTMLMediaElement.HAVE_METADATA) return;
    video.pause();
    video.currentTime = seconds;
    video.scrollIntoView({ block: "center" });
    video.focus({ preventScroll: true });
  }

  const status = {
    idle: "",
    compressing: `Compressing video · ${progress}%`,
    recompressing: `Compressing again to fit the upload limit · ${progress}%`,
    uploading: `Uploading video · ${progress}%`,
    analyzing: "Gemini is analyzing your video…",
    frames: "Capturing keyframes from your video…",
  }[stage];

  return (
    <section className="studio shell" id="studio" aria-labelledby="studio-heading">
      <div className={`studio-card${guide ? " has-guide" : ""}`}>
        <div className="studio-heading">
          <div className="studio-icon"><Clapperboard size={22} /></div>
          <div><h2 id="studio-heading">Video studio</h2><p>{guide ? "Use the source clip to review the generated guide." : "Start with a clip that shows the technique clearly."}</p></div>
          {guide && <button className="button secondary new-video" onClick={clear}>New video</button>}
        </div>
        <input ref={input} hidden type="file" accept=".mp4,.webm,video/mp4,video/webm" onChange={(event) => {
          choose(event.target.files?.[0]);
          event.target.value = "";
        }} />
        {!clip ? (
          <div className={`drop-zone${dragging ? " dragging" : ""}`}
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
            onDrop={(event) => { event.preventDefault(); setDragging(false); choose(event.dataTransfer.files[0]); }}>
            <span className="upload-icon"><CloudUpload size={25} /></span>
            <div className="drop-copy"><strong>Drop a craft video here</strong><span id="clip-limits">MP4 or WebM · Up to 60 seconds. Clips over 4 MB are compressed before upload.</span></div>
            <button className="button primary" aria-describedby="clip-limits" type="button" onClick={() => input.current?.click()}>Choose video</button>
          </div>
        ) : (
          <div className="preview">
            <div className="file-row">
              <Film size={19} />
              <strong title={clip.file.name}>{clip.file.name}</strong>
              <span>{(clip.file.size / 1_000_000).toFixed(2)} MB{duration ? ` · ${formatTimestamp(Math.floor(duration))}` : ""}</span>
              {!guide && <button type="button" className="remove-button" aria-label="Remove video" onClick={clear} disabled={busy}><X size={18} /></button>}
            </div>
            <video key={clip.url} ref={player} src={clip.url} controls playsInline preload="metadata" aria-label="Source video preview"
              onLoadedMetadata={(event) => {
                const video = event.currentTarget;
                if (!Number.isFinite(video.duration) || video.duration <= 0 || !video.videoWidth) {
                  setPreviewError("This video has no readable duration or picture. Export it as an MP4 and try again.");
                } else if (video.duration > maxVideoSeconds) {
                  setPreviewError("This video is over 60 seconds. Choose a shorter clip.");
                } else {
                  setDuration(video.duration);
                }
              }}
              onError={() => setPreviewError("This video could not be played. Try an H.264 MP4 or VP8/VP9 WebM.")} />
          </div>
        )}
        {(error || previewError) && <p className="error-message" role="alert"><AlertCircle size={19} />{error || previewError}</p>}
        {clip && !guide && (
          <div className="generate-row">
            <div className="analysis-status" role="status" aria-live="polite">
              {busy ? <><span>{status}</span>{(compressing || stage === "uploading") && <progress max={100} value={progress} aria-label={compressing ? "Video compression progress" : "Video upload progress"} />}</>
                : !duration && !previewError ? "Reading video…" : duration && !previewError
                  ? clip.file.size > maxVideoBytes ? "A smaller copy will be sent to Gemini. Keep this tab visible during compression."
                    : "The video is sent to Gemini for analysis."
                  : null}
            </div>
            <button type="button" className="button primary" onClick={generate} disabled={busy || !duration || !!previewError}>
              {busy ? <LoaderCircle className="spinner" size={18} /> : <Sparkles size={18} />}{busy ? "Working…" : error ? "Retry analysis" : "Generate guide"}
            </button>
          </div>
        )}
      </div>
      {guide && <div ref={result} className="result" tabIndex={-1}>
        <GuideEditor guide={guide} frames={frames} language={language} editing={editing}
          onLanguage={setLanguage} onEdit={() => setEditing(!editing)} onChange={setGuide} onSeek={seek} />
      </div>}
    </section>
  );
}
