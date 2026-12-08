import { attributionParts } from "@/features/craft-guides/attribution";
import { languageCopy } from "@/features/craft-guides/copy";
import { formatTimestamp, guideLists, languages, metadataFields, type Guide, type Language } from "@/features/craft-guides/guide";

export type ExportScope = "current" | "all";

const documentStyles = `
  :root { color-scheme: light; --ink:#30251e; --muted:#625246; --clay:#873c29; --line:#e1d3c3; }
  *, *::before, *::after { box-sizing:border-box; }
  body { margin:0; background:#f8f2e8; color:var(--ink); font:1rem/1.6 system-ui,sans-serif; }
  .masthead, main { max-inline-size:56rem; margin-inline:auto; padding-inline:clamp(1rem,4vw,2.5rem); }
  .masthead { padding-block:1.25rem .8rem; display:flex; flex-wrap:wrap; justify-content:space-between; gap:.5rem 1rem; }
  .brand { font:700 1.25rem Georgia,serif; }
  nav { display:flex; flex-wrap:wrap; gap:.3rem 1rem; }
  a { color:var(--clay); text-underline-offset:.16em; }
  a:focus-visible { outline:2px solid var(--clay); outline-offset:3px; }
  article { margin-block:1rem 1.5rem; padding:clamp(1rem,4vw,2.4rem); background:#fffaf2; border:1px solid var(--line); border-radius:.75rem; }
  article[lang=ur] { font-family:"Noto Nastaliq Urdu","Noto Naskh Arabic","Noto Sans Arabic","Urdu Typesetting","Segoe UI",Tahoma,Arial,sans-serif; line-height:2.15; }
  article[lang=ps] { font-family:"Noto Naskh Arabic","Noto Sans Arabic","Segoe UI",Tahoma,Arial,sans-serif; line-height:1.95; }
  h1,h2,h3 { margin:0; line-height:1.3; }
  article[dir=rtl] :is(h1,h2,h3) { line-height:1.85; }
  h1 { font:500 clamp(2rem,5vw,3.4rem)/1.15 Georgia,serif; overflow-wrap:anywhere; }
  article[dir=rtl] h1 { font-family:inherit; }
  h2 { font-size:1.35rem; }
  h3 { font-size:1.08rem; }
  p { margin:.35em 0 .75em; }
  p,dd,li { overflow-wrap:anywhere; }
  dd,.verbatim { white-space:pre-wrap; }
  .overview { color:var(--muted); font-size:1.08em; }
  .record-section,.supplies,.method { margin-block-start:1.35rem; }
  .record,.supplies { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,12rem),1fr)); gap:.6rem 1rem; margin-block:.6rem 0; }
  dt { font-weight:700; }
  dd { margin:0; }
  article[dir=rtl] .record dd { text-align:right; }
  article[dir=ltr] .record dd { text-align:left; }
  .source a { display:inline-block; max-inline-size:100%; unicode-bidi:isolate; }
  .supplies section { padding:.7rem .85rem; border:1px solid var(--line); border-radius:.45rem; }
  .supplies ul { margin-block:.35rem 0; padding-inline-start:1.3em; }
  .steps { margin-block:.35rem 0; padding-inline-start:0; list-style:none; }
  .supplies p { margin-block-end:0; }
  .tag,.timestamp-inline { color:var(--muted); font-size:.84em; font-weight:500; }
  .tag { display:block; margin-block:.15em; }
  .step { position:relative; padding-block:.8rem; padding-inline-start:2rem; border-block-end:1px solid var(--line); }
  .step-number { position:absolute; inset-inline-start:0; inset-block-start:.8rem; inline-size:1.5rem; color:var(--clay); font-weight:700; text-align:end; }
  .step-lead { margin-block-end:.35rem; }
  .step-heading { display:flex; flex-wrap:wrap; align-items:baseline; gap:.15rem .65rem; }
  .timestamp-inline { font: .85rem/1.5 ui-monospace,monospace; }
  figure { margin:.45rem 0 .65rem; }
  figure img { display:block; inline-size:auto; block-size:auto; max-inline-size:100%; max-block-size:17rem; border-radius:.4rem; }
  .annotation { margin:.45rem 0 0; padding-inline-start:.65rem; border-inline-start:2px solid var(--line); }
  .annotation dd { margin-block-end:.35em; }
  @page {
    size:A4;
    margin:18mm 17mm 19mm;
    @bottom-center {
      content:counter(page);
      color:#625246;
      font:9pt ui-monospace,monospace;
    }
  }
  @media print {
    body { background:white; color:#221c17; font-size:10.5pt; }
    .masthead,main { max-inline-size:none; padding:0; }
    .masthead { padding-block:0 4mm; border-block-end:1px solid var(--line); }
    nav { display:none; }
    article { background:transparent; border:0; border-radius:0; margin:0; padding:4mm 0 0; }
    article[lang=ur] { line-height:2.05; }
    article[lang=ps] { line-height:1.9; }
    article[dir=rtl] :is(h1,h2,h3) { line-height:1.75; }
    article + article { break-before:auto; padding-block-start:6mm; }
    h1 { font-size:26pt; }
    h2 { font-size:15pt; }
    h3 { font-size:11.5pt; }
    h1,h2,h3,dt { break-after:avoid; }
    p,dd,li { orphans:3; widows:3; }
    .record-section,.supplies,.method { margin-block-start:4mm; }
    .record { grid-template-columns:repeat(2,minmax(0,1fr)); gap:2mm 5mm; }
    article[dir=rtl] .record { grid-template-columns:minmax(0,1fr); }
    .supplies { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:2mm 6mm; }
    article[dir=rtl] .supplies { grid-template-columns:minmax(0,1fr); }
    .supplies section { padding:1mm 0; border:0; border-radius:0; border-block-end:1px solid var(--line); }
    .step { padding-block:3mm; padding-inline-start:8mm; break-inside:avoid; }
    .step-number { inset-block-start:3mm; inline-size:6mm; }
    .step-lead:has(figure) { display:block; }
    figure { margin-block:0 2mm; break-after:avoid; }
    .step-heading { break-inside:avoid; break-after:avoid; }
    figure img { inline-size:100%; max-inline-size:105mm; max-block-size:55mm; object-fit:contain; border-radius:0; }
    figure img { margin-inline:auto; }
    .tag,.timestamp-inline { color:#4d4137; }
    a { color:inherit; }
  }
`;

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
}

