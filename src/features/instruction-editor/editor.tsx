"use client";

import { Clock3, Download, Eye, ImageOff, ListChecks, Package, PencilLine, Play, Printer, Save, ShieldCheck, Square, TriangleAlert, Volume2, Wrench } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { attributionParts } from "@/features/craft-guides/attribution";
import { languageCopy } from "@/features/craft-guides/copy";
import { formatTimestamp, guideLists, languages, metadataFields, type Guide, type GuideStep, type Language, type Translation } from "@/features/craft-guides/guide";
import { downloadGuide, printGuide, type ExportScope } from "@/features/export/download";
import { useStepNarration } from "./use-step-narration";

type Props = {
  guide: Guide;
  frames: (string | null)[];
  language: Language;
  editing: boolean;
  saved: boolean;
  saving: boolean;
  onLanguage: (language: Language) => void;
  onEdit: () => void;
  onChange: (guide: Guide) => void;
  onSave: () => void;
  onSeek?: (seconds: number) => void;
};

const listIcons = { tools: Wrench, materials: Package, safety: ShieldCheck, safetyEvidence: Eye, mistakes: TriangleAlert, gaps: Eye };
const stepTextFields = ["title", "instruction", "evidence", "why"] as const;

export function GuideEditor({ guide, frames, language, editing, saved, saving, onLanguage, onEdit, onChange, onSave, onSeek }: Props) {
  const [printError, setPrintError] = useState(false);
  const [exportScope, setExportScope] = useState<ExportScope>("current");
  const narration = useStepNarration(guide, language, editing);
  const copy = languageCopy[language];
  const changeText = (text: Translation, value: string) => ({ ...text, [language]: value });
  const activeCard = useRef<HTMLLIElement>(null);
  const playbackKind = narration.status?.kind;
  const playing = playbackKind === "playing" || playbackKind === "loadingVoice";
  const activeIndex = playing ? narration.status?.index : undefined;
  const followingGuide = playing && narration.status?.wholeGuide;
  const hasInstructions = guide.steps.some((step) => step.instruction[language].trim());

  useEffect(() => {
    if (followingGuide && activeIndex !== undefined) activeCard.current?.scrollIntoView({ block: "nearest" });
  }, [followingGuide, activeIndex]);

  function changeList(key: (typeof guideLists)[number], text: string) {
    const lines = text.split("\n");
    const previous = guide[key] ?? [];
    const empty: Translation = { en: "", ur: "", ps: "" };
    const next = Array.from({ length: Math.max(lines.length, previous.length) }, (_, index) =>
      changeText(previous[index] ?? empty, lines[index] ?? ""));
    onChange({ ...guide, [key]: next });
  }

  function changeStep(index: number, fields: Partial<GuideStep>) {
    onChange({ ...guide, steps: guide.steps.map((step, position) => position === index ? { ...step, ...fields } : step) });
  }

  return (
    <section className="guide" aria-labelledby="guide-heading">
      <div className="guide-toolbar">
        <div className="guide-label"><ListChecks size={19} /><h2 id="guide-heading">Craft guide</h2></div>
        <div className="guide-actions">
          <button className="button secondary" onClick={onEdit}><PencilLine size={16} />{editing ? "Done editing" : "Edit guide"}</button>
          <label className="export-scope">Export scope
            <select value={exportScope} onChange={(event) => setExportScope(event.currentTarget.value === "all" ? "all" : "current")}>
              <option value="current">Current language</option>
              <option value="all">All three languages</option>
            </select>
          </label>
          <button className="button secondary" onClick={() => downloadGuide(guide, frames, language, exportScope)}><Download size={16} />Export HTML</button>
          <button className="button secondary" onClick={() => setPrintError(!printGuide(guide, frames, language, exportScope))}><Printer size={16} />Print / Save PDF</button>
          <button className="button primary" onClick={onSave} disabled={saving || saved}><Save size={16} />{saving ? "Saving…" : saved ? "Saved" : "Save to library"}</button>
        </div>
      </div>
      {printError && <p className="error-message" role="alert">Allow pop-ups for CraftArchive, or print from the downloaded HTML guide.</p>}
      <div className="language-switch" role="group" aria-label="Guide language">
        {languages.map((item) => (
          <button key={item} type="button" lang={item} aria-pressed={language === item} onClick={() => onLanguage(item)}>
            {languageCopy[item].name}
          </button>
        ))}
      </div>
      <div className="guide-content" lang={language} dir={language === "en" ? "ltr" : "rtl"}>
        {editing ? (
          <div className="editor-fields">
            <input aria-label={copy.title} value={guide.title[language]} onChange={(event) => onChange({ ...guide, title: changeText(guide.title, event.target.value) })} />
            <textarea aria-label={copy.overview} rows={4} value={guide.overview[language]} onChange={(event) => onChange({ ...guide, overview: changeText(guide.overview, event.target.value) })} />
          </div>
        ) : <><h3 className="guide-title">{guide.title[language]}</h3><p className="guide-overview">{guide.overview[language]}</p></>}
        <section className="record-card" aria-labelledby="record-heading">
          <div className="record-heading"><h4 id="record-heading">{copy.metadata}</h4><span className="evidence-tag">{copy[guide.metadata.reviewStatus]}</span></div>
          {editing ? (
            <div className="record-grid editor-fields">
              {metadataFields.map((field) => {
                const props = {
                  value: guide.metadata[field],
                  dir: "auto",
                  onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange({ ...guide, metadata: { ...guide.metadata, [field]: event.target.value } }),
                };
                return <label key={field}><span>{copy[field]}</span>{field === "culturalContext" || field === "sourceAttribution" ? <textarea rows={3} {...props} /> : <input {...props} />}</label>;
              })}
              <label><span>{copy.reviewStatus}</span>
                <select value={guide.metadata.reviewStatus} onChange={(event) => onChange({ ...guide, metadata: { ...guide.metadata, reviewStatus: event.target.value === "reviewed" ? "reviewed" : "draft" } })}>
                  <option value="draft">{copy.draft}</option><option value="reviewed">{copy.reviewed}</option>
                </select>
              </label>
            </div>
          ) : (
            <dl className="record-grid">
              {metadataFields.map((field) => (
                <div key={field}><dt>{copy[field]}</dt>
                  <dd dir="auto" className={field === "sourceAttribution" ? "source-attribution" : undefined}>
                    {field === "sourceAttribution" && guide.metadata[field].trim()
                      ? attributionParts(guide.metadata[field]).map((part, index) => typeof part === "string" ? part : (
                        <a key={index} href={part.href} title={part.href} target="_blank" rel="noopener noreferrer" dir="ltr">{part.label}</a>
                      ))
                      : guide.metadata[field].trim() || copy.empty}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </section>
        <div className="supply-grid">
          {guideLists.map((key) => {
            const Icon = listIcons[key];
            const entries = (guide[key] ?? []).map((item) => item[language]);
            const visible = entries.filter((item) => item.trim());
            return (
              <section key={key} className={`supply-card ${key}`}>
                <h4><Icon size={18} />{copy[key]}</h4>
                {key === "mistakes" && <span className="evidence-tag">{copy.advice}</span>}
                {key === "safety" && <span className="evidence-tag">{copy.safetyAdvice}</span>}
                {key === "safetyEvidence" && <span className="evidence-tag">{copy.observed}</span>}
                {editing ? (
                  <textarea key={language} aria-label={copy[key]} rows={5} defaultValue={entries.join("\n").trimEnd()} onChange={(event) => changeList(key, event.target.value)} />
                ) : visible.length ? <ul>{visible.map((item, index) => <li key={index}>{item}</li>)}</ul> : <p>{copy.empty}</p>}
              </section>
            );
          })}
        </div>
        <h4 className="method-title">{copy.steps}</h4>
        {!editing && hasInstructions && (
          <div className="guide-playback">
            <button type="button" className="button secondary" onClick={() => followingGuide ? narration.stop() : narration.play(0, true)}>
              {followingGuide ? <Square size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
              {followingGuide ? copy.stopGuide : copy.playGuide}
            </button>
            {followingGuide && activeIndex !== undefined && (
              <span>{copy.step} {new Intl.NumberFormat(language).format(activeIndex + 1)} / {new Intl.NumberFormat(language).format(guide.steps.length)}</span>
            )}
            {language !== "en" && <small>{copy.onlineVoiceNotice}</small>}
          </div>
        )}
        <ol className="step-list">
          {guide.steps.map((step, index) => {
            const stamp = formatTimestamp(step.timestampSeconds);
            const stepNumber = new Intl.NumberFormat(language).format(index + 1);
            const narrationKind = narration.status?.index === index ? narration.status.kind : null;
            const isPlaying = activeIndex === index;
            const narrationLabel = isPlaying ? copy.stopListening : copy.listenToStep;
            const frame = <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {frames[index] ? <img src={frames[index]} alt={onSeek ? "" : step.title[language]} /> : <span className="frame-missing"><ImageOff size={23} />{copy.missingFrame}</span>}
              <span className="timestamp" dir="ltr"><Clock3 size={13} />{stamp}</span>
            </>;
            return (
              <li key={step.timestampSeconds} className="step-card" aria-current={isPlaying ? "step" : undefined}
                ref={isPlaying ? activeCard : undefined}>
                {onSeek
                  ? <button className="frame-button" onClick={() => onSeek(step.timestampSeconds)} aria-label={`Jump to ${stamp} in the source video`}>{frame}</button>
                  : <div className="frame-button">{frame}</div>}
                <div className="step-content">
                  <span className="step-number">{stepNumber}</span>
                  {editing ? (
                    <div className="editor-fields">
                      {stepTextFields.map((key) => {
                        const label = key === "title" ? copy.stepTitle : copy[key];
                        const props = {
                          value: step[key][language],
                          onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => changeStep(index, { [key]: changeText(step[key], event.target.value) }),
                        };
                        return <label key={key}><span>{label}</span>{key === "title" ? <input aria-label={`${copy.step} ${stepNumber} ${label.toLowerCase()}`} {...props} />
                          : <textarea aria-label={`${copy.step} ${stepNumber} ${label.toLowerCase()}`} rows={3} {...props} />}</label>;
                      })}
                      <label><span>{copy.basis}</span><select value={step.basis} onChange={(event) => changeStep(index, { basis: event.target.value === "inferred" ? "inferred" : "observed" })}>
                        <option value="observed">{copy.observed}</option><option value="inferred">{copy.inferred}</option>
                      </select></label>
                    </div>
                  ) : <div className="step-details"><span className="evidence-tag">{copy[step.basis]}</span><h5>{step.title[language]}</h5><p>{step.instruction[language]}</p>
                    {step.instruction[language].trim() && (
                      <button type="button" className="button secondary" onClick={() => narration.play(index)}
                        aria-label={`${narrationLabel} (${copy.step} ${stepNumber})`}>
                        {isPlaying ? <Square size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}{narrationLabel}
                      </button>
                    )}
                    <div role="status">{narrationKind && narrationKind !== "playing" ? copy[narrationKind] : null}</div>
                    <dl className="step-evidence"><dt>{copy.evidence}</dt><dd>{step.evidence[language]}</dd><dt>{copy.why} · {copy.inferred}</dt><dd>{step.why[language]}</dd></dl>
                  </div>}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
