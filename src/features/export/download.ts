import { formatTimestamp, guideLists, languages, metadataFields, type Guide, type Language } from "@/features/craft-guides/guide";
import { languageCopy } from "@/features/craft-guides/copy";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
}

function buildGuideHtml(guide: Guide, frames: (string | null)[], selected: Language) {
  const sections = [selected, ...languages.filter((language) => language !== selected)].map((language) => {
    const copy = languageCopy[language];
    const metadata = metadataFields.filter((key) => guide.metadata[key].trim()).map((key) =>
      `<div><dt>${copy[key]}</dt><dd dir="auto">${escapeHtml(guide.metadata[key])}</dd></div>`).join("");
    const lists = guideLists.map((key) => {
      const items = guide[key].map((item) => item[language]).filter((item) => item.trim());
      const advice = key === "mistakes" || key === "safety" ? ` <small>${copy.advice}</small>` : "";
      return `<section><h3>${copy[key]}${advice}</h3>${items.length ? `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>` : `<p>${copy.empty}</p>`}</section>`;
    }).join("");
    const steps = guide.steps.map((step, index) => {
      const frame = frames[index];
      const thumbnail = frame && /^data:image\/jpeg;base64,[\w+/=]+$/.test(frame)
        ? `<img src="${frame}" alt="${escapeHtml(step.title[language])}">` : "";
      return `<li><h3>${escapeHtml(step.title[language])} <bdi class="timestamp-inline">${formatTimestamp(step.timestampSeconds)}</bdi></h3>
${thumbnail}<p><strong>${copy[step.basis]}</strong> ${escapeHtml(step.instruction[language])}</p>
<p><strong>${copy.evidence}</strong> ${escapeHtml(step.evidence[language])}</p>
<p><strong>${copy.why} · ${copy.inferred}</strong> ${escapeHtml(step.why[language])}</p></li>`;
    }).join("");
    return `<article id="${language}" lang="${language}" dir="${language === "en" ? "ltr" : "rtl"}"><h1>${escapeHtml(guide.title[language])}</h1><p>${escapeHtml(guide.overview[language])}</p>
<section><h2>${copy.metadata}</h2><dl><div><dt>${copy.reviewStatus}</dt><dd>${copy[guide.metadata.reviewStatus]}</dd></div>${metadata}</dl></section>
<div class="supplies">${lists}</div><h2>${copy.steps}</h2><ol>${steps}</ol></article>`;
  }).join("");
  return `<!doctype html><html lang="${selected}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(guide.title[selected])} | CraftArchive</title>
<style>body{background:#f6efe4;color:#2c2119;font:1.05rem/1.55 system-ui;margin:0 auto;max-width:54rem;padding:2rem}nav{display:flex;gap:1rem;flex-wrap:wrap}nav a{color:#8a3e2c}article{border-top:1px solid #cdb9a6;margin-top:2rem;padding-top:1rem}h1,h2,h3{line-height:1.25;break-after:avoid}h1{font-family:Georgia,serif;font-size:2.6rem}article[dir=rtl] h1{font-family:system-ui}p,li,dd{white-space:pre-wrap;overflow-wrap:anywhere}img{display:block;max-width:100%;max-height:20rem;border-radius:.6rem}.timestamp-inline{font:.9rem monospace}small,.timestamp-inline{color:#655244}.supplies,dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(11rem,1fr));gap:.7rem 1rem}dd{margin:0}dt{font-weight:700}li img,dl>div,.supplies>section{break-inside:avoid}li p{margin-block:.45rem}@page{margin:15mm}@media print{body{background:white;padding:0;max-width:none;font-size:10.5pt}nav{display:none}article{border:0;margin:0;padding:0}article+article{break-before:page}img{max-height:65mm}h1{font-size:24pt}}</style></head>
<body><header><strong>CraftArchive</strong><nav aria-label="Guide languages">${languages.map((language) => `<a href="#${language}" lang="${language}">${languageCopy[language].name}</a>`).join("")}</nav></header><main>${sections}</main></body></html>`;
}

export function downloadGuide(guide: Guide, frames: (string | null)[], selected: Language) {
  const url = URL.createObjectURL(new Blob([buildGuideHtml(guide, frames, selected)], { type: "text/html;charset=utf-8" }));
  const link = document.createElement("a");
  const slug = guide.title.en.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 64);
  link.href = url;
  link.download = `${slug || "craftarchive-guide"}.html`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function printGuide(guide: Guide, frames: (string | null)[], selected: Language) {
  const preview = window.open("", "_blank");
  if (!preview) return false;
  preview.opener = null;
  preview.document.open();
  preview.document.write(buildGuideHtml(guide, frames, selected));
  preview.document.close();
  void Promise.allSettled(Array.from(preview.document.images, (image) => image.decode())).then(() => {
    if (preview.closed) return;
    preview.focus();
    preview.print();
  });
  return true;
}
