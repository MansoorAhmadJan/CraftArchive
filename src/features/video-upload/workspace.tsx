"use client";

import { AlertCircle, Clapperboard, CloudUpload, Film, LoaderCircle, Play, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatTimestamp, type Guide, type Language } from "@/features/craft-guides/guide";
import { GuideEditor } from "@/features/instruction-editor/editor";
import { extractKeyframes } from "@/features/keyframes/extract";
import { Library } from "@/features/library/library";
import { deleteGuide, listGuides, readGuide, saveGuide, type LibraryEntry, type LibrarySummary } from "@/features/library/storage";
import { compressVideo } from "./compress";
import { maxVideoBytes, maxVideoSeconds, videoType, videoTypes } from "./limits";
import { requestGuide } from "./request";

type Clip = { file: File; url: string; sample: boolean };
type Stage = "idle" | "sample" | "compressing" | "recompressing" | "uploading" | "analyzing" | "frames";
const sampleSource = "https://www.pexels.com/video/a-person-is-making-a-pottery-wheel-with-their-hands-15875085/";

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
  const [entries, setEntries] = useState<LibrarySummary[]>([]);
  const [saved, setSaved] = useState<LibraryEntry | null>(null);
  const [libraryLoading, setLibraryLoading] = useState(true);
  const [libraryBusy, setLibraryBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [libraryError, setLibraryError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const compressedUpload = useRef<File | null>(null);
  const busy = stage !== "idle";
  const dirty = !!guide && saved?.guide !== guide;
  const compressing = stage === "compressing" || stage === "recompressing";

  useEffect(() => {
    if (clip) return () => URL.revokeObjectURL(clip.url);
  }, [clip]);

  useEffect(() => {
    let active = true;
    void listGuides().then((items) => {
      if (active) setEntries(items);
    }).catch(() => {
      if (active) setLibraryError("The local library could not open. Check that browser storage is available and reload.");
    }).finally(() => {
      if (active) setLibraryLoading(false);
    });
    return () => { active = false; };
  }, []);

  function choose(file?: File, sample = false) {
    if (!file || libraryBusy || (busy && !sample)) return;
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
    setClip({ file, url: URL.createObjectURL(file), sample });
  }

  async function loadSample() {
    if (busy || libraryBusy) return;
    setStage("sample");
    setError("");
    try {
      const response = await fetch("/sample-pottery.mp4", { signal: AbortSignal.timeout(15_000) });
      if (!response.ok) throw new Error("Sample unavailable");
      choose(new File([await response.blob()], "Pottery sample.mp4", { type: "video/mp4" }), true);
    } catch {
      setError("The sample could not be loaded. Try again or choose a video.");
    } finally {
      setStage("idle");
    }
  }

  function resetStudio() {
    compressedUpload.current = null;
    setClip(null);
    setDuration(0);
    setError("");
    setPreviewError("");
    setGuide(null);
    setSaved(null);
    setSaveMessage("");
    setFrames([]);
    setLanguage("en");
    setEditing(false);
  }

  function clear() {
    if (!dirty || window.confirm("Discard the changes that have not been saved to the library?")) resetStudio();
  }

  function changeGuide(next: Guide) {
    if (guide?.metadata.reviewStatus === "reviewed" && next.metadata.reviewStatus === "reviewed") {
      next = { ...next, metadata: { ...next.metadata, reviewStatus: "draft" } };
    }
    setSaveMessage("");
    setGuide(next);
  }

  async function saveToLibrary() {
    if (!guide || !dirty || libraryBusy) return;
    setSaving(true);
    setLibraryBusy(true);
    setSaveMessage("");
    setLibraryError("");
    try {
      const { entry, summary } = await saveGuide(guide, frames, saved ?? undefined);
      setSaved(entry);
      setEntries((items) => [summary, ...items.filter((item) => item.id !== entry.id)]);
      setSaveMessage("Guide and keyframes saved to this browser.");
    } catch {
      setSaveMessage("The guide could not be saved. Check browser storage, reopen the saved version, or export your edits.");
    } finally {
      setSaving(false);
      setLibraryBusy(false);
    }
  }

  async function openFromLibrary(summary: LibrarySummary) {
    if (busy || libraryBusy || (dirty && !window.confirm("Open the saved guide and discard unsaved changes?"))) return;
    setLibraryBusy(true);
    setLibraryError("");
    try {
      const entry = await readGuide(summary.id);
      if (!entry) {
        setEntries((items) => items.filter((item) => item.id !== summary.id));
        throw new Error("Guide missing");
      }
      resetStudio();
      setGuide(entry.guide);
      setFrames(entry.frames);
      setSaved(entry);
      requestAnimationFrame(() => result.current?.focus());
    } catch {
      setLibraryError("That guide could not be opened. Reload the library and try again.");
    } finally {
      setLibraryBusy(false);
    }
  }

  async function removeFromLibrary(summary: LibrarySummary) {
    if (busy || libraryBusy) return;
    const deletingCurrent = saved?.id === summary.id;
    const message = deletingCurrent && dirty ? "Delete this saved guide, its keyframes, and the current unsaved changes?" : "Delete this saved guide and its keyframes?";
    if (!window.confirm(message)) return;
    setLibraryBusy(true);
    setLibraryError("");
    try {
      await deleteGuide(summary.id);
      setEntries((items) => items.filter((item) => item.id !== summary.id));
      if (deletingCurrent) resetStudio();
    } catch {
      setLibraryError("The guide could not be deleted. Try again.");
    } finally {
      setLibraryBusy(false);
    }
  }

  async function generate() {
    if (!clip || !duration || busy || libraryBusy || previewError) return;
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
      setGuide(clip.sample ? {
        ...generated,
        metadata: { ...generated.metadata, sourceAttribution: `Pottery video by khanhhoangminh on Pexels. ${sampleSource}` },
      } : generated);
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
    sample: "Loading the pottery sample…",
    compressing: `Compressing video · ${progress}%`,
    recompressing: `Compressing again to fit the upload limit · ${progress}%`,
    uploading: `Uploading video · ${progress}%`,
    analyzing: "Gemini is analyzing your video…",
    frames: "Capturing keyframes from your video…",
  }[stage];

  return (
    <>
    <section className="studio shell" id="studio" aria-labelledby="studio-heading">
      <div className={`studio-card${guide ? " has-guide" : ""}`}>
        <div className="studio-heading">
          <div className="studio-icon"><Clapperboard size={22} /></div>
          <div><h2 id="studio-heading">Video studio</h2><p>{guide ? clip ? "Use the source clip to review the generated guide." : "Viewing an archived guide and its saved keyframes." : "Start with a clip that shows the technique clearly."}</p></div>
          {guide && <button className="button secondary new-video" onClick={clear} disabled={libraryBusy}>New video</button>}
        </div>
        <input ref={input} hidden type="file" accept=".mp4,.webm,video/mp4,video/webm" onChange={(event) => {
          choose(event.target.files?.[0]);
          event.target.value = "";
        }} />
        {!clip && !guide && <>
          <div className={`drop-zone${dragging ? " dragging" : ""}`}
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
            onDrop={(event) => { event.preventDefault(); setDragging(false); choose(event.dataTransfer.files[0]); }}>
            <span className="upload-icon"><CloudUpload size={25} /></span>
            <div className="drop-copy"><strong>Drop a craft video here</strong><span id="clip-limits">MP4 or WebM · Up to 60 seconds. Clips over 4 MB are compressed before upload.</span></div>
            <button className="button primary" aria-describedby="clip-limits" type="button" disabled={busy || libraryBusy} onClick={() => input.current?.click()}>Choose video</button>
          </div>
          <div className="sample-row">
            <button className="button secondary" type="button" onClick={loadSample} disabled={busy || libraryBusy}><Play size={16} />Try the pottery sample</button>
            <p>Watch a potter shape clay on a spinning wheel. <a href={sampleSource}>Video by khanhhoangminh on Pexels</a>.</p>
            {stage === "sample" && <p role="status">{status}</p>}
          </div>
        </>}
        {clip && (
          <div className="preview">
            <div className="file-row">
              <Film size={19} />
              <strong title={clip.file.name}>{clip.file.name}</strong>
              <span>{(clip.file.size / 1_000_000).toFixed(2)} MB{duration ? ` · ${formatTimestamp(Math.floor(duration))}` : ""}</span>
              {!guide && <button type="button" className="remove-button" aria-label="Remove video" onClick={clear} disabled={busy || libraryBusy}><X size={18} /></button>}
            </div>
            <video key={clip.url} ref={player} src={clip.url} controls playsInline preload="metadata" aria-label={clip.sample ? "Pottery sample video" : "Source video preview"} aria-describedby={clip.sample ? "sample-description" : undefined}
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
              onError={() => setPreviewError("This video could not be played. Try an H.264 MP4 or VP8/VP9 WebM.")}>
              {clip.sample && <track kind="descriptions" src="/sample-pottery.vtt" srcLang="en" label="English visual descriptions" />}
            </video>
            {clip.sample && <p className="sample-credit" id="sample-description">A potter spins a wheel by foot while steadying and shaping a clay vessel by hand. <a href={sampleSource}>Footage by khanhhoangminh on Pexels</a>.</p>}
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
            <button type="button" className="button primary" onClick={generate} disabled={busy || libraryBusy || !duration || !!previewError}>
              {busy ? <LoaderCircle className="spinner" size={18} /> : <Sparkles size={18} />}{busy ? "Working…" : error ? "Retry analysis" : "Generate guide"}
            </button>
          </div>
        )}
      </div>
      {guide && <div ref={result} className="result" tabIndex={-1}>
        <GuideEditor guide={guide} frames={frames} language={language} editing={editing}
          saved={!dirty} saving={saving} onSave={saveToLibrary}
          onLanguage={setLanguage} onEdit={() => setEditing(!editing)} onChange={changeGuide} onSeek={clip ? seek : undefined} />
        {saveMessage && <p role="status" className="archive-status">{saveMessage}</p>}
      </div>}
    </section>
    <Library entries={entries} loading={libraryLoading} busy={busy || libraryBusy} error={libraryError} onOpen={openFromLibrary} onDelete={removeFromLibrary} />
    </>
  );
}
