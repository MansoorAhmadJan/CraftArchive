"use client";

import { Clock3, Download, ImageOff, ListChecks, Package, PencilLine, ShieldCheck, Wrench } from "lucide-react";
import { formatTimestamp, languages, type Guide, type Language, type Translation } from "@/features/craft-guides/guide";
import { downloadGuide, languageCopy } from "@/features/export/download";

type Props = {
  guide: Guide;
  frames: (string | null)[];
  language: Language;
  editing: boolean;
  onLanguage: (language: Language) => void;
  onEdit: () => void;
  onChange: (guide: Guide) => void;
  onSeek: (seconds: number) => void;
};

export function GuideEditor({ guide, frames, language, editing, onLanguage, onEdit, onChange, onSeek }: Props) {
  const copy = languageCopy[language];
  const lists = [{ key: "tools", icon: Wrench }, { key: "materials", icon: Package }, { key: "safety", icon: ShieldCheck }] as const;
  const changeText = (text: Translation, value: string) => ({ ...text, [language]: value });

  function changeList(key: "tools" | "materials" | "safety", text: string) {
    const lines = text.split("\n");
    const previous = guide[key];
    const empty: Translation = { en: "", ur: "", ps: "" };
    const next = Array.from({ length: Math.max(lines.length, previous.length) }, (_, index) =>
      changeText(previous[index] ?? empty, lines[index] ?? ""));
    onChange({ ...guide, [key]: next });
  }

  return (
    <section className="guide" aria-labelledby="guide-heading">
      <div className="guide-toolbar">
        <div className="guide-label"><ListChecks size={19} /><h2 id="guide-heading">Craft guide</h2></div>
        <div className="guide-actions">
          <button className="button secondary" onClick={onEdit}><PencilLine size={16} />{editing ? "Done editing" : "Edit guide"}</button>
          <button className="button primary" onClick={() => downloadGuide(guide, frames, language)}><Download size={16} />Export guide</button>
        </div>
      </div>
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
            <input aria-label="Craft title" value={guide.title[language]} onChange={(event) => onChange({ ...guide, title: changeText(guide.title, event.target.value) })} />
            <textarea aria-label="Overview" rows={4} value={guide.overview[language]} onChange={(event) => onChange({ ...guide, overview: changeText(guide.overview, event.target.value) })} />
          </div>
        ) : <><h3 className="guide-title">{guide.title[language]}</h3><p className="guide-overview">{guide.overview[language]}</p></>}
        <div className="supply-grid">
          {lists.map(({ key, icon: Icon }) => {
            const entries = guide[key].map((item) => item[language]);
            const visible = entries.filter((item) => item.trim());
            return (
              <section key={key} className={`supply-card ${key}`}>
                <h4><Icon size={18} />{copy[key]}</h4>
                {editing ? (
                  <textarea key={language} aria-label={copy[key]} rows={5} defaultValue={entries.join("\n").trimEnd()} onChange={(event) => changeList(key, event.target.value)} />
                ) : visible.length ? <ul>{visible.map((item, index) => <li key={index}>{item}</li>)}</ul> : <p>{copy.empty}</p>}
              </section>
            );
          })}
        </div>
        <h4 className="method-title">{copy.steps}</h4>
        <ol className="step-list">
          {guide.steps.map((step, index) => (
            <li key={step.timestampSeconds} className="step-card">
              <button className="frame-button" onClick={() => onSeek(step.timestampSeconds)} aria-label={`Jump to ${formatTimestamp(step.timestampSeconds)} in the source video`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {frames[index] ? <img src={frames[index]} alt="" /> : <span className="frame-missing"><ImageOff size={23} />Frame unavailable</span>}
                <span className="timestamp" dir="ltr"><Clock3 size={13} />{formatTimestamp(step.timestampSeconds)}</span>
              </button>
              <div className="step-content">
                <span className="step-number">{new Intl.NumberFormat(language).format(index + 1)}</span>
                {editing ? (
                  <div className="editor-fields">
                    <input aria-label={`Step ${index + 1} title`} value={step.title[language]} onChange={(event) => {
                      const title = changeText(step.title, event.target.value);
                      onChange({ ...guide, steps: guide.steps.map((item, position) => position === index ? { ...item, title } : item) });
                    }} />
                    <textarea aria-label={`Step ${index + 1} instructions`} rows={4} value={step.instruction[language]} onChange={(event) => {
                      const instruction = changeText(step.instruction, event.target.value);
                      onChange({ ...guide, steps: guide.steps.map((item, position) => position === index ? { ...item, instruction } : item) });
                    }} />
                  </div>
                ) : <div><h5>{step.title[language]}</h5><p>{step.instruction[language]}</p></div>}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