function attributionHtml(value: string) {
  return attributionParts(value).map((part) => typeof part === "string" ? escapeHtml(part)
    : `<a href="${escapeHtml(part.href)}" dir="ltr" rel="noopener noreferrer">${escapeHtml(part.label)}</a>`).join("");
}

export function buildGuideHtml(guide: Guide, frames: (string | null)[], selected: Language, scope: ExportScope) {
  const exportLanguages = scope === "current" ? [selected] : [selected, ...languages.filter((language) => language !== selected)];
  const sections = exportLanguages.map((language) => {
    const copy = languageCopy[language];
    const listLabels: Partial<Record<(typeof guideLists)[number], string>> = {
      mistakes: copy.advice, safety: copy.safetyAdvice, safetyEvidence: copy.observed,
    };
    const metadata = metadataFields.filter((key) => guide.metadata[key].trim()).map((key) => {
      const source = key === "sourceAttribution";
      return `<div><dt>${copy[key]}</dt><dd dir="auto"${source ? ' class="source"' : ""}>${source ? attributionHtml(guide.metadata[key]) : escapeHtml(guide.metadata[key])}</dd></div>`;
    }).join("");
    const lists = guideLists.map((key) => {
      const items = (guide[key] ?? []).map((item) => item[language]).filter((item) => item.trim());
      const label = listLabels[key];
      return `<section><h3>${copy[key]}</h3>${label ? `<small class="tag">${label}</small>` : ""}
${items.length ? `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>` : `<p>${copy.empty}</p>`}</section>`;
    }).join("");
    const steps = guide.steps.map((step, index) => {
      const frame = frames[index];
      const thumbnail = frame && /^data:image\/jpeg;base64,[\w+/=]+$/.test(frame)
        ? `<figure><img src="${frame}" alt="${escapeHtml(step.title[language])}"></figure>` : "";
      const stepNumber = new Intl.NumberFormat(language).format(index + 1);
      return `<li class="step"><span class="step-number" aria-hidden="true">${stepNumber}.</span><div class="step-lead">
${thumbnail}<div class="step-copy"><div class="step-heading"><h3>${escapeHtml(step.title[language])}</h3><bdi dir="ltr" class="timestamp-inline">${formatTimestamp(step.timestampSeconds)}</bdi></div>
<p class="verbatim"><strong>${copy[step.basis]}</strong> ${escapeHtml(step.instruction[language])}</p>
<dl class="annotation"><dt>${copy.evidence}</dt><dd>${escapeHtml(step.evidence[language])}</dd>
<dt>${copy.why} · ${copy.inferred}</dt><dd>${escapeHtml(step.why[language])}</dd></dl></div></div></li>`;
    }).join("");
    return `<article id="${language}" lang="${language}" dir="${language === "en" ? "ltr" : "rtl"}">
<h1>${escapeHtml(guide.title[language])}</h1><p class="overview verbatim">${escapeHtml(guide.overview[language])}</p>
<section class="record-section"><h2>${copy.metadata}</h2><dl class="record"><div><dt>${copy.reviewStatus}</dt><dd>${copy[guide.metadata.reviewStatus]}</dd></div>${metadata}</dl></section>
<div class="supplies">${lists}</div><section class="method"><h2>${copy.steps}</h2><ol class="steps">${steps}</ol></section></article>`;
  }).join("");
  const navigation = scope === "all"
    ? `<nav aria-label="Guide languages" lang="en">${languages.map((language) => `<a href="#${language}" lang="${language}">${languageCopy[language].name}</a>`).join("")}</nav>`
    : "";
  return `<!doctype html><html lang="${selected}" dir="${selected === "en" ? "ltr" : "rtl"}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(guide.title[selected])} | CraftArchive</title><style>${documentStyles}</style></head>
<body><header class="masthead"><strong class="brand" lang="en">CraftArchive</strong>${navigation}</header><main>${sections}</main></body></html>`;
}

export function downloadGuide(guide: Guide, frames: (string | null)[], selected: Language, scope: ExportScope) {
  const url = URL.createObjectURL(new Blob([buildGuideHtml(guide, frames, selected, scope)], { type: "text/html;charset=utf-8" }));
  const link = document.createElement("a");
  const slug = guide.title.en.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 64);
  link.href = url;
  link.download = `${slug || "craftarchive-guide"}.html`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function printGuide(guide: Guide, frames: (string | null)[], selected: Language, scope: ExportScope) {
  const preview = window.open("", "_blank");
  if (!preview) return false;
  preview.opener = null;
  preview.document.open();
  preview.document.write(buildGuideHtml(guide, frames, selected, scope));
  preview.document.close();
  const ready = [preview.document.fonts.ready, ...Array.from(preview.document.images, (image) => image.decode())];
  void Promise.allSettled(ready).then(() => {
    if (preview.closed) return;
    preview.focus();
    preview.print();
  });
  return true;
}
