import { formatTimestamp, languages, type Guide, type Language } from "@/features/craft-guides/guide";

export const languageCopy = {
  en: { name: "English", tools: "Tools", materials: "Materials", safety: "Safety precautions", steps: "Method", empty: "None identified" },
  ur: { name: "اردو", tools: "اوزار", materials: "مواد", safety: "حفاظتی احتیاطیں", steps: "طریقہ", empty: "کچھ درج نہیں" },
  ps: { name: "پښتو", tools: "وسایل", materials: "توکي", safety: "د خوندیتوب احتیاطونه", steps: "کړنلاره", empty: "څه نه دي ثبت شوي" },
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
}

export function downloadGuide(guide: Guide, frames: (string | null)[], selected: Language) {
  const sections = [selected, ...languages.filter((language) => language !== selected)].map((language) => {
    const copy = languageCopy[language];
    const lists = (["tools", "materials", "safety"] as const).map((key) => {
      const items = guide[key].map((item) => item[language]).filter((item) => item.trim());
      return `<section><h3>${copy[key]}</h3>${items.length ? `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>` : `<p>${copy.empty}</p>`}</section>`;
    }).join("");
    const steps = guide.steps.map((step, index) => {
      const frame = frames[index];
      const thumbnail = frame && /^data:image\/jpeg;base64,[\w+/=]+$/.test(frame)
        ? `<img src="${frame}" alt="${escapeHtml(step.title[language])}">` : "";
      return `<li><h3>${escapeHtml(step.title[language])} <small dir="ltr">${formatTimestamp(step.timestampSeconds)}</small></h3>${thumbnail}<p>${escapeHtml(step.instruction[language])}</p></li>`;
    }).join("");
    return `<article id="${language}" lang="${language}" dir="${language === "en" ? "ltr" : "rtl"}"><h1>${escapeHtml(guide.title[language])}</h1><p>${escapeHtml(guide.overview[language])}</p><div class="supplies">${lists}</div><h2>${copy.steps}</h2><ol>${steps}</ol></article>`;
  }).join("");
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(guide.title[selected])} | CraftArchive</title>
<style>body{background:#f6efe4;color:#2c2119;font:1.05rem/1.65 system-ui;margin:0 auto;max-width:54rem;padding:2rem}nav{display:flex;gap:1rem;flex-wrap:wrap}nav a{color:#8a3e2c}article{border-top:1px solid #cdb9a6;margin-top:2rem;padding-top:1rem}h1,h2,h3{line-height:1.25}h1{font-family:Georgia,serif;font-size:2.6rem}p,li{white-space:pre-wrap}img{display:block;max-width:100%;max-height:24rem;border-radius:.6rem}small{font: .9rem monospace;color:#655244}.supplies{display:grid;grid-template-columns:repeat(auto-fit,minmax(11rem,1fr));gap:1rem}li{break-inside:avoid}li p{margin-block-start:.5rem}@media print{body{background:white;padding:0}nav{display:none}article+article{break-before:page}}</style>
<header><strong>CraftArchive</strong><nav aria-label="Guide languages">${languages.map((language) => `<a href="#${language}" lang="${language}">${languageCopy[language].name}</a>`).join("")}</nav></header><main>${sections}</main></html>`;
  const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
  const link = document.createElement("a");
  const slug = guide.title.en.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 64);
  link.href = url;
  link.download = `${slug || "craftarchive-guide"}.html`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
