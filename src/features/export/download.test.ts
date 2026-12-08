import { describe, expect, it } from "vitest";
import { languageCopy } from "@/features/craft-guides/copy";
import { languages, type Guide, type Language, type Translation } from "@/features/craft-guides/guide";
import { buildGuideHtml } from "./download";

const translated = (value: string): Translation => ({
  en: `${value} en`,
  ur: `${value} ur`,
  ps: `${value} ps`,
});

function makeGuide(stepCount = 3): Guide {
  const steps = Array.from({ length: stepCount }, (_, index) => ({
    timestampSeconds: index * 1.25,
    title: translated(`step ${index + 1} title`),
    instruction: translated(`step ${index + 1} instruction`),
    basis: index % 2 === 0 ? "observed" as const : "inferred" as const,
    evidence: translated(`step ${index + 1} evidence`),
    why: translated(`step ${index + 1} rationale`),
  }));
  return {
    title: translated("guide title"),
    overview: translated("guide overview"),
    tools: [translated("tool")],
    materials: [translated("material")],
    safety: [translated("safety advice")],
    safetyEvidence: [translated("observed safety measure")],
    mistakes: [],
    gaps: [],
    steps,
    metadata: {
      artisan: "Archive artisan",
      region: "Archive region",
      tradition: "Archive tradition",
      culturalContext: "Archive context",
      sourceAttribution: "Archive source",
      reviewStatus: "reviewed",
    },
  };
}

const framesFor = (count: number) => Array.from(
  { length: count },
  () => "data:image/jpeg;base64,ZmFrZQ==",
);

describe("guide export HTML", () => {
  it.each(languages)("exports only the current %s translation by default scope", (language: Language) => {
    const guide = makeGuide();
    const html = buildGuideHtml(guide, framesFor(guide.steps.length), language, "current");
    const direction = language === "en" ? "ltr" : "rtl";
    const articleLanguages = Array.from(html.matchAll(/<article id="(en|ur|ps)"/g), (match) => match[1]);

    expect(html).toContain(`<html lang="${language}" dir="${direction}">`);
    expect(articleLanguages).toEqual([language]);
    expect(html).toContain(guide.title[language]);
    expect(html).toContain(guide.steps[0].instruction[language]);
    expect(html).toContain(`<span class="step-number" aria-hidden="true">${new Intl.NumberFormat(language).format(1)}.</span>`);
    expect(html).toContain(guide.safety[0][language]);
    expect(html).toContain(guide.safetyEvidence![0][language]);
    expect(html).toContain("Archive artisan");
    expect(html).toContain(languageCopy[language].reviewed);
    expect(html).toContain(languageCopy[language].observed);
    expect(html).toContain(languageCopy[language].evidence);
    expect(html).toContain("observed safety measure");
    expect(html).toContain("data:image/jpeg;base64,ZmFrZQ==");
    for (const otherLanguage of languages.filter((item) => item !== language)) {
      expect(html).not.toContain(guide.title[otherLanguage]);
    }
    expect(html).not.toContain("<nav aria-label=\"Guide languages\"");
  });

  it.each(languages)("exports all translations with %s first when requested", (selected: Language) => {
    const guide = makeGuide();
    const html = buildGuideHtml(guide, framesFor(guide.steps.length), selected, "all");
    const expectedOrder = [selected, ...languages.filter((language) => language !== selected)];
    const articleLanguages = Array.from(html.matchAll(/<article id="(en|ur|ps)"/g), (match) => match[1]);

    expect(articleLanguages).toEqual(expectedOrder);
    for (const language of languages) {
      expect(html).toContain(guide.title[language]);
      expect(html).toContain(guide.steps[0].instruction[language]);
      expect(html).toContain(guide.safety[0][language]);
      expect(html).toContain(guide.safetyEvidence![0][language]);
      expect(html).toContain(languageCopy[language].reviewed);
      expect(html).toContain(languageCopy[language].inferred);
    }
    expect(html).toContain("<nav aria-label=\"Guide languages\"");
    expect(html).toContain("Archive source");
    expect(html).toContain("AI guidance");
    expect(html).toContain("AI inference");
  });

  it("keeps every step and frame in a long guide and emits print layout rules", () => {
    const guide = makeGuide(48);
    const longText = "Detailed craft instruction. ".repeat(24);
    guide.steps = guide.steps.map((step) => ({
      ...step,
      instruction: { en: longText, ur: `${longText} اردو`, ps: `${longText} پښتو` },
    }));

    const html = buildGuideHtml(guide, framesFor(guide.steps.length), "ur", "current");
    const steps = html.match(/<li class="step">/g) ?? [];
    const frames = html.match(/<figure><img /g) ?? [];

    expect(steps).toHaveLength(48);
    expect(frames).toHaveLength(48);
    expect(html).toContain("size:A4");
    expect(html).toContain("margin:18mm 17mm 19mm");
    expect(html).toContain("@bottom-center");
    expect(html).toContain("content:counter(page)");
    expect(html).toContain("max-block-size:55mm");
    expect(html).toContain("object-fit:contain");
    expect(html).toContain(".steps { margin-block:.35rem 0; padding-inline-start:0; list-style:none; }");
    expect(html).toContain(".step { padding-block:3mm; padding-inline-start:8mm; break-inside:avoid; }");
    expect(html).toContain(".step-lead:has(figure) { display:block; }");
    expect(html).toContain("figure { margin-block:0 2mm; break-after:avoid; }");
    expect(html).not.toContain("figure { break-inside:avoid; }");
    expect(html).toContain(".step-heading { break-inside:avoid; break-after:avoid; }");
    const firstStepStart = html.indexOf('<li class="step">');
    const firstStep = html.slice(firstStepStart, html.indexOf("</li>", firstStepStart));
    expect(firstStep.indexOf("<figure>")).toBeLessThan(firstStep.indexOf('<div class="step-copy">'));
    expect(firstStep).toContain(`<span class="step-number" aria-hidden="true">${new Intl.NumberFormat("ur").format(1)}.</span>`);
    expect(html).not.toContain("break-before:page");
  });
});
